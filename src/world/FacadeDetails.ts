/**
 * Détails 3D des façades côté rue : vrais balcons en fer forgé, pots de fleurs,
 * linge qui sèche, climatiseurs et stores de boutique au rez-de-chaussée.
 * Les éléments sont alignés sur la grille de fenêtres de la texture de façade
 * (fenêtre au centre de chaque tuile, bas de vitre à 19,8 % de la hauteur de tuile)
 * et fusionnés par matériau : quelques draw calls par quartier seulement.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, TILE_H, TILE_W, paint, place } from './GeoUtils';
import { MAT } from './Materials';

const WIN_BOTTOM = 0.198;
const BAL_W = 2.1;
const BAL_D = 0.7;

const AWNING_COLORS: [string, string][] = [
  ['#b8452f', '#f1e7d4'], ['#2f6fa3', '#f1e7d4'], ['#3f7a4a', '#efe3c8'],
  ['#c98a2b', '#f4ecd8'], ['#7a3b5a', '#efe3d6'], ['#2a2a2e', '#d9a55b'],
];
const CLOTH = ['#e9e4da', '#c94f3d', '#2f6fa3', '#efd27a', '#6aa36f', '#f2b8c6', '#3a3f58', '#ffffff'];
const LEAF = ['#4f7f36', '#5d8a3a', '#3f6e3a', '#6b8f3e'];
const FLOWER = ['#d9354f', '#f08a3c', '#f5d142', '#c04da8', '#ffffff'];

/** Prépare une géométrie pour la fusion (non indexée, colorée). */
function solid(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  return paint(ng, color);
}

let railTpl: THREE.BufferGeometry | null = null;
let slabTpl: THREE.BufferGeometry | null = null;

/** Garde-corps (repère local : façade dans le plan z=0, balcon vers +z, bas à y=0). */
function railTemplate(): THREE.BufferGeometry {
  if (railTpl) return railTpl;
  const parts: THREE.BufferGeometry[] = [];
  const H = 0.95;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    parts.push(solid(new THREE.BoxGeometry(w, h, d).translate(x, y, z), '#ffffff'));
  // main courante avant et latérales
  box(BAL_W, 0.05, 0.06, 0, H, BAL_D - 0.03);
  box(0.05, 0.05, BAL_D, -BAL_W / 2 + 0.025, H, BAL_D / 2);
  box(0.05, 0.05, BAL_D, BAL_W / 2 - 0.025, H, BAL_D / 2);
  // lisse basse
  box(BAL_W, 0.035, 0.035, 0, 0.2, BAL_D - 0.03);
  // barreaux avant
  const n = 9;
  for (let i = 0; i <= n; i++) box(0.025, H, 0.025, -BAL_W / 2 + 0.03 + i * ((BAL_W - 0.06) / n), H / 2, BAL_D - 0.03);
  // barreaux latéraux
  for (const sx of [-1, 1]) for (let i = 1; i <= 2; i++) box(0.025, H, 0.025, sx * (BAL_W / 2 - 0.025), H / 2, (i * BAL_D) / 3);
  // volutes : petits anneaux sur la main courante
  for (let i = 0; i < n; i++) {
    const x = -BAL_W / 2 + 0.03 + (i + 0.5) * ((BAL_W - 0.06) / n);
    parts.push(solid(new THREE.TorusGeometry(0.06, 0.012, 4, 10).translate(x, 0.58, BAL_D - 0.03), '#ffffff'));
  }
  railTpl = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return railTpl;
}

function slabTemplate(): THREE.BufferGeometry {
  if (slabTpl) return slabTpl;
  const slab = solid(new THREE.BoxGeometry(BAL_W + 0.1, 0.12, BAL_D + 0.05).translate(0, -0.06, (BAL_D + 0.05) / 2), '#ddd5c6');
  // consoles sous la dalle
  const c1 = solid(new THREE.BoxGeometry(0.1, 0.22, 0.45).translate(-BAL_W / 2 + 0.2, -0.22, 0.22), '#cfc6b5');
  const c2 = solid(new THREE.BoxGeometry(0.1, 0.22, 0.45).translate(BAL_W / 2 - 0.2, -0.22, 0.22), '#cfc6b5');
  slabTpl = mergeGeometries([slab, c1, c2], false)!;
  return slabTpl;
}

export interface FacadeBatches {
  /** fer forgé (MAT.iron) */
  iron: Batch;
  /** dalles, pots, linge, stores… (MAT.vertexColor) */
  deco: Batch;
}

/**
 * Décore une façade.
 * @param fx,fz   centre de la façade au sol (sur le mur)
 * @param nx,nz   normale sortante (vers la rue)
 * @param width   largeur de la façade
 * @param height  hauteur du mur
 * @param shop    rez-de-chaussée commerçant (stores)
 * @param minRow  premier étage décoré (2 si une enseigne occupe le 1er)
 */
