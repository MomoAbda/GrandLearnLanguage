/**
 * Micro : capture (getUserMedia), forme d'onde en temps réel pour l'UI,
 * niveau RMS avec seuil réglable (sensibilité), enregistrement (MediaRecorder)
 * pour la transcription serveur (Whisper).
 */
import { audio } from '../audio/AudioManager';
import { getState } from '../state/store';

export class Recorder {
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private media: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private buf = new Uint8Array(1024);
  /** Le joueur a-t-il parlé pendant la prise (au-dessus du seuil) ? */
  heardVoice = false;
  available = !!navigator.mediaDevices?.getUserMedia;
  denied = false;
  /** Dernière prise de voix (pour la réécoute des conversations), avec son heure. */
  private last: { blob: Blob; at: number } | null = null;

  /** Récupère la dernière prise si elle date de moins de 20 s (une seule fois). */
  takeClip(): Blob | null {
    const l = this.last;
    this.last = null;
    return l && performance.now() - l.at < 20_000 ? l.blob : null;
  }

  async ensure(): Promise<boolean> {
    if (this.stream) return true;
    if (!this.available) return false;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const ctx = audio.unlock();
      const src = ctx.createMediaStreamSource(this.stream);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      src.connect(this.analyser);
      return true;
    } catch {
      this.denied = true;
      return false;
    }
  }

  async start(): Promise<boolean> {
    if (!(await this.ensure())) return false;
    this.heardVoice = false;
    this.chunks = [];
    try {
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
      this.media = new MediaRecorder(this.stream!, mime ? { mimeType: mime } : undefined);
      this.media.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
      this.media.start(100);
    } catch {
      this.media = null; // l'onde et Web Speech fonctionnent quand même
    }
    return true;
  }

  async stop(): Promise<Blob | null> {
    const m = this.media;
    this.media = null;
    if (!m || m.state === 'inactive') return null;
    await new Promise<void>((res) => { m.onstop = () => res(); m.stop(); });
    const blob = this.chunks.length ? new Blob(this.chunks, { type: m.mimeType || 'audio/webm' }) : null;
    this.last = blob && this.heardVoice ? { blob, at: performance.now() } : null;
    return blob;
  }

  /** Forme d'onde (0..255, 128 = silence). */
  waveform(): Uint8Array {
    if (this.analyser) this.analyser.getByteTimeDomainData(this.buf);
    else this.buf.fill(128);
    return this.buf;
  }

  /** Niveau 0..1 (avec porte de bruit dépendant de la sensibilité). */
  level(): number {
    const w = this.waveform();
    let sum = 0;
    for (let i = 0; i < w.length; i++) { const v = (w[i] - 128) / 128; sum += v * v; }
    const rms = Math.sqrt(sum / w.length);
    const sens = getState().settings.micSensitivity; // 0..1
    const gate = 0.06 - sens * 0.05;
    const lvl = Math.max(0, Math.min(1, (rms - gate) * (6 + sens * 10)));
    if (lvl > 0.15) this.heardVoice = true;
    return lvl;
  }
}

export const recorder = new Recorder();
