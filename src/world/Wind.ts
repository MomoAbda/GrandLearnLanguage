/**
 * Vent global : une brise de fond qui varie lentement, ponctuée de rafales.
 * Les matériaux « souples » (feuillage, palmes, linge, drapeaux, ballons) reçoivent
 * un petit morceau de vertex shader qui les fait onduler ; les particules (feuilles,
 * poussière) et l'ambiance sonore lisent les mêmes valeurs.
 */
import * as THREE from 'three';

export const wind = {
  time: { value: 0 },
  /** Force courante 0..1 (brise + rafale). */
  strength: { value: 0.35 },
  /** Direction horizontale normalisée (x, z). */
  dir: { value: new THREE.Vector2(0.8, 0.6).normalize() },
  /** Rafale en cours 0..1 (pour les particules et le son). */
  gust: 0,
};

let nextGust = 6;
let gustT = -1;
let gustLen = 2.5;
let heading = Math.atan2(0.6, 0.8);

/** Fait évoluer le vent (dt en secondes réelles). */
export function updateWind(dt: number, indoors: boolean): void {
  const t = (wind.time.value += dt);
  // brise de fond : somme de sinus lents (jamais nulle, jamais violente)
  const base = 0.28 + 0.12 * Math.sin(t * 0.11) + 0.06 * Math.sin(t * 0.37 + 1.3);
  // rafales aléatoires
  nextGust -= dt;
  if (nextGust <= 0 && gustT < 0) { gustT = 0; gustLen = 2 + Math.random() * 2.5; nextGust = 7 + Math.random() * 12; }
  if (gustT >= 0) {
    gustT += dt;
    const k = gustT / gustLen;
    wind.gust = k >= 1 ? 0 : Math.sin(Math.PI * k) ** 2;
    if (k >= 1) gustT = -1;
  } else wind.gust = 0;
  // la direction tourne très lentement
  heading += Math.sin(t * 0.05) * 0.02 * dt;
  wind.dir.value.set(Math.cos(heading), Math.sin(heading));
  wind.strength.value = indoors ? 0 : Math.min(1, base + wind.gust * 0.55);
}

export type SwayMode = 'tree' | 'palm' | 'bush' | 'cloth' | 'balloon';

const MODE_ID: Record<SwayMode, number> = { tree: 0, palm: 1, bush: 2, cloth: 3, balloon: 4 };

/**
 * Ajoute l'ondulation au vent à un matériau standard.
 * - tree / bush : poids selon la hauteur locale ; palm : selon la distance au cœur de la couronne ;
 * - cloth / balloon : poids lu dans uv.y (0 = point d'attache, 1 = bord libre), phase dans uv.x.
 */
export function windSway<T extends THREE.Material>(mat: T, mode: SwayMode, amount = 1): T {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.uniforms.uWindTime = wind.time;
    shader.uniforms.uWindStr = wind.strength;
    shader.uniforms.uWindDir = wind.dir;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uWindTime;
uniform float uWindStr;
uniform vec2 uWindDir;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  const int MODE = ${MODE_ID[mode]};
  const float AMOUNT = ${amount.toFixed(3)};
  vec3 anchor = vec3(0.0);
  mat3 rotInv = mat3(1.0);
  #ifdef USE_INSTANCING
    anchor = instanceMatrix[3].xyz;
    rotInv = transpose(mat3(instanceMatrix));
  #endif
  vec3 wdir = vec3(uWindDir.x, 0.0, uWindDir.y);
  vec3 ldir = normalize(rotInv * wdir);
  float phase = dot(anchor.xz + (MODE >= 3 ? position.xz : vec2(0.0)), vec2(0.37, 0.23));
  float w = 0.0;
  if (MODE == 0) w = smoothstep(1.2, 5.5, position.y);
  else if (MODE == 1) w = smoothstep(0.3, 3.2, length(position.xz));
  else if (MODE == 2) w = smoothstep(0.4, 1.4, position.y);
  else w = uv.y;
  float t = uWindTime;
  float sway = uWindStr * (0.6 + 0.4 * sin(t * 1.3 + phase));
  float flutter = sin(t * 7.0 + phase * 5.0 + position.x * 2.0 + position.z * 1.7);
  if (MODE <= 2) {
    float bend = (MODE == 1 ? 0.55 : MODE == 2 ? 0.12 : 0.35) * AMOUNT;
    transformed += ldir * w * w * sway * bend;
    transformed.y -= w * w * sway * bend * 0.25;
    transformed += vec3(flutter, flutter * 0.5, -flutter) * w * (0.015 + 0.03 * uWindStr) * AMOUNT;
  } else if (MODE == 3) {
    // linge, drapeaux : le bas suit le vent et claque
    vec3 d = MODE == 3 ? wdir : ldir;
    transformed += d * w * (0.08 + 0.35 * uWindStr) * AMOUNT;
    transformed.y += w * w * 0.12 * uWindStr * AMOUNT;
    transformed += d * w * flutter * 0.05 * (0.4 + uWindStr) * AMOUNT;
  } else {
    // ballons : la grappe se balance au bout des ficelles
    float sw = sin(t * 0.9 + phase) * 0.35 + sin(t * 1.7 + phase * 2.0) * 0.15;
    transformed += (ldir * (0.25 + uWindStr) + vec3(sw, 0.0, -sw * 0.6)) * w * 0.6 * AMOUNT;
  }
}`);
  };
  mat.customProgramCacheKey = () => `wind-${mode}-${amount}`;
  return mat;
}

/**
 * Prépare une géométrie pour les modes cloth/balloon : uv.y = poids (0 en haut
 * à la hauteur `top`, 1 en bas à `top - len`), uv.x = phase.
 */
export function clothWeights(g: THREE.BufferGeometry, top: number, len: number, invert = false): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const k = THREE.MathUtils.clamp((top - pos.getY(i)) / len, 0, 1);
    uv[i * 2] = 0;
    uv[i * 2 + 1] = invert ? 1 - k : k;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