export function decorateFacade(out: FacadeBatches, rand: () => number, fx: number, fz: number, nx: number, nz: number, width: number, height: number, shop: boolean, minRow = 1): void {
  const rot = Math.atan2(nx, nz);
  const tx = Math.cos(rot), tz = -Math.sin(rot); // axe local x en monde
  const cols = Math.max(1, Math.round(width / TILE_W));
  const rows = Math.max(1, Math.round(height / TILE_H));
  const tw = width / cols, th = height / rows;
  if (tw < BAL_W + 0.3) return;

  const at = (u: number, y: number, out_: number, g: THREE.BufferGeometry) =>
    place(g, fx + tx * u + nx * out_, y, fz + tz * u + nz * out_, rot);

  // une « personnalité » par immeuble : certains ont des balcons partout, d'autres aucun
  const balconyRate = rand() < 0.3 ? 0 : 0.35 + rand() * 0.5;
  const plantLover = rand() < 0.5;

  for (let r = 0; r < rows; r++) {
    const yb = r * th + WIN_BOTTOM * th; // bas de la fenêtre
    for (let c = 0; c < cols; c++) {
      const u = -width / 2 + (c + 0.5) * tw;
      if (r === 0) {
        if (shop && rand() < 0.75) awning(out, rand, u, th, tw, at);
        continue;
      }
      if (r < minRow) continue;
      if (rand() < balconyRate) {
        out.deco.add(MAT.vertexColor, at(u, yb, 0, slabTemplate().clone()));
        out.iron.add(MAT.iron, at(u, yb, 0, railTemplate().clone()));
        if (plantLover || rand() < 0.3) plants(out, rand, u, yb, at);
        if (rand() < 0.28) laundry(out, rand, u, yb, at);
      } else if (rand() < 0.16) {
        // climatiseur sous l'appui de fenêtre
        const side = rand() < 0.5 ? -1 : 1;
        out.deco.add(MAT.vertexColor, at(u + side * 0.55, yb - 0.45, 0.2, solid(new THREE.BoxGeometry(0.8, 0.5, 0.4), '#e4e3de')));
        out.deco.add(MAT.vertexColor, at(u + side * 0.55 + 0.12, yb - 0.45, 0.405, solid(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 12).rotateX(Math.PI / 2), '#6d7073')));
        out.iron.add(MAT.iron, at(u + side * 0.55, yb - 0.73, 0.2, solid(new THREE.BoxGeometry(0.85, 0.03, 0.42), '#ffffff')));
      } else if (rand() < 0.25) {
        // jardinière à la fenêtre
        out.deco.add(MAT.vertexColor, at(u, yb + 0.08, 0.14, solid(new THREE.BoxGeometry(1.1, 0.2, 0.25), '#b8643f')));
        for (let i = 0; i < 4; i++) out.deco.add(MAT.vertexColor, at(u - 0.4 + i * 0.27, yb + 0.28, 0.14, solid(new THREE.IcosahedronGeometry(0.15, 0), pick(rand, rand() < 0.4 ? FLOWER : LEAF))));
      }
    }
  }
}

function pick<T>(rand: () => number, arr: T[]): T { return arr[Math.floor(rand() * arr.length)]; }

type At = (u: number, y: number, out: number, g: THREE.BufferGeometry) => THREE.BufferGeometry;

function plants(out: FacadeBatches, rand: () => number, u: number, yb: number, at: At): void {
  const n = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const px = u + (i - (n - 1) / 2) * 0.55 + (rand() - 0.5) * 0.1;
    const s = 0.8 + rand() * 0.5;
    out.deco.add(MAT.vertexColor, at(px, yb + 0.14 * s, 0.45, solid(new THREE.CylinderGeometry(0.15 * s, 0.11 * s, 0.28 * s, 8), rand() < 0.7 ? '#b8643f' : '#2f6fa3')));
    const leaf = pick(rand, LEAF);
    out.deco.add(MAT.vertexColor, at(px, yb + 0.45 * s, 0.45, solid(new THREE.IcosahedronGeometry(0.24 * s, 0), leaf)));
    out.deco.add(MAT.vertexColor, at(px + 0.08, yb + 0.68 * s, 0.42, solid(new THREE.IcosahedronGeometry(0.15 * s, 0), leaf)));
    if (rand() < 0.5) out.deco.add(MAT.vertexColor, at(px - 0.05, yb + 0.62 * s, 0.6, solid(new THREE.IcosahedronGeometry(0.07, 0), pick(rand, FLOWER))));
  }
}

function laundry(out: FacadeBatches, rand: () => number, u: number, yb: number, at: At): void {
  // fil tendu devant le balcon, vêtements qui pendent
  const y = yb + 0.9;
  out.iron.add(MAT.iron, at(u, y, BAL_D + 0.05, solid(new THREE.BoxGeometry(BAL_W - 0.1, 0.012, 0.012), '#ffffff')));
  let x = u - BAL_W / 2 + 0.25;
  while (x < u + BAL_W / 2 - 0.35) {
    const w = 0.25 + rand() * 0.35, h = 0.35 + rand() * 0.45;
    out.deco.add(MAT.vertexColor, at(x + w / 2, y - h / 2, BAL_D + 0.05, solid(new THREE.BoxGeometry(w, h, 0.02), pick(rand, CLOTH))));
    x += w + 0.08 + rand() * 0.1;
  }
}

function awning(out: FacadeBatches, rand: () => number, u: number, th: number, tw: number, at: At): void {
  const [a, b] = pick(rand, AWNING_COLORS);
  const w = Math.min(tw - 0.4, 3.4);
  const depth = 1.3;
  const tilt = 0.38;
  const y = th * 0.86;
  const stripes = 7;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    const g = solid(new THREE.BoxGeometry(sw, 0.03, depth), i % 2 ? b : a);
    g.translate(0, 0, depth / 2).rotateX(tilt);
    out.deco.add(MAT.vertexColor, at(u - w / 2 + sw * (i + 0.5), y, 0, g));
  }
  // lambrequin (bord pendant)
  const lz = Math.cos(tilt) * depth, ly = y - Math.sin(tilt) * depth;
  out.deco.add(MAT.vertexColor, at(u, ly - 0.12, lz, solid(new THREE.BoxGeometry(w, 0.24, 0.02), a)));
  // bras de support
  for (const s of [-1, 1]) {
    const arm = solid(new THREE.BoxGeometry(0.03, 0.03, depth), '#ffffff');
    arm.translate(0, 0, depth / 2).rotateX(tilt);
    out.iron.add(MAT.iron, at(u + s * (w / 2 - 0.05), y - 0.04, 0, arm));
  }
}
