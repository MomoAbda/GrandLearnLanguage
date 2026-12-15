/**
 * Générateur modulaire de personnages SANS VISAGE.
 *
 * Règle absolue du jeu : la zone du visage est une surface lisse et vide.
 * Le seul trait facial est une paire de LUNETTES (style, monture, verres variés).
 * L'expressivité passe par le langage corporel (animations), la teinte/lueur
 * des verres selon l'émotion, des bulles d'émotion symboliques et la voix.
 *
 * Le squelette est une hiérarchie d'Object3D nommés ; les animations sont des
 * AnimationClip générés procéduralement (partagés entre tous les personnages,
 * le corps étant construit à taille standard puis mis à l'échelle) et joués par
 * un AnimationMixer avec fondus enchaînés.
 */
import * as THREE from 'three';
import type { Appearance, Emotion } from '../data/schemas';
import { GLASSES_STYLES } from '../data/schemas';
import { MAT } from '../world/Materials';

// ------------------------------------------------------------------ squelette

export const BONES = ['bob', 'hips', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'thL', 'knL', 'ftL', 'thR', 'knR', 'ftR'] as const;
export type BoneName = (typeof BONES)[number];

export type AnimName =
  | 'idle' | 'walk' | 'run' | 'talk' | 'wave' | 'point' | 'count' | 'sit' | 'dominoes' | 'laugh'
  | 'knead' | 'serve' | 'repair' | 'write' | 'phone' | 'wait' | 'nod' | 'shake' | 'shrug' | 'cheer';

const ONCE: AnimName[] = ['nod', 'shake', 'shrug', 'cheer', 'wave', 'point'];

const REST: Partial<Record<BoneName, [number, number, number]>> = {
  shL: [0, 0, 0.08], shR: [0, 0, -0.08], elL: [-0.12, 0, 0], elR: [-0.12, 0, 0],
};

type Key = [number, number, number, number]; // t, x, y, z (euler)
interface ClipDef { dur: number; bones: Partial<Record<BoneName, Key[]>>; bob?: [number, number][] }

/** Raccourci : oscillation d'un axe entre deux valeurs. */
const osc = (dur: number, axis: 0 | 1 | 2, a: number, b: number, base: [number, number, number] = [0, 0, 0], steps = 2): Key[] => {
  const out: Key[] = [];
  for (let i = 0; i <= steps * 2; i++) {
    const t = (i / (steps * 2)) * dur;
    const v = [...base] as [number, number, number];
    v[axis] = i % 2 === 0 ? a : b;
    out.push([t, v[0], v[1], v[2]]);
  }
  return out;
};
const hold = (dur: number, x: number, y = 0, z = 0): Key[] => [[0, x, y, z], [dur, x, y, z]];

const SIT_LEGS = (d: number) => ({
  thL: hold(d, -1.55, 0.05), thR: hold(d, -1.55, -0.05), knL: hold(d, 1.5), knR: hold(d, 1.5), ftL: hold(d, 0.05), ftR: hold(d, 0.05),
});

