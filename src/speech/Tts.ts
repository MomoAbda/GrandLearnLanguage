/**
 * Synthèse vocale des PNJ :
 * 1. backend /api/tts (Azure ar-DZ-AminaNeural / ar-DZ-IsmaelNeural, ou ElevenLabs),
 *    audio joué via WebAudio avec un analyseur → amplitude pour animer lunettes et gestes ;
 * 2. sinon speechSynthesis du navigateur (voix arabe si disponible), amplitude simulée ;
 * 3. sinon « voix muette » : durée estimée, sous-titres seuls. Jamais bloquant.
 * Cache mémoire des audios déjà générés. Vitesse réglable (bouton « Lentement »).
 */
import { audio } from '../audio/AudioManager';
import { getPack } from '../language/registry';
import { getState } from '../state/store';
import { llm } from '../ai/LlmClient';
import type { NpcSheet, LangId } from '../data/schemas';

export interface SpeakOptions {
  npc?: NpcSheet; rate?: number; onAmp?: (a: number) => void;
  /** Voix d'un passant (sans fiche PNJ) : genre et hauteur. */
  gender?: 'f' | 'm'; pitch?: number;
  /** Forcer la langue (comparateur darija / arabe standard). Par défaut : langue du jeu. */
  lang?: LangId;
}

class Tts {
  private cache = new Map<string, AudioBuffer>();
  private current: { stop: () => void } | null = null;
  private analyser: AnalyserNode | null = null;
  private ampBuf = new Uint8Array(256);

  stop(): void { this.current?.stop(); this.current = null; }

  async speak(text: string, opts: SpeakOptions = {}): Promise<void> {
    this.stop();
    if (!text.trim()) return;
    const rate = (opts.rate ?? 1) * getState().settings.ttsRate * (opts.npc?.speechRate ?? 1);
    audio.duck(true);
    try {
      if (llm.status.tts && audio.ctx) {
        const buf = await this.fetchAudio(text, opts);
        if (buf) { await this.playBuffer(buf, rate, opts.onAmp); return; }
      }
      if ('speechSynthesis' in window) {
        const ok = await this.browserSpeak(text, rate, opts);
        if (ok) return;
      }
      await this.silent(text, rate, opts.onAmp);
    } finally {
      audio.duck(false);
      opts.onAmp?.(0);
    }
  }

  private async fetchAudio(text: string, opts: SpeakOptions): Promise<AudioBuffer | null> {
    const npc = opts.npc;
    const pack = getPack(opts.lang);
    const voice = npc ? (pack.id === 'ar-dz' ? npc.voice.azureDz : npc.voice.azureMsa) : undefined;
    const key = `${pack.id}|${voice ?? opts.gender ?? "m"}|${text}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    try {
      const r = await fetch('/api/tts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang: pack.ttsLocale, voice, gender: npc?.voice.gender ?? opts.gender ?? 'm', pitch: npc?.voice.pitch ?? opts.pitch ?? 1 }),
      });
      if (!r.ok) return null;
      const buf = await audio.ctx!.decodeAudioData(await r.arrayBuffer());
      if (this.cache.size > 120) this.cache.delete(this.cache.keys().next().value as string);
      this.cache.set(key, buf);
      return buf;
    } catch {
      return null;
    }
  }

  private playBuffer(buf: AudioBuffer, rate: number, onAmp?: (a: number) => void): Promise<void> {
    const ctx = audio.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.6, Math.min(1.4, rate));
    this.analyser ??= ctx.createAnalyser();
    this.analyser.fftSize = 256;
    src.connect(this.analyser);
    src.connect(audio.buses.voice);
    let raf = 0;
    const loop = () => {
      this.analyser!.getByteTimeDomainData(this.ampBuf);
      let s = 0;
      for (const v of this.ampBuf) s += Math.abs(v - 128);
      onAmp?.(Math.min(1, (s / this.ampBuf.length) / 24));
      raf = requestAnimationFrame(loop);
    };
    loop();
    return new Promise((res) => {
      const done = () => { cancelAnimationFrame(raf); onAmp?.(0); res(); };
      src.onended = done;
      this.current = { stop: () => { try { src.stop(); } catch { /* déjà arrêté */ } done(); } };
      src.start();
    });
  }

  private pickVoice(lang: string, gender: 'm' | 'f'): SpeechSynthesisVoice | null {
    const voices = speechSynthesis.getVoices();
    const ar = voices.filter((v) => v.lang.toLowerCase().startsWith('ar'));
    if (!ar.length) return null;
    const exact = ar.filter((v) => v.lang.toLowerCase() === lang.toLowerCase());
    const pool = exact.length ? exact : ar;
    const g = pool.find((v) => (gender === 'f' ? /female|amina|zariyah|hoda|salma|laila/i : /male|ismael|hamed|naayf|tarik/i).test(v.name));
    return g ?? pool[0];
  }

  private browserSpeak(text: string, rate: number, opts: SpeakOptions): Promise<boolean> {
    const pack = getPack(opts.lang);
    const voice = this.pickVoice(pack.ttsLocale, opts.npc?.voice.gender ?? opts.gender ?? 'm');
    if (!voice) return Promise.resolve(false);
    return new Promise((res) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = Math.max(0.5, Math.min(1.5, rate * 0.95));
      u.pitch = opts.npc?.voice.pitch ?? opts.pitch ?? 1;
      u.volume = getState().settings.voiceVolume;
      let alive = true;
      const pulse = () => { if (!alive) return; opts.onAmp?.(0.35 + Math.abs(Math.sin(performance.now() / 90)) * 0.5); requestAnimationFrame(pulse); };
      u.onstart = () => pulse();
      const end = (ok: boolean) => { alive = false; opts.onAmp?.(0); res(ok); };
      u.onend = () => end(true);
      u.onerror = () => end(false);
      this.current = { stop: () => { speechSynthesis.cancel(); end(true); } };
      speechSynthesis.speak(u);
      // garde-fou : certains navigateurs n'émettent jamais onend
      setTimeout(() => { if (alive) end(true); }, 2000 + text.length * 120 / rate);
    });
  }

  /** Pas de voix disponible : on simule un débit de parole pour le rythme des sous-titres. */
  private silent(text: string, rate: number, onAmp?: (a: number) => void): Promise<void> {
    const ms = Math.min(6000, 600 + text.length * 55 / rate);
    return new Promise((res) => {
      const t0 = performance.now();
      let alive = true;
      const loop = () => {
        if (!alive) return;
        const t = performance.now() - t0;
        onAmp?.(0.25 + Math.abs(Math.sin(t / 85)) * 0.4);
        if (t >= ms) { alive = false; onAmp?.(0); res(); return; }
        requestAnimationFrame(loop);
      };
      this.current = { stop: () => { alive = false; onAmp?.(0); res(); } };
      loop();
    });
  }
}

export const tts = new Tts();
