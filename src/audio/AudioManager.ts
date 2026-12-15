/**
 * Moteur audio WebAudio : bus séparés (musique, effets, voix, ambiance) avec
 * volumes réglables et « ducking » automatique de la musique et de l'ambiance
 * quand un PNJ parle ou que le joueur enregistre.
 * (WebAudio natif plutôt qu'Howler : on a besoin d'analyseurs pour synchroniser
 * les lunettes avec la voix et de synthèse procédurale — tout est déjà là.)
 */
import { getState, store } from '../state/store';

export type BusName = 'music' | 'sfx' | 'voice' | 'ambience';

class AudioManager {
  ctx: AudioContext | null = null;
  master!: GainNode;
  buses = {} as Record<BusName, GainNode>;
  private duckGain = {} as Record<'music' | 'ambience', GainNode>;
  private duckCount = 0;
  listener: AudioListener | null = null;

  /** À appeler sur un geste utilisateur (politique d'autoplay). */
  unlock(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      this.master.connect(comp).connect(this.ctx.destination);
      for (const b of ['music', 'sfx', 'voice', 'ambience'] as BusName[]) {
        const g = this.ctx.createGain();
        if (b === 'music' || b === 'ambience') {
          const d = this.ctx.createGain();
          g.connect(d).connect(this.master);
          this.duckGain[b] = d;
        } else g.connect(this.master);
        this.buses[b] = g;
      }
      this.listener = this.ctx.listener;
      this.applyVolumes();
      store.subscribe(() => this.applyVolumes());
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  get ready(): boolean { return !!this.ctx && this.ctx.state === 'running'; }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const s = getState().settings;
    const t = this.ctx.currentTime;
    this.buses.music.gain.setTargetAtTime(0, t, 0.1); // aucune musique, même avec une ancienne sauvegarde
    this.buses.sfx.gain.setTargetAtTime(s.sfxVolume, t, 0.05);
    this.buses.voice.gain.setTargetAtTime(s.voiceVolume, t, 0.05);
    this.buses.ambience.gain.setTargetAtTime(s.ambienceVolume, t, 0.1);
  }

  /** Atténue musique et ambiance (voix PNJ, micro ouvert). Appels imbriqués comptés. */
  duck(on: boolean): void {
    if (!this.ctx) return;
    this.duckCount = Math.max(0, this.duckCount + (on ? 1 : -1));
    const v = this.duckCount > 0 ? 0.25 : 1;
    const t = this.ctx.currentTime;
    this.duckGain.music.gain.setTargetAtTime(v, t, 0.15);
    this.duckGain.ambience.gain.setTargetAtTime(this.duckCount > 0 ? 0.45 : 1, t, 0.15);
  }

  /** Met à jour la position de l'auditeur (caméra) pour les sons spatialisés. */
  setListener(x: number, y: number, z: number, fx: number, fz: number): void {
    const l = this.listener;
    if (!l || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(x, t, 0.05); l.positionY.setTargetAtTime(y, t, 0.05); l.positionZ.setTargetAtTime(z, t, 0.05);
      l.forwardX.setTargetAtTime(fx, t, 0.05); l.forwardY.setTargetAtTime(0, t, 0.05); l.forwardZ.setTargetAtTime(fz, t, 0.05);
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    }
  }

  /** Bruit blanc / rose réutilisable. */
  private noiseBuf: AudioBuffer | null = null;
  noise(): AudioBuffer {
    const ctx = this.unlock();
    if (this.noiseBuf) return this.noiseBuf;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    }
    this.noiseBuf = buf;
    return buf;
  }
}

export const audio = new AudioManager();