const CLIPS: Record<AnimName, ClipDef> = {
  idle: {
    dur: 2.4,
    bones: {
      spine: [[0, 0.01, 0, 0], [1.2, 0.03, 0, 0.01], [2.4, 0.01, 0, 0]],
      head: [[0, 0, 0, 0], [0.8, 0.02, 0.08, 0], [1.8, -0.02, -0.05, 0.02], [2.4, 0, 0, 0]],
      shL: [[0, 0, 0, 0.08], [1.2, 0.03, 0, 0.11], [2.4, 0, 0, 0.08]],
      shR: [[0, 0, 0, -0.08], [1.2, 0.03, 0, -0.11], [2.4, 0, 0, -0.08]],
    },
    bob: [[0, 0], [1.2, -0.008], [2.4, 0]],
  },
  walk: {
    dur: 1.0,
    bones: {
      thL: [[0, -0.42, 0, 0], [0.5, 0.42, 0, 0], [1, -0.42, 0, 0]],
      thR: [[0, 0.42, 0, 0], [0.5, -0.42, 0, 0], [1, 0.42, 0, 0]],
      knL: [[0, 0.12, 0, 0], [0.25, 0.08, 0, 0], [0.5, 0.3, 0, 0], [0.75, 0.95, 0, 0], [1, 0.12, 0, 0]],
      knR: [[0, 0.3, 0, 0], [0.25, 0.95, 0, 0], [0.5, 0.12, 0, 0], [0.75, 0.08, 0, 0], [1, 0.3, 0, 0]],
      ftL: [[0, 0.25, 0, 0], [0.5, -0.2, 0, 0], [1, 0.25, 0, 0]],
      ftR: [[0, -0.2, 0, 0], [0.5, 0.25, 0, 0], [1, -0.2, 0, 0]],
      shL: [[0, 0.38, 0, 0.08], [0.5, -0.38, 0, 0.08], [1, 0.38, 0, 0.08]],
      shR: [[0, -0.38, 0, -0.08], [0.5, 0.38, 0, -0.08], [1, -0.38, 0, -0.08]],
      elL: hold(1, -0.3), elR: hold(1, -0.3),
      hips: [[0, 0, 0.08, 0], [0.5, 0, -0.08, 0], [1, 0, 0.08, 0]],
      chest: [[0, 0, -0.1, 0], [0.5, 0, 0.1, 0], [1, 0, -0.1, 0]],
      spine: hold(1, 0.04),
    },
    bob: [[0, 0], [0.25, 0.035], [0.5, 0], [0.75, 0.035], [1, 0]],
  },
  run: {
    dur: 0.62,
    bones: {
      thL: [[0, -0.85, 0, 0], [0.31, 0.6, 0, 0], [0.62, -0.85, 0, 0]],
      thR: [[0, 0.6, 0, 0], [0.31, -0.85, 0, 0], [0.62, 0.6, 0, 0]],
      knL: [[0, 0.4, 0, 0], [0.15, 0.2, 0, 0], [0.31, 0.9, 0, 0], [0.46, 1.7, 0, 0], [0.62, 0.4, 0, 0]],
      knR: [[0, 0.9, 0, 0], [0.15, 1.7, 0, 0], [0.31, 0.4, 0, 0], [0.46, 0.2, 0, 0], [0.62, 0.9, 0, 0]],
      shL: [[0, 0.8, 0, 0.12], [0.31, -0.8, 0, 0.12], [0.62, 0.8, 0, 0.12]],
      shR: [[0, -0.8, 0, -0.12], [0.31, 0.8, 0, -0.12], [0.62, -0.8, 0, -0.12]],
      elL: hold(0.62, -1.3), elR: hold(0.62, -1.3),
      spine: hold(0.62, 0.18), head: hold(0.62, -0.12),
      chest: [[0, 0, -0.15, 0], [0.31, 0, 0.15, 0], [0.62, 0, -0.15, 0]],
    },
    bob: [[0, 0.02], [0.15, 0.09], [0.31, 0.02], [0.46, 0.09], [0.62, 0.02]],
  },
  talk: {
    dur: 2.0,
    bones: {
      shR: [[0, -0.3, 0, -0.15], [0.5, -0.65, 0.2, -0.3], [1.1, -0.25, 0, -0.1], [1.5, -0.55, -0.1, -0.35], [2, -0.3, 0, -0.15]],
      elR: [[0, -0.9, 0, 0], [0.5, -1.3, 0.3, 0], [1.1, -0.7, 0, 0], [1.5, -1.2, -0.2, 0], [2, -0.9, 0, 0]],
      shL: [[0, -0.1, 0, 0.12], [0.8, -0.35, 0, 0.25], [1.4, -0.15, 0, 0.12], [2, -0.1, 0, 0.12]],
      elL: [[0, -0.5, 0, 0], [0.8, -1.0, 0, 0], [2, -0.5, 0, 0]],
      head: [[0, 0, 0, 0], [0.4, 0.05, 0.12, 0], [1.0, -0.03, -0.08, 0.04], [1.6, 0.06, 0.05, 0], [2, 0, 0, 0]],
      spine: [[0, 0.02, 0, 0], [1, 0.05, 0.05, 0], [2, 0.02, 0, 0]],
    },
  },
  wave: {
    dur: 1.6,
    bones: {
      shR: [[0, -0.2, 0, -0.08], [0.25, -0.2, 0, -2.6], [1.35, -0.2, 0, -2.6], [1.6, -0.2, 0, -0.08]],
      elR: [[0, 0, 0, 0], [0.25, 0, 0, -0.4], [0.5, 0, 0, 0.35], [0.75, 0, 0, -0.4], [1.0, 0, 0, 0.35], [1.25, 0, 0, -0.4], [1.6, -0.1, 0, 0]],
      head: hold(1.6, -0.05, -0.15, 0.05),
      spine: hold(1.6, 0, 0, 0.04),
    },
  },
  point: {
    dur: 1.6,
    bones: {
      shR: [[0, 0, 0, -0.08], [0.3, -1.45, 0.25, -0.1], [1.3, -1.45, 0.25, -0.1], [1.6, 0, 0, -0.08]],
      elR: hold(1.6, -0.05),
      head: [[0, 0, 0, 0], [0.3, 0, 0.25, 0], [1.3, 0, 0.25, 0], [1.6, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.3, 0, 0.15, 0], [1.3, 0, 0.15, 0], [1.6, 0, 0, 0]],
    },
  },
  count: {
    dur: 1.6,
    bones: {
      shL: hold(1.6, -0.5, 0, -0.15), shR: hold(1.6, -0.5, 0, 0.15),
      elL: hold(1.6, -1.25), elR: [[0, -1.2, 0, 0], [0.2, -1.35, 0, 0], [0.4, -1.2, 0, 0], [0.6, -1.35, 0, 0], [0.8, -1.2, 0, 0], [1.0, -1.35, 0, 0], [1.6, -1.2, 0, 0]],
      haR: osc(1.6, 2, -0.3, 0.2, [0, 0, 0], 4),
      head: hold(1.6, 0.35), spine: hold(1.6, 0.06),
    },
  },
  sit: {
    dur: 3,
    bones: { ...SIT_LEGS(3), shL: hold(3, -0.35, 0, 0.1), shR: hold(3, -0.35, 0, -0.1), elL: hold(3, -0.9), elR: hold(3, -0.9),
      spine: [[0, -0.04, 0, 0], [1.5, -0.01, 0, 0], [3, -0.04, 0, 0]], head: [[0, 0, 0, 0], [1.5, 0.05, 0.1, 0], [3, 0, 0, 0]] },
    bob: [[0, -0.45], [3, -0.45]],
  },
  dominoes: {
    dur: 2.4,
    bones: { ...SIT_LEGS(2.4), shL: hold(2.4, -0.7, 0, 0.05), elL: hold(2.4, -0.9),
      shR: [[0, -0.7, 0, -0.05], [0.6, -1.05, 0, -0.1], [0.9, -0.95, 0, -0.1], [1.2, -0.7, 0, -0.05], [2.4, -0.7, 0, -0.05]],
      elR: [[0, -0.9, 0, 0], [0.6, -0.5, 0, 0], [0.9, -0.6, 0, 0], [1.2, -0.9, 0, 0], [2.4, -0.9, 0, 0]],
      spine: hold(2.4, 0.15), head: [[0, 0.3, 0, 0], [1.2, 0.35, 0.1, 0], [2.4, 0.3, 0, 0]] },
    bob: [[0, -0.45], [2.4, -0.45]],
  },
  laugh: {
    dur: 1.0,
    bones: {
      spine: osc(1, 0, -0.12, -0.04, [0, 0, 0], 4),
      head: osc(1, 0, -0.35, -0.2, [0, 0, 0], 4),
      shL: hold(1, -0.3, 0, 0.35), shR: hold(1, -0.3, 0, -0.35),
      elL: hold(1, -1.4), elR: hold(1, -1.4),
      chest: osc(1, 1, -0.06, 0.06, [0, 0, 0], 3),
    },
    bob: [[0, 0], [0.125, 0.015], [0.25, 0], [0.375, 0.015], [0.5, 0], [0.625, 0.015], [0.75, 0], [0.875, 0.015], [1, 0]],
  },
  knead: {
    dur: 1.2,
    bones: {
      spine: hold(1.2, 0.28), head: hold(1.2, 0.3),
      shL: [[0, -0.9, 0, 0.05], [0.3, -0.6, 0, 0.05], [0.6, -0.9, 0, 0.05], [0.9, -0.6, 0, 0.05], [1.2, -0.9, 0, 0.05]],
      shR: [[0, -0.6, 0, -0.05], [0.3, -0.9, 0, -0.05], [0.6, -0.6, 0, -0.05], [0.9, -0.9, 0, -0.05], [1.2, -0.6, 0, -0.05]],
      elL: hold(1.2, -0.7), elR: hold(1.2, -0.7),
    },
    bob: [[0, 0], [0.3, -0.02], [0.6, 0], [0.9, -0.02], [1.2, 0]],
  },
  serve: {
    dur: 2.2,
    bones: {
      shR: [[0, -0.2, 0, -0.08], [0.6, -0.4, 0, -0.1], [1.0, -1.3, 0, -0.1], [1.5, -1.3, 0, -0.1], [2.2, -0.2, 0, -0.08]],
      elR: [[0, -0.6, 0, 0], [0.6, -1.4, 0, 0], [1.0, -0.2, 0, 0], [1.5, -0.2, 0, 0], [2.2, -0.6, 0, 0]],
      shL: hold(2.2, -0.2, 0, 0.1), elL: hold(2.2, -0.6),
      spine: [[0, 0.02, 0, 0], [1.0, 0.12, 0, 0], [1.5, 0.12, 0, 0], [2.2, 0.02, 0, 0]],
      head: [[0, 0.1, 0, 0], [1.0, 0.2, 0, 0], [2.2, 0.1, 0, 0]],
    },
  },
  repair: {
    dur: 1.4,
    bones: {
      thL: hold(1.4, -1.3, 0.15), thR: hold(1.4, -0.9, -0.15), knL: hold(1.4, 2.0), knR: hold(1.4, 1.6), ftL: hold(1.4, -0.4), ftR: hold(1.4, -0.4),
      spine: hold(1.4, 0.45), head: hold(1.4, 0.3),
      shL: hold(1.4, -1.0, 0, 0.1), elL: hold(1.4, -0.5),
      shR: osc(1.4, 0, -1.25, -0.9, [0, 0, -0.1], 3), elR: osc(1.4, 0, -0.4, -0.8, [0, 0, 0], 3),
    },
    bob: [[0, -0.42], [1.4, -0.42]],
  },
  write: {
    dur: 1.6,
    bones: {
      spine: hold(1.6, 0.2), head: hold(1.6, 0.35),
      shR: hold(1.6, -0.7, 0, -0.05), elR: hold(1.6, -1.0),
      haR: osc(1.6, 1, -0.25, 0.25, [0, 0, 0], 4),
      shL: hold(1.6, -0.55, 0, 0.1), elL: hold(1.6, -1.1),
    },
  },
  phone: {
    dur: 2.6,
    bones: {
      shR: hold(2.6, -0.5, 0, -0.55), elR: hold(2.6, -2.35, 0.4, 0), haR: hold(2.6, 0, 0, 0.3),
      shL: hold(2.6, -0.3, 0, 0.12), elL: hold(2.6, -0.8),
      head: [[0, 0, 0, -0.15], [1.3, 0.05, 0.15, -0.18], [2.6, 0, 0, -0.15]],
      hips: [[0, 0, 0, 0.03], [1.3, 0, 0, -0.03], [2.6, 0, 0, 0.03]],
    },
  },
  wait: {
    dur: 3.2,
    bones: {
      shL: hold(3.2, -0.5, 0, -0.25), elL: hold(3.2, -1.7, 0, 0),
      shR: hold(3.2, -0.55, 0, 0.25), elR: hold(3.2, -1.6, 0, 0),
      hips: [[0, 0, 0, 0.04], [1.6, 0, 0, -0.04], [3.2, 0, 0, 0.04]],
      head: [[0, 0, -0.2, 0], [1.6, 0, 0.25, 0], [3.2, 0, -0.2, 0]],
    },
  },
  nod: { dur: 0.9, bones: { head: [[0, 0, 0, 0], [0.2, 0.32, 0, 0], [0.4, -0.04, 0, 0], [0.6, 0.25, 0, 0], [0.9, 0, 0, 0]] } },
  shake: { dur: 0.9, bones: { head: [[0, 0, 0, 0], [0.2, 0, 0.4, 0], [0.4, 0, -0.4, 0], [0.6, 0, 0.3, 0], [0.9, 0, 0, 0]] } },
  shrug: {
    dur: 1.2,
    bones: {
      shL: [[0, 0, 0, 0.08], [0.3, -0.2, 0, 0.45], [0.9, -0.2, 0, 0.45], [1.2, 0, 0, 0.08]],
      shR: [[0, 0, 0, -0.08], [0.3, -0.2, 0, -0.45], [0.9, -0.2, 0, -0.45], [1.2, 0, 0, -0.08]],
      elL: [[0, -0.1, 0, 0], [0.3, -1.4, 0, 0.5], [0.9, -1.4, 0, 0.5], [1.2, -0.1, 0, 0]],
      elR: [[0, -0.1, 0, 0], [0.3, -1.4, 0, -0.5], [0.9, -1.4, 0, -0.5], [1.2, -0.1, 0, 0]],
      head: [[0, 0, 0, 0], [0.3, 0, 0, 0.2], [0.9, 0, 0, 0.2], [1.2, 0, 0, 0]],
    },
    bob: [[0, 0], [0.3, 0.02], [0.9, 0.02], [1.2, 0]],
  },
  cheer: {
    dur: 1.1,
    bones: {
      shL: [[0, 0, 0, 0.08], [0.25, 0, 0, 2.7], [0.85, 0, 0, 2.7], [1.1, 0, 0, 0.08]],
      shR: [[0, 0, 0, -0.08], [0.25, 0, 0, -2.7], [0.85, 0, 0, -2.7], [1.1, 0, 0, -0.08]],
      head: [[0, 0, 0, 0], [0.4, -0.3, 0, 0], [1.1, 0, 0, 0]],
    },
    bob: [[0, 0], [0.3, 0.18], [0.5, 0], [0.7, 0.12], [0.9, 0], [1.1, 0]],
  },
};

