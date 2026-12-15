/**
 * Reconnaissance vocale (push-to-talk) :
 * - Whisper via le backend (/api/stt) : meilleur sur la darija ;
 * - Web Speech API du navigateur (ar-DZ, puis ar-MA, ar…) : gratuit, sans serveur ;
 * - « auto » : Whisper si le serveur l'annonce, sinon Web Speech ;
 * - sans rien : l'UI propose le clavier (jamais de blocage).
 */
import { recorder } from './Recorder';
import { getPack } from '../language/registry';
import { getState } from '../state/store';
import { llm } from '../ai/LlmClient';

export interface SttResult { text: string; confidence: number; alternatives: string[]; engine: 'webspeech' | 'whisper' | 'none' }

interface SpeechRecognitionLike {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function webSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

class Stt {
  private rec: SpeechRecognitionLike | null = null;
  private finals: { text: string; conf: number; alts: string[] }[] = [];
  private interim = '';
  private ended: Promise<void> = Promise.resolve();
  private engine: 'webspeech' | 'whisper' | 'none' = 'none';
  /** Texte partiel (affiché pendant la prise de parole). */
  get partial(): string { return [...this.finals.map((f) => f.text), this.interim].join(' ').trim(); }

  get webSpeechAvailable(): boolean { return !!webSpeechCtor(); }

  /** Moteur effectivement utilisable selon les réglages et le serveur. */
  pickEngine(): 'webspeech' | 'whisper' | 'none' {
    const pref = getState().settings.sttEngine;
    if (pref === 'whisper' && llm.status.stt) return 'whisper';
    if (pref === 'webspeech' && this.webSpeechAvailable) return 'webspeech';
    if (pref === 'auto') return llm.status.stt ? 'whisper' : this.webSpeechAvailable ? 'webspeech' : 'none';
    return llm.status.stt ? 'whisper' : this.webSpeechAvailable ? 'webspeech' : 'none';
  }

  async start(): Promise<boolean> {
    this.finals = [];
    this.interim = '';
    this.engine = this.pickEngine();
    const micOk = await recorder.start();
    if (this.engine === 'webspeech') {
      const Ctor = webSpeechCtor()!;
      const rec = new Ctor();
      const pack = getPack();
      rec.lang = pack.sttLocales[0];
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      rec.continuous = true;
      this.ended = new Promise<void>((res) => {
        rec.onend = () => res();
        rec.onerror = (e) => {
          // langue non supportée : on retente avec la locale suivante
          if (e.error === 'language-not-supported' && pack.sttLocales.length > 1) rec.lang = pack.sttLocales[1];
          res();
        };
      });
      rec.onresult = (e) => {
        this.interim = '';
        const finals: { text: string; conf: number; alts: string[] }[] = [];
        for (let i = 0; i < e.results.length; i++) {
          const r = e.results[i];
          const alts = Array.from({ length: r.length }, (_, k) => r[k].transcript);
          if (r.isFinal) finals.push({ text: r[0].transcript, conf: r[0].confidence || 0.7, alts });
          else this.interim += r[0].transcript;
        }
        this.finals = finals;
      };
      try { rec.start(); } catch { /* déjà démarré */ }
      this.rec = rec;
      return true;
    }
    return micOk && this.engine === 'whisper';
  }

  async stop(): Promise<SttResult> {
    const blob = await recorder.stop();
    if (this.engine === 'webspeech' && this.rec) {
      const rec = this.rec;
      this.rec = null;
      // laisse le moteur finaliser le dernier segment
      await new Promise((r) => setTimeout(r, 350));
      try { rec.stop(); } catch { /* ignoré */ }
      await Promise.race([this.ended, new Promise((r) => setTimeout(r, 1500))]);
      const text = (this.finals.map((f) => f.text).join(' ') || this.interim).trim();
      const conf = this.finals.length ? this.finals.reduce((a, f) => a + f.conf, 0) / this.finals.length : text ? 0.5 : 0;
      return { text, confidence: conf, alternatives: this.finals[0]?.alts.slice(1) ?? [], engine: 'webspeech' };
    }
    if (this.engine === 'whisper' && blob && recorder.heardVoice) {
      try {
        const pack = getPack();
        const r = await fetch(`/api/stt?lang=${encodeURIComponent(pack.whisperLang)}&variant=${encodeURIComponent(pack.id)}`, { method: 'POST', body: blob, headers: { 'Content-Type': blob.type || 'audio/webm' } });
        if (r.ok) {
          const j = (await r.json()) as { text?: string; confidence?: number };
          return { text: (j.text ?? '').trim(), confidence: j.confidence ?? 0.8, alternatives: [], engine: 'whisper' };
        }
      } catch { /* on retombe sur le clavier */ }
    }
    return { text: '', confidence: 0, alternatives: [], engine: this.engine };
  }

  cancel(): void {
    try { this.rec?.abort(); } catch { /* ignoré */ }
    this.rec = null;
    void recorder.stop();
  }
}

export const stt = new Stt();
