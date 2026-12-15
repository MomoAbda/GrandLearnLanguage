/**
 * Musique générative dynamique, originale : motifs modaux (maqam hijaz / bayati
 * approximés en tempérament égal) joués par un « oud » synthétique pincé, une
 * nappe douce et une darbouka discrète. L'intensité suit le contexte :
 * exploration (jour/nuit), dialogue (plus calme), réussite (envolée courte).
 */
import { audio } from './AudioManager';

type Mood = 'day' | 'night' | 'dialogue' | 'title';

const MODES: Record<string, number[]> = {
  hijaz: [0, 1, 4, 5, 7, 8, 10, 12],
  bayati: [0, 1.5, 3, 5, 7, 8, 10, 12],
  nahawand: [0, 2, 3, 5, 7, 8, 11, 12],
};

export class Music {
  private timer: number | null = null;
  private mood: Mood = 'title';
  private step = 0;
  private root = 146.83; // D3
  private mode = MODES.hijaz;
  private phrase: number[] = [];
  private pad: { o: OscillatorNode[]; g: GainNode } | null = null;
  enabled = true;

  start(): void {
    if (!audio.ctx || this.timer !== null) return;
    this.newPhrase();
    this.startPad();
    this.timer = window.setInterval(() => this.tick(), 60);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    if (this.pad && audio.ctx) { this.pad.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.5); const p = this.pad; setTimeout(() => p.o.forEach((o) => o.stop()), 2000); }
    this.pad = null;
  }

  setMood(m: Mood): void {
    if (m === this.mood) return;
    this.mood = m;
    this.mode = m === 'night' ? MODES.nahawand : m === 'dialogue' ? MODES.bayati : MODES.hijaz;
    this.newPhrase();
  }

  /** Petite envolée (quête terminée). */
  flourish(): void {
    const ctx = audio.ctx;
    if (!ctx) return;
    [0, 2, 4, 5, 7].forEach((d, i) => this.oud(this.root * 2 * Math.pow(2, this.mode[d] / 12), ctx.currentTime + i * 0.09, 0.5, 0.16));
  }

  private newPhrase(): void {
    // phrase de 16 pas : marche conjointe autour de la tonique, cadence sur la tonique
    const p: number[] = [];
    let deg = 0;
    for (let i = 0; i < 16; i++) {
      const rest = Math.random() < (this.mood === 'dialogue' ? 0.55 : 0.35);
      if (rest && i % 4 !== 0) { p.push(-1); continue; }
      deg = Math.max(0, Math.min(7, deg + [-1, 1, 1, -2, 2, 0][Math.floor(Math.random() * 6)]));
      p.push(i === 15 ? 0 : deg);
    }
    this.phrase = p;
  }

  private startPad(): void {
    const ctx = audio.ctx!;
    const g = ctx.createGain();
    g.gain.value = 0;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 700;
    const os = [1, 1.5, 2].map((m, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.value = this.root * m / 2;
      o.detune.value = (i - 1) * 6;
      o.connect(f);
      o.start();
      return o;
    });
    f.connect(g).connect(audio.buses.music);
    g.gain.setTargetAtTime(0.05, ctx.currentTime, 2);
    this.pad = { o: os, g };
  }

  private oud(freq: number, t: number, dur: number, vol: number): void {
    const ctx = audio.ctx!;
    // corde pincée : oscillateur riche + filtre qui se referme vite
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o.type = 'sawtooth'; o2.type = 'triangle';
    o.frequency.value = freq; o2.frequency.value = freq * 1.003;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq * 8, t);
    f.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); o2.connect(f);
    f.connect(g).connect(audio.buses.music);
    o.start(t); o2.start(t);
    o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  private drum(t: number, low: boolean): void {
    const ctx = audio.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(low ? 110 : 380, t);
    o.frequency.exponentialRampToValueAtTime(low ? 55 : 220, t + 0.12);
    g.gain.setValueAtTime(low ? 0.22 : 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (low ? 0.25 : 0.08));
    o.connect(g).connect(audio.buses.music);
    o.start(t); o.stop(t + 0.3);
  }

  private tick(): void {
    const ctx = audio.ctx;
    if (!ctx || !this.enabled) return;
    // tempo selon l'humeur (pas = croche)
    const every = this.mood === 'dialogue' ? 7 : this.mood === 'night' ? 6 : 4;
    this.step++;
    if (this.step % every !== 0) return;
    const i = (this.step / every) % 16;
    const t = ctx.currentTime + 0.02;
    const deg = this.phrase[i];
    if (deg >= 0) this.oud(this.root * 2 * Math.pow(2, this.mode[deg] / 12), t, 0.9, this.mood === 'dialogue' ? 0.07 : 0.1);
    // darbouka : maqsum simplifié (D-T-T-D-T)
    if (this.mood !== 'dialogue' && this.mood !== 'title') {
      if (i % 8 === 0 || i % 8 === 5) this.drum(t, true);
      else if (i % 2 === 1) this.drum(t, false);
    }
    if (i === 15) {
      this.newPhrase();
      if (Math.random() < 0.3) this.root = [146.83, 130.81, 164.81][Math.floor(Math.random() * 3)];
      if (this.pad) this.pad.o.forEach((o, k) => o.frequency.setTargetAtTime(this.root * [1, 1.5, 2][k] / 2, ctx.currentTime, 1));
    }
  }
}

export const music = new Music();