const BOB_BASE = 0;
let clipCache: Map<AnimName, THREE.AnimationClip> | null = null;

function buildClips(): Map<AnimName, THREE.AnimationClip> {
  const map = new Map<AnimName, THREE.AnimationClip>();
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  for (const [name, def] of Object.entries(CLIPS) as [AnimName, ClipDef][]) {
    const tracks: THREE.KeyframeTrack[] = [];
    for (const bone of BONES) {
      if (bone === 'bob') continue;
      const keys = def.bones[bone] ?? (() => { const r = REST[bone] ?? [0, 0, 0]; return hold(def.dur, r[0], r[1], r[2]); })();
      const times: number[] = [];
      const values: number[] = [];
      for (const [t, x, y, z] of keys) {
        times.push(t);
        e.set(x, y, z);
        q.setFromEuler(e);
        values.push(q.x, q.y, q.z, q.w);
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values));
    }
    const bob = def.bob ?? [[0, 0], [def.dur, 0]];
    tracks.push(new THREE.VectorKeyframeTrack('bob.position', bob.map((b) => b[0]), bob.flatMap((b) => [0, BOB_BASE + b[1], 0])));
    map.set(name, new THREE.AnimationClip(name, def.dur, tracks));
  }
  return map;
}

// ------------------------------------------------------------------ géométries partagées

