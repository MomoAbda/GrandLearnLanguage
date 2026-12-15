/**
 * Ambiance sonore spatialisée : rumeur de la ville (selon l'heure), vagues
 * positionnelles au front de mer, mouettes, brouhaha du marché, radio du café,
 * oiseaux du jardin, souffle du vent qui monte avec les rafales. L'appel à la prière lointain n'est jamais synthétisé :
 * il n'est joué que si un fichier libre de droits est fourni
 * (public/audio/adhan.mp3) ET que l'option est activée.
 */
import * as THREE from 'three';
import { audio } from './AudioManager';
import { getState } from '../state/store';
import { bus } from '../core/EventBus';
import { GRID, PLACEMENT_BY_ID } from '../world/CityLayout';
import { wind } from '../world/Wind';

interface Loop { src: AudioBufferSourceNode; gain: GainNode; panner?: PannerNode }

export class Ambience {
  private city?: Loop;
  private waves?: Loop;
  private market?: Loop;
  private indoor?: Loop;
  private windLoop?: Loop;
  private windFilter?: BiquadFilterNode;
  private gullT = 5;
  private birdT = 3;
  private adhanBuf: AudioBuffer | null | undefined;
  private started = false;

  start(): void {
    const ctx = audio.ctx;
    if (!ctx || this.started) return;
    this.started = true;
    this.city = this.noiseLoop(220, 0.6, 0.0);
    this.waves = this.noiseLoop(500, 0.4, 0.0, new THREE.Vector3(0, 0, GRID.seaZ));
    const m = PLACEMENT_BY_ID.market;
    this.market = this.noiseLoop(900, 1.5, 0.0, new THREE.Vector3(m.x, 1.5, m.z));
    this.indoor = this.noiseLoop(1200, 0.8, 0.0);
    this.windLoop = this.noiseLoop(380, 0.7, 0.0);
    this.windFilter = this.windLoop.src.context.createBiquadFilter();
    // filtre dont la fréquence suit la rafale : le vent « siffle » quand il forcit
    const wf = this.windFilter;
    wf.type = 'lowpass'; wf.frequency.value = 600;
    this.windLoop.gain.disconnect();
    this.windLoop.gain.connect(wf).connect(audio.buses.ambience);
    bus.on('time:hour', ({ hour }) => this.onHour(hour));
  }

  private noiseLoop(freq: number, q: number, vol: number, pos?: THREE.Vector3): Loop {
    const ctx = audio.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = audio.noise();
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(f).connect(gain);
    let panner: PannerNode | undefined;
    if (pos) {
      panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 12;
      panner.rolloffFactor = 1.2;
      panner.positionX.value = pos.x; panner.positionY.value = pos.y; panner.positionZ.value = pos.z;
      gain.connect(panner).connect(audio.buses.ambience);
    } else gain.connect(audio.buses.ambience);
    src.start();
    return { src, gain, panner };
  }

  private chirp(freqA: number, freqB: number, dur: number, vol: number, pos?: THREE.Vector3): void {
    const ctx = audio.ctx!;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freqA, t);
    o.frequency.exponentialRampToValueAtTime(freqB, t + dur * 0.6);
    o.frequency.exponentialRampToValueAtTime(freqA * 0.9, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    if (pos) {
      const p = ctx.createPanner();
      p.refDistance = 8;
      p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
      g.connect(p).connect(audio.buses.ambience);
    } else g.connect(audio.buses.ambience);
    o.start(t); o.stop(t + dur + 0.05);
  }

  update(dt: number, player: THREE.Vector3, hour: number, interior: string | null): void {
    const ctx = audio.ctx;
    if (!ctx || !this.started) return;
    const t = ctx.currentTime;
    const out = interior === null;
    const busy = hour > 7 && hour < 21 ? 1 : hour > 5 && hour < 23 ? 0.5 : 0.15;
    const freq = getState().settings.ambientFrequency;
    this.city!.gain.gain.setTargetAtTime(out ? 0.25 * busy : 0.04, t, 0.4);
    this.waves!.gain.gain.setTargetAtTime(out ? 0.9 + Math.sin(t * 0.35) * 0.4 : 0, t, 0.3);
    this.market!.gain.gain.setTargetAtTime(out && hour > 7 && hour < 19 ? 0.5 : 0, t, 0.5);
    // intérieur : murmure (café, poste) selon la pièce
    const indoorVol = interior === 'cafe' || interior === 'gargote' ? 0.18 : interior && interior !== 'home' ? 0.07 : 0;
    this.indoor!.gain.gain.setTargetAtTime(indoorVol, t, 0.4);
    const w = wind.strength.value;
    this.windLoop!.gain.gain.setTargetAtTime(out ? 0.05 + w * 0.25 + wind.gust * 0.35 : 0.015, t, 0.6);
    this.windFilter!.frequency.setTargetAtTime(400 + w * 500 + wind.gust * 900, t, 0.5);
    if (!out) return;
    // mouettes près de la mer
    this.gullT -= dt;
    if (this.gullT <= 0 && player.z > 40) {
      this.gullT = (6 + Math.random() * 10) / Math.max(0.2, freq);
      const p = new THREE.Vector3(player.x + (Math.random() - 0.5) * 40, 15, GRID.seaZ - 10 + Math.random() * 20);
      this.chirp(1400, 2200, 0.5, 0.06, p);
      setTimeout(() => this.chirp(1300, 2000, 0.4, 0.05, p), 380);
    }
    // oiseaux au jardin, le jour
    this.birdT -= dt;
    const park = PLACEMENT_BY_ID.park;
    if (this.birdT <= 0 && hour > 6 && hour < 20 && Math.hypot(player.x - park.x, player.z - park.z) < 40) {
      this.birdT = 2 + Math.random() * 4;
      const p = new THREE.Vector3(park.x + (Math.random() - 0.5) * 20, 6, park.z + (Math.random() - 0.5) * 20);
      for (let i = 0; i < 3; i++) setTimeout(() => this.chirp(2800 + Math.random() * 800, 3600, 0.09, 0.03, p), i * 120);
    }
  }

  /** Appel à la prière : optionnel, désactivable, et uniquement depuis un fichier fourni. */
  private async onHour(hour: number): Promise<void> {
    if (!getState().settings.adhan || ![5, 13, 16, 19, 21].includes(hour)) return;
    const ctx = audio.ctx;
    if (!ctx) return;
    if (this.adhanBuf === undefined) {
      try {
        const r = await fetch('/audio/adhan.mp3');
        this.adhanBuf = r.ok ? await ctx.decodeAudioData(await r.arrayBuffer()) : null;
      } catch { this.adhanBuf = null; }
    }
    if (!this.adhanBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.adhanBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 1800; // lointain
    const g = ctx.createGain();
    g.gain.value = 0.25;
    src.connect(f).connect(g).connect(audio.buses.ambience);
    src.start();
  }
}
