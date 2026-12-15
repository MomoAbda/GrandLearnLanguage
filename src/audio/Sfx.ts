/**
 * Effets sonores procéduraux (aucun fichier à charger) : clics, pièces, réussite,
 * échec, mot appris, combo, porte, notification, klaxon, micro on/off.
 */
import { audio } from './AudioManager';
import { bus, type SfxName } from '../core/EventBus';

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, at = 0, slide = 0): void {
  const ctx = audio.ctx;
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(audio.buses.sfx);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noiseBurst(dur: number, freq: number, vol = 0.3, at = 0, q = 1): void {
  const ctx = audio.ctx;
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = audio.noise();
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(audio.buses.sfx);
  src.start(t, Math.random());
  src.stop(t + dur);
}

// gamme hijaz (D) pour les jingles : couleur orientale sans copier de mélodie existante
const HIJAZ = [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 523.25, 587.33];

export function playSfx(name: SfxName): void {
  if (!audio.ctx) return;
  switch (name) {
    case 'click': tone(900, 0.05, 'triangle', 0.12); break;
    case 'open': tone(520, 0.08, 'triangle', 0.15); tone(780, 0.1, 'triangle', 0.12, 0.05); break;
    case 'close': tone(700, 0.08, 'triangle', 0.12); tone(460, 0.1, 'triangle', 0.12, 0.05); break;
    case 'success': [0, 2, 4, 7].forEach((n, i) => tone(HIJAZ[n], 0.22, 'triangle', 0.18, i * 0.07)); break;
    case 'fail': tone(330, 0.18, 'sine', 0.15, 0, -80); tone(247, 0.25, 'sine', 0.12, 0.12, -40); break;
    case 'coin': tone(1320, 0.07, 'square', 0.08); tone(1760, 0.18, 'square', 0.07, 0.06); break;
    case 'xp': tone(880, 0.1, 'sine', 0.12, 0, 400); break;
    case 'word': tone(HIJAZ[4] * 2, 0.12, 'sine', 0.13); tone(HIJAZ[6] * 2, 0.2, 'sine', 0.12, 0.08); break;
    case 'quest':
      [0, 1, 2, 4, 5, 7].forEach((n, i) => tone(HIJAZ[n], 0.35, 'triangle', 0.16, i * 0.1));
      noiseBurst(0.4, 6000, 0.05, 0.55, 2);
      break;
    case 'mic_on': tone(660, 0.06, 'sine', 0.12); tone(990, 0.08, 'sine', 0.12, 0.05); break;
    case 'mic_off': tone(990, 0.06, 'sine', 0.1); tone(660, 0.08, 'sine', 0.1, 0.05); break;
    case 'combo': [0, 4, 7].forEach((n, i) => tone(HIJAZ[n] * 2, 0.12, 'square', 0.06, i * 0.04)); break;
    case 'door': noiseBurst(0.25, 400, 0.25, 0, 0.8); tone(140, 0.2, 'sine', 0.15, 0.02); break;
    case 'notify': tone(1046, 0.08, 'sine', 0.12); tone(1318, 0.12, 'sine', 0.1, 0.09); break;
    case 'horn': tone(392, 0.35, 'sawtooth', 0.07); tone(494, 0.35, 'sawtooth', 0.05); break;
  }
}

export function initSfx(): void {
  bus.on('sfx', ({ name }) => playSfx(name));
}