const geoCache = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}
/** Segment (capsule) suspendu sous l'articulation, longueur `len`. */
const limb = (r: number, len: number) => geo(`limb${r}|${len}`, () => new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 4, 10).translate(0, -len / 2, 0));
const sphere = (r: number, ws = 18, hs = 14) => geo(`sph${r}|${ws}`, () => new THREE.SphereGeometry(r, ws, hs));

// ------------------------------------------------------------------ lunettes

const EMOTION_TINT: Record<Emotion, string> = {
  neutral: '#000000', happy: '#ffd45a', laugh: '#ffae2e', surprised: '#7ae0ff', confused: '#b58cff',
  annoyed: '#ff5a3c', sad: '#5a8cff', love: '#ff6fa8', thinking: '#8ff0c8',
};

function lensShape(style: (typeof GLASSES_STYLES)[number]): THREE.Shape {
  const s = new THREE.Shape();
  switch (style) {
    case 'round': case 'goggles':
      s.absarc(0, 0, 0.036, 0, Math.PI * 2, false); break;
    case 'aviator':
      s.moveTo(-0.04, 0.025); s.quadraticCurveTo(0, 0.035, 0.042, 0.025);
      s.quadraticCurveTo(0.045, -0.03, 0.005, -0.04); s.quadraticCurveTo(-0.04, -0.035, -0.04, 0.025); break;
    case 'cat':
      s.moveTo(-0.04, 0.012); s.quadraticCurveTo(-0.01, 0.03, 0.052, 0.04);
      s.quadraticCurveTo(0.045, -0.03, 0.0, -0.03); s.quadraticCurveTo(-0.042, -0.028, -0.04, 0.012); break;
    case 'heart':
      s.moveTo(0, -0.035); s.bezierCurveTo(-0.05, 0.0, -0.035, 0.04, 0, 0.018); s.bezierCurveTo(0.035, 0.04, 0.05, 0.0, 0, -0.035); break;
    case 'sun': {
      const w = 0.05, h = 0.036, r = 0.012;
      s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h);
      s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); break;
    }
    default: { // square, half, sport (rectangle arrondi)
      const w = 0.043, h = 0.028, r = 0.008;
      s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h);
      s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    }
  }
  return s;
}

/**
 * Construit une paire de lunettes (repère : centre entre les deux verres, verres vers +z).
 * `span` = demi-écart entre les centres des verres (0.05 pour une tête humaine).
 */
export function buildGlasses(style: (typeof GLASSES_STYLES)[number], frame: string, lens: string, span = 0.05, templeLen = 0.13): { group: THREE.Group; lensMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  g.name = 'glasses';
  const frameMat = MAT.color(frame, 0.35, 0.3);
  const dark = style === 'sun' || style === 'sport';
  const lensMat = new THREE.MeshStandardMaterial({
    color: lens, roughness: 0.05, metalness: 0.2, transparent: true, opacity: dark ? 0.92 : 0.55,
    emissive: new THREE.Color('#000000'), emissiveIntensity: 1, side: THREE.DoubleSide,
  });
  if (style === 'sport') {
    // bandeau enveloppant d'une seule pièce, centré sur la tête (theta = 0 vers +z)
    const holder = new THREE.Group();
    holder.position.z = -0.128;
    holder.add(new THREE.Mesh(geo('g-sport', () => new THREE.CylinderGeometry(0.139, 0.139, 0.045, 24, 1, true, -1.0, 2.0)), lensMat));
    holder.add(new THREE.Mesh(geo('g-sport-frame', () => new THREE.CylinderGeometry(0.135, 0.135, 0.058, 24, 1, true, -1.1, 2.2)), frameMat));
    g.add(holder);
    return { group: g, lensMat };
  }
  const shape = lensShape(style);
  const lensGeo = geo(`g-lens-${style}`, () => new THREE.ShapeGeometry(shape, 12));
  const rimGeo = geo(`g-rim-${style}`, () => {
    const scale = style === 'goggles' ? 1.35 : 1.18;
    return new THREE.ShapeGeometry(shape, 12).scale(scale, scale, 1);
  });
  for (const side of [-1, 1]) {
    const l = new THREE.Mesh(lensGeo, lensMat);
    l.position.set(side * span, 0, 0.002);
    if (side < 0) l.scale.x = -1; // symétrie (aviateur, papillon)
    g.add(l);
    if (style !== 'half') {
      const rim = new THREE.Mesh(rimGeo, frameMat);
      rim.position.set(side * span, 0, -0.001);
      if (side < 0) rim.scale.x = -1;
      g.add(rim);
    } else {
      const bar = new THREE.Mesh(geo('g-half', () => new THREE.BoxGeometry(0.094, 0.009, 0.008)), frameMat);
      bar.position.set(side * span, 0.026, 0);
      g.add(bar);
    }
  }
  // pont
  const bridge = new THREE.Mesh(geo('g-bridge', () => new THREE.BoxGeometry(0.03, 0.007, 0.006)), frameMat);
  bridge.position.set(0, 0.012, 0);
  g.add(bridge);
  // branches
  const edge = span + (style === 'sun' ? 0.05 : 0.045);
  for (const side of [-1, 1]) {
    const t = new THREE.Mesh(geo(`g-temple${templeLen}`, () => new THREE.BoxGeometry(0.006, 0.007, templeLen).translate(0, 0, -templeLen / 2)), frameMat);
    t.position.set(side * edge, 0.012, 0);
    t.rotation.y = side * -0.12;
    g.add(t);
  }
  if (style === 'goggles') {
    const strap = new THREE.Mesh(geo('g-strap', () => new THREE.TorusGeometry(0.138, 0.012, 6, 28).rotateX(Math.PI / 2)), MAT.color('#3a2a1e', 0.9));
    strap.position.set(0, 0, -0.125);
    g.add(strap);
  }
  return { group: g, lensMat };
}

// ------------------------------------------------------------------ bulles d'émotion (symboles, jamais de visage)

const bubbleCache = new Map<Emotion, THREE.SpriteMaterial>();
const BUBBLE_SYMBOL: Record<Emotion, { s: string; c: string }> = {
  neutral: { s: '…', c: '#555' }, happy: { s: '♪', c: '#e0a400' }, laugh: { s: 'ha!', c: '#e07b00' }, surprised: { s: '!', c: '#1b8fd6' },
  confused: { s: '?', c: '#7d4fd6' }, annoyed: { s: '#', c: '#d63b1b' }, sad: { s: '💧', c: '#3b6fd6' }, love: { s: '♥', c: '#e2366f' }, thinking: { s: '···', c: '#2e8b57' },
};
function bubbleMaterial(e: Emotion): THREE.SpriteMaterial {
  let m = bubbleCache.get(e);
  if (m) return m;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fffdf6';
  g.strokeStyle = '#2a2420';
  g.lineWidth = 5;
  g.beginPath(); g.ellipse(64, 56, 52, 44, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(48, 92); g.lineTo(40, 122); g.lineTo(70, 96); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fffdf6'; g.fillRect(46, 86, 26, 10);
  const sym = BUBBLE_SYMBOL[e];
  g.fillStyle = sym.c;
  g.font = `bold ${sym.s.length > 2 ? 40 : 64}px Cairo, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(sym.s, 64, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  m = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  bubbleCache.set(e, m);
  return m;
}

// ------------------------------------------------------------------ personnage

export interface CharacterOptions { shadows?: boolean }

export class Character {
  root = new THREE.Group();
  bones = {} as Record<BoneName, THREE.Object3D>;
  mixer: THREE.AnimationMixer;
  lensMat!: THREE.MeshStandardMaterial;
  emotion: Emotion = 'neutral';
  /** Amplitude vocale 0..1 (fournie par le TTS) : pulse les verres et la tête. */
  voiceAmp = 0;
  private actions = new Map<AnimName, THREE.AnimationAction>();
  private current: AnimName = 'idle';
  private base: AnimName = 'idle';
  private tint = new THREE.Color('#000000');
  private targetTint = new THREE.Color('#000000');
  private bubble: THREE.Sprite;
  private bubbleT = 0;
  private emotionHold = 0;
  private t = Math.random() * 10;

  constructor(public appearance: Appearance, opts: CharacterOptions = {}) {
    this.root.name = 'character';
    this.buildRig();
    this.dress(appearance, opts.shadows ?? true);
    this.root.scale.setScalar(appearance.height);

    this.bubble = new THREE.Sprite(bubbleMaterial('neutral'));
    this.bubble.position.set(0.25, 2.15, 0);
    this.bubble.scale.setScalar(0.001);
    this.bubble.visible = false;
    this.bubble.renderOrder = 10;
    this.root.add(this.bubble);

    this.mixer = new THREE.AnimationMixer(this.root);
    clipCache ??= buildClips();
    for (const [name, clip] of clipCache) {
      const a = this.mixer.clipAction(clip);
      if (ONCE.includes(name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(name, a);
    }
    const idle = this.actions.get('idle')!;
    idle.play();
    idle.time = Math.random() * 2;
    this.mixer.addEventListener('finished', (e) => {
      const a = e.action as THREE.AnimationAction;
      if (a === this.actions.get(this.current) && ONCE.includes(this.current)) this.play(this.base, 0.3);
    });
  }

  private buildRig(): void {
    const mk = (name: BoneName, parent: THREE.Object3D | null, x: number, y: number, z = 0) => {
      const o = new THREE.Object3D();
      o.name = name;
      o.position.set(x, y, z);
      const r = REST[name];
      if (r) o.rotation.set(r[0], r[1], r[2]);
      (parent ?? this.root).add(o);
      this.bones[name] = o;
      return o;
    };
    const bob = mk('bob', null, 0, 0);
    const hips = mk('hips', bob, 0, 0.95);
    const spine = mk('spine', hips, 0, 0.1);
    const chest = mk('chest', spine, 0, 0.24);
    const neck = mk('neck', chest, 0, 0.26);
    mk('head', neck, 0, 0.09);
    const shL = mk('shL', chest, 0.2, 0.2); const elL = mk('elL', shL, 0, -0.29); mk('haL', elL, 0, -0.26);
    const shR = mk('shR', chest, -0.2, 0.2); const elR = mk('elR', shR, 0, -0.29); mk('haR', elR, 0, -0.26);
    const thL = mk('thL', hips, 0.095, -0.03); const knL = mk('knL', thL, 0, -0.45); mk('ftL', knL, 0, -0.44);
    const thR = mk('thR', hips, -0.095, -0.03); const knR = mk('knR', thR, 0, -0.45); mk('ftR', knR, 0, -0.44);
  }

  private dress(a: Appearance, shadows: boolean): void {
    const b = this.bones;
    const skin = MAT.color(a.skin, 0.65);
    const top = MAT.color(a.topColor, 0.85);
    const bottom = MAT.color(a.bottomColor, 0.85);
    const shoes = MAT.color(a.shoes, 0.6);
    const w = a.body === 'slim' ? 0.88 : a.body === 'stocky' ? 1.18 : 1;
    const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, cast = true) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = shadows && cast;
      mesh.receiveShadow = false;
      parent.add(mesh);
      return mesh;
    };
    const robe = a.top === 'djellaba' || a.top === 'gandoura';
    const longSkirt = a.bottom === 'long_skirt' || robe;

    // ---- tête : sphère lisse, AUCUN trait facial
    add(b.head, sphere(0.125, 24, 18), skin, 0, 0.12, 0.005, 0.92, 1.05, 0.98);
    add(b.neck, limb(0.05, 0.12), skin, 0, 0.1, 0, 1, 1, 1, false);

    // ---- torse
    const torsoGeo = geo('torso', () => new THREE.CapsuleGeometry(0.16, 0.26, 6, 14).translate(0, 0.17, 0));
    add(b.spine, torsoGeo, top, 0, 0.02, 0, w, 1, 0.72 * w);
    add(b.hips, geo('pelvis', () => new THREE.CapsuleGeometry(0.15, 0.06, 6, 14)), longSkirt ? top : bottom, 0, 0.02, 0, w, 1, 0.75 * w);

    // détails du haut
    switch (a.top) {
      case 'apron': {
        add(b.spine, geo('apron', () => new THREE.BoxGeometry(0.28, 0.6, 0.02).translate(0, -0.05, 0)), MAT.color('#f4f1ea', 0.9), 0, 0.05, 0.125 * w, w, 1, 1, false);
        break;
      }
      case 'suit':
        add(b.chest, geo('tie', () => new THREE.BoxGeometry(0.04, 0.24, 0.015)), MAT.color('#7a1e2a', 0.6), 0, 0.02, 0.118 * w, 1, 1, 1, false);
        add(b.chest, geo('collar', () => new THREE.BoxGeometry(0.12, 0.06, 0.015)), MAT.color('#f7f7f7', 0.6), 0, 0.17, 0.112 * w, 1, 1, 1, false);
        break;
      case 'football':
        add(b.chest, geo('stripe', () => new THREE.BoxGeometry(0.33, 0.07, 0.25)), MAT.color('#ffffff', 0.8), 0, 0.05, 0, w, 1, w, false);
        break;
      case 'overalls':
        add(b.spine, geo('bib', () => new THREE.BoxGeometry(0.24, 0.3, 0.02)), bottom, 0, 0.15, 0.12 * w, w, 1, 1, false);
        break;
      case 'school':
        add(b.chest, geo('collar', () => new THREE.BoxGeometry(0.12, 0.06, 0.015)), MAT.color('#f7f7f7', 0.6), 0, 0.17, 0.112 * w, 1, 1, 1, false);
        break;
      case 'hoodie':
        add(b.chest, geo('hood', () => new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.2, 0.7, 0.9)), top, 0, 0.24, -0.1, 1, 1, 1, false);
        break;
      case 'jacket':
        add(b.chest, geo('zip', () => new THREE.BoxGeometry(0.015, 0.4, 0.01)), MAT.color('#cccccc', 0.4, 0.6), 0, -0.02, 0.118 * w, 1, 1, 1, false);
        break;
      default: break;
    }

    // ---- bras
    const sleeve = a.top === 'tshirt' || a.top === 'football' ? skin : top;
    for (const s of ['L', 'R'] as const) {
      add(b[`sh${s}`], limb(0.055 * Math.min(w, 1.1), 0.3), top);
      add(b[`el${s}`], limb(0.047, 0.27), sleeve);
      add(b[`ha${s}`], sphere(0.05, 10, 8), skin, 0, -0.03, 0, 1, 1.2, 0.8, false);
      if (a.top === 'tshirt' || a.top === 'football') add(b[`el${s}`], limb(0.052, 0.06), top, 0, 0.02, 0, 1, 1, 1, false);
    }

    // ---- jambes
    const shortsLike = a.bottom === 'shorts' || a.bottom === 'skirt';
    for (const s of ['L', 'R'] as const) {
      add(b[`th${s}`], limb(0.075 * Math.min(w, 1.12), 0.47), longSkirt ? top : a.bottom === 'skirt' ? skin : bottom);
      add(b[`kn${s}`], limb(0.058, 0.45), shortsLike || longSkirt ? (longSkirt ? bottom : skin) : bottom);
      add(b[`ft${s}`], geo('foot', () => new THREE.BoxGeometry(0.1, 0.07, 0.22).translate(0, -0.005, 0.05)), shoes);
    }
    if (a.bottom === 'shorts') for (const s of ['L', 'R'] as const) add(b[`th${s}`], limb(0.082, 0.28), bottom, 0, 0, 0, 1, 1, 1, false);
    if (a.bottom === 'skirt') add(b.hips, geo('skirt', () => new THREE.CylinderGeometry(0.17, 0.27, 0.42, 16, 1, true).translate(0, -0.2, 0)), bottom, 0, 0, 0, w, 1, 0.85 * w);
    if (longSkirt) {
      // robe longue : cône du bassin aux chevilles (suit les hanches, pas les jambes)
      const robeMat = robe ? top : bottom;
      add(b.hips, geo('robe', () => new THREE.CylinderGeometry(0.17, 0.3, 0.86, 18, 1, true).translate(0, -0.42, 0)), robeMat, 0, 0, 0, w, 1, 0.85 * w);
      if (a.top === 'djellaba') add(b.spine, geo('robe-trim', () => new THREE.BoxGeometry(0.03, 0.5, 0.01)), MAT.color('#e8d8a8', 0.6), 0, 0.12, 0.12 * w, 1, 1, 1, false);
    }

    // ---- cheveux & couvre-chef (jamais sur la zone du visage)
    const hairM = MAT.color(a.hairColor, 0.9);
    const hw = MAT.color(a.headwearColor, 0.85);
    const head = b.head;
    const covers = a.headwear === 'hijab' || a.headwear === 'helmet';
    if (!covers) {
      switch (a.hair) {
        case 'short': add(head, geo('hair-short', () => new THREE.SphereGeometry(0.131, 20, 12, 0, Math.PI * 2, 0, 1.25).rotateX(-0.35)), hairM, 0, 0.13, -0.005, 0.95, 1, 1); break;
        case 'curly':
          add(head, geo('hair-short', () => new THREE.SphereGeometry(0.131, 20, 12, 0, Math.PI * 2, 0, 1.25).rotateX(-0.35)), hairM, 0, 0.13, -0.005, 0.97, 1.02, 1);
          for (let i = 0; i < 9; i++) {
            const an = (i / 9) * Math.PI * 2;
            add(head, sphere(0.045, 8, 6), hairM, Math.cos(an) * 0.1, 0.2 + (i % 2) * 0.03, Math.sin(an) * 0.09 - 0.03, 1, 1, 1, false);
          }
          break;
        case 'long':
          add(head, geo('hair-short', () => new THREE.SphereGeometry(0.131, 20, 12, 0, Math.PI * 2, 0, 1.25).rotateX(-0.35)), hairM, 0, 0.13, -0.005, 0.97, 1.02, 1.02);
          add(head, geo('hair-long', () => new THREE.BoxGeometry(0.24, 0.3, 0.07)), hairM, 0, 0.0, -0.09, 1, 1, 1, false);
          break;
        case 'bun':
          add(head, geo('hair-short', () => new THREE.SphereGeometry(0.131, 20, 12, 0, Math.PI * 2, 0, 1.25).rotateX(-0.35)), hairM, 0, 0.13, -0.005, 0.95, 1, 1);
          add(head, sphere(0.06, 12, 10), hairM, 0, 0.23, -0.09, 1, 1, 1, false);
          break;
        case 'ponytail':
          add(head, geo('hair-short', () => new THREE.SphereGeometry(0.131, 20, 12, 0, Math.PI * 2, 0, 1.25).rotateX(-0.35)), hairM, 0, 0.13, -0.005, 0.95, 1, 1);
          add(head, limb(0.035, 0.22), hairM, 0, 0.2, -0.13, 1, 1, 1, false).rotation.x = 0.5;
          break;
        default: break;
      }
    }
    switch (a.headwear) {
      case 'cap':
        add(head, geo('cap', () => new THREE.SphereGeometry(0.135, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)), hw, 0, 0.16, -0.005, 0.97, 0.75, 1);
        add(head, geo('brim', () => new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.3)), hw, 0, 0.17, 0.08, 1, 1, 1, false);
        break;
      case 'hijab':
        // couvre crâne, nuque et cou ; laisse l'ovale du visage (lisse) apparent
        add(head, geo('hijab', () => new THREE.SphereGeometry(0.142, 24, 16, Math.PI * 0.72, Math.PI * 1.56, 0, Math.PI * 0.82)), hw, 0, 0.12, -0.005, 0.97, 1.08, 1.02);
        add(b.neck, geo('hijab-drape', () => new THREE.CylinderGeometry(0.1, 0.2, 0.2, 18, 1, true)), hw, 0, 0.02, -0.01, 1, 1, 0.9, false);
        break;
      case 'chech':
        for (let i = 0; i < 3; i++) add(head, geo('turban', () => new THREE.TorusGeometry(0.115, 0.035, 8, 20).rotateX(Math.PI / 2)), hw, 0, 0.17 + i * 0.035, -0.01, 1 - i * 0.12, 1, 1 - i * 0.12, false);
        break;
      case 'chechia':
        add(head, geo('chechia', () => new THREE.CylinderGeometry(0.1, 0.115, 0.1, 18)), hw, 0, 0.22, -0.01);
        break;
      case 'beret':
        add(head, sphere(0.14, 16, 8), hw, 0.02, 0.21, -0.01, 1.05, 0.35, 1.05);
        break;
      case 'baker_hat':
        add(head, geo('baker', () => new THREE.CylinderGeometry(0.14, 0.12, 0.16, 18)), MAT.color('#fbfbf7', 0.9), 0, 0.26, -0.01);
        add(head, sphere(0.15, 16, 10), MAT.color('#fbfbf7', 0.9), 0, 0.34, -0.01, 1, 0.45, 1, false);
        break;
      case 'headscarf':
        add(head, geo('scarf', () => new THREE.SphereGeometry(0.138, 20, 12, 0, Math.PI * 2, 0, 1.5).rotateX(-0.45)), hw, 0, 0.12, -0.01, 0.98, 1.02, 1.02);
        add(head, sphere(0.035, 8, 6), hw, 0, 0.06, -0.14, 1, 1, 1, false);
        break;
      case 'helmet':
        add(head, geo('helmet', () => new THREE.SphereGeometry(0.16, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.6)), hw, 0, 0.1, -0.01, 1, 1.05, 1.05);
        break;
      default: break;
    }

    // ---- lunettes : le SEUL trait facial
    const gl = buildGlasses(a.glasses.style, a.glasses.frame, a.glasses.lens);
    gl.group.position.set(0, 0.135, 0.128);
    head.add(gl.group);
    this.lensMat = gl.lensMat;
  }

  /** Lance une animation en fondu (les animations « une fois » reviennent à la base). */
  play(name: AnimName, fade = 0.25, speed = 1): void {
    if (!ONCE.includes(name)) this.base = name;
    const next = this.actions.get(name)!;
    next.timeScale = speed;
    if (name === this.current) return;
    const prev = this.actions.get(this.current)!;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    prev.crossFadeTo(next, fade, false);
    this.current = name;
  }

  playOnce(name: AnimName): void {
    const a = this.actions.get(name)!;
    if (this.current === name) { a.reset(); a.play(); return; }
    this.play(name, 0.2);
  }

  setSpeed(scale: number): void { this.actions.get(this.current)!.timeScale = scale; }
  get anim(): AnimName { return this.current; }

  /** Émotion : teinte des verres + bulle symbolique. */
  setEmotion(e: Emotion, bubble = true): void {
    this.emotion = e;
    this.targetTint.set(EMOTION_TINT[e]);
    this.emotionHold = 6;
    if (bubble && e !== 'neutral') {
      this.bubble.material = bubbleMaterial(e);
      this.bubble.visible = true;
      this.bubbleT = 2.6;
    }
  }

  update(dt: number): void {
    this.t += dt;
    this.mixer.update(dt);
    // retour progressif au neutre
    if (this.emotionHold > 0) { this.emotionHold -= dt; if (this.emotionHold <= 0) this.targetTint.set('#000000'); }
    this.tint.lerp(this.targetTint, Math.min(1, dt * 4));
    const pulse = this.voiceAmp * 1.6 + (this.emotion === 'love' ? (Math.sin(this.t * 6) * 0.5 + 0.5) * 0.4 : 0);
    this.lensMat.emissive.copy(this.tint).multiplyScalar(0.7 + pulse);
    if (this.voiceAmp > 0.01) {
      // la parole anime légèrement la tête (rythme de la voix)
      this.bones.head.rotation.x += Math.sin(this.t * 13) * this.voiceAmp * 0.06;
      this.bones.head.rotation.z += Math.sin(this.t * 7) * this.voiceAmp * 0.03;
    }
    if (this.bubble.visible) {
      this.bubbleT -= dt;
      const life = 2.6 - this.bubbleT;
      const s = life < 0.2 ? (life / 0.2) * 0.55 : this.bubbleT < 0.3 ? Math.max(0.001, (this.bubbleT / 0.3) * 0.5) : 0.5 + Math.sin(life * 5) * 0.02;
      this.bubble.scale.setScalar(s);
      this.bubble.position.y = 2.1 + Math.min(life, 0.5) * 0.15;
      if (this.bubbleT <= 0) this.bubble.visible = false;
    }
  }
}

// ------------------------------------------------------------------ apparences aléatoires (foule)

const SKINS = ['#f1c9a5', '#e0ac82', '#d49a6a', '#c58c5c', '#b47a4e', '#9c6a43', '#7d5236', '#5c3b28'];
const HAIR_COLORS = ['#1b1410', '#2b1d14', '#3d2a1c', '#5a3b22', '#8a6a4a', '#b7b2aa', '#e6e2da'];
const CLOTH = ['#2f5d8a', '#8a2f3d', '#3f7a4e', '#e3d6b8', '#f4f1ea', '#2a2a30', '#c96f4a', '#6b4f8a', '#1f6f8b', '#d9a441', '#7a7f87', '#b84a6a', '#4a6a2f', '#e8e2d0'];
const FRAMES = ['#111111', '#6b3f1f', '#c9a227', '#b0306a', '#1f5fa8', '#e23b5a', '#2e8b57', '#ffffff', '#ff6b00', '#7a7f87'];
const LENSES = ['#e8f4ff', '#dff7e8', '#fff1d6', '#202830', '#3a2a1a', '#ffe3f0', '#e0e8ff'];

export function randomAppearance(rand: () => number, kind: 'adult' | 'kid' | 'elder' = 'adult'): Appearance {
  return randomLook(rand, kind).appearance;
}

/** Apparence aléatoire + genre (pour la voix et le prénom des passants). */
export function randomLook(rand: () => number, kind: 'adult' | 'kid' | 'elder' = 'adult'): { appearance: Appearance; female: boolean } {
  const p = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
  const female = rand() < 0.5;
  const height = kind === 'kid' ? 0.6 + rand() * 0.15 : (female ? 0.92 : 0.98) + rand() * 0.1 - (kind === 'elder' ? 0.04 : 0);
  const top = female ? p(['blouse', 'jacket', 'tshirt', 'djellaba', 'shirt', 'hoodie'] as const) : p(['tshirt', 'shirt', 'jacket', 'hoodie', 'football', 'gandoura', 'suit'] as const);
  const headwear = female ? p(['none', 'hijab', 'hijab', 'headscarf', 'none'] as const) : p(['none', 'none', 'cap', kind === 'elder' ? 'chechia' : 'none', 'beret'] as const);
  const appearance: Appearance = {
    body: p(['slim', 'average', 'average', 'stocky'] as const),
    height,
    skin: p(SKINS),
    hair: female ? p(['long', 'bun', 'ponytail', 'curly'] as const) : p(['short', 'short', 'curly', 'none'] as const),
    hairColor: kind === 'elder' ? p(['#b7b2aa', '#e6e2da']) : p(HAIR_COLORS),
    headwear: kind === 'kid' ? (rand() < 0.3 ? 'cap' : 'none') : headwear,
    headwearColor: p(CLOTH),
    top: kind === 'kid' ? p(['tshirt', 'football', 'school', 'hoodie'] as const) : top,
    topColor: p(CLOTH),
    bottom: female ? p(['jeans', 'long_skirt', 'pants', 'skirt'] as const) : p(['jeans', 'pants', 'pants', 'shorts'] as const),
    bottomColor: p(CLOTH),
    shoes: p(['#2a2420', '#f4f4f4', '#5a3b22', '#1f1f22', '#8a2f3d']),
    glasses: { style: p(GLASSES_STYLES), frame: p(FRAMES), lens: p(LENSES) },
  };
  return { appearance, female };
}
