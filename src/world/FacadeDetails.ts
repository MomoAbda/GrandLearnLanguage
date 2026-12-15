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
import { clothWeights, windSway } from './Wind';

/** Tissus qui flottent au vent (linge, drapeaux). */
export const CLOTH_MAT = windSway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }), 'cloth');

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
export function decorateFacade(out: FacadeBatches, rand: () => number, fx: number, fz: number, nx: number, nz: number, width: number, height: number, shop: boolean, minRow = 1): ShopFront | null {
  const rot = Math.atan2(nx, nz);
  const tx = Math.cos(rot), tz = -Math.sin(rot); // axe local x en monde
  const cols = Math.max(1, Math.round(width / TILE_W));
  const rows = Math.max(1, Math.round(height / TILE_H));
  const tw = width / cols, th = height / rows;
  if (tw < BAL_W + 0.3) return null;

  const at = (u: number, y: number, out_: number, g: THREE.BufferGeometry) =>
    place(g, fx + tx * u + nx * out_, y, fz + tz * u + nz * out_, rot);
  const world = (u: number, out_: number) => new THREE.Vector3(fx + tx * u + nx * out_, 0, fz + tz * u + nz * out_);

  // rez-de-chaussée : vraie boutique (devanture, enseigne, étal) ou simples stores
  let front: ShopFront | null = null;
  if (shop && width >= 6 && rand() < 0.7) front = storefront(out, rand, width, th, at, world, rot);

  // une « personnalité » par immeuble : certains ont des balcons partout, d'autres aucun
  const balconyRate = rand() < 0.3 ? 0 : 0.35 + rand() * 0.5;
  const plantLover = rand() < 0.5;

  for (let r = 0; r < rows; r++) {
    const yb = r * th + WIN_BOTTOM * th; // bas de la fenêtre
    for (let c = 0; c < cols; c++) {
      const u = -width / 2 + (c + 0.5) * tw;
      if (r === 0) {
        if (shop && !front && rand() < 0.75) awning(out, rand, u, th, tw, at);
        continue;
      }
      if (r < minRow) continue;
      if (rand() < balconyRate) {
        out.deco.add(MAT.vertexColor, at(u, yb, 0, slabTemplate().clone()));
        out.iron.add(MAT.iron, at(u, yb, 0, railTemplate().clone()));
        if (plantLover || rand() < 0.3) plants(out, rand, u, yb, at);
        if (rand() < 0.28) laundry(out, rand, u, yb, at);
        else if (rand() < 0.12) flag(out, u + (rand() < 0.5 ? -1 : 1) * (BAL_W / 2 - 0.1), yb, at);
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
  return front;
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
    const cloth = clothWeights(solid(new THREE.BoxGeometry(w, h, 0.02, 2, 3), pick(rand, CLOTH)).translate(0, -h / 2, 0), 0, h);
    out.deco.add(CLOTH_MAT, at(x + w / 2, y, BAL_D + 0.05, cloth));
    x += w + 0.08 + rand() * 0.1;
  }
}

function awning(out: FacadeBatches, rand: () => number, u: number, th: number, tw: number, at: At, yAt?: number, colors?: [string, string]): void {
  const [a, b] = colors ?? pick(rand, AWNING_COLORS);
  const w = Math.min(tw - 0.4, colors ? 6 : 3.4);
  const depth = 1.3;
  const tilt = 0.38;
  const y = yAt ?? th * 0.86;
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

/** Drapeau vert et blanc au croissant rouge, accroché au garde-corps (supporters, fêtes). */
function flag(out: FacadeBatches, u: number, yb: number, at: At): void {
  out.iron.add(MAT.iron, at(u, yb + 1.1, BAL_D, solid(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 5).rotateZ(0.5), '#ffffff')));
  const top = yb + 1.75;
  const parts = [
    solid(new THREE.BoxGeometry(0.45, 0.6, 0.01, 2, 3).translate(-0.225, -0.3, 0), '#1e7a3c'),
    solid(new THREE.BoxGeometry(0.45, 0.6, 0.01, 2, 3).translate(0.225, -0.3, 0), '#f4f4f0'),
    solid(new THREE.TorusGeometry(0.11, 0.025, 4, 12, Math.PI * 1.3).rotateZ(0.9).translate(0.02, -0.3, 0.01), '#d21f2b'),
  ];
  for (const g of parts) {
    // le drapeau pend sous la hampe : poids selon la distance au mât (à gauche)
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) uv[i * 2 + 1] = THREE.MathUtils.clamp((pos.getX(i) + 0.45) / 0.9, 0, 1);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.deco.add(CLOTH_MAT, at(u + 0.5, top, BAL_D + 0.02, g));
  }
}

// ------------------------------------------------------------------ boutiques

export const SHOP_TYPES = ['fruits', 'epices', 'tapis', 'poterie', 'vetements', 'taxiphone', 'coiffeur', 'patisserie', 'librairie', 'quincaillerie'] as const;
export type ShopType = (typeof SHOP_TYPES)[number];

/** Couleur d'enseigne / de store par type de boutique. */
export const SHOP_COLORS: Record<ShopType, [string, string]> = {
  fruits: ['#3f7a4a', '#f1e7d4'], epices: ['#c98a2b', '#f4ecd8'], tapis: ['#7a2f3b', '#efe3d6'], poterie: ['#b8643f', '#f1e7d4'],
  vetements: ['#2f4f8b', '#f1e7d4'], taxiphone: ['#16807a', '#f4efe6'], coiffeur: ['#24324f', '#f4efe6'], patisserie: ['#c25a85', '#fbeef3'],
  librairie: ['#5a3a22', '#efe3c8'], quincaillerie: ['#55606a', '#efd27a'],
};

/** Description d'une boutique générée (enseigne à créer, place du commerçant). */
export interface ShopFront {
  type: ShopType;
  /** Centre de l'enseigne (monde), orientation, largeur. */
  sign: THREE.Vector3;
  rot: number;
  signW: number;
  /** Où se tient le commerçant (devant la porte). */
  keeper: THREE.Vector3;
}

type World = (u: number, out: number) => THREE.Vector3;

function storefront(out: FacadeBatches, rand: () => number, width: number, th: number, at: At, world: World, rot: number): ShopFront {
  const type = SHOP_TYPES[Math.floor(rand() * SHOP_TYPES.length)];
  const [col, light] = SHOP_COLORS[type];
  const add = (g: THREE.BufferGeometry, u: number, y: number, o: number, mat: THREE.Material = MAT.vertexColor) => out.deco.add(mat, at(u, y, o, g));
  const W = width - 0.6;
  // habillage du rez-de-chaussée (encadrement peint) et seuil
  add(solid(new THREE.BoxGeometry(W, th - 0.15, 0.08), new THREE.Color(col).lerp(new THREE.Color('#1c1c1e'), 0.55).getStyle()), 0, (th - 0.15) / 2, 0.04);
  add(solid(new THREE.BoxGeometry(W + 0.2, 0.12, 0.5), '#bdb3a2'), 0, 0.06, 0.25);
  // vitrine (vitre qui s'allume la nuit) et porte
  const vitW = W * 0.58, vitU = -W / 2 + 0.35 + vitW / 2;
  add(solid(new THREE.BoxGeometry(vitW, 1.9, 0.04), '#ffffff'), vitU, 1.25, 0.1, MAT.glass);
  add(solid(new THREE.BoxGeometry(vitW + 0.12, 0.08, 0.14), '#d8d2c4'), vitU, 0.28, 0.12);
  const doorU = W / 2 - 0.85;
  add(solid(new THREE.BoxGeometry(1.15, 2.25, 0.06), '#4a3222'), doorU, 1.13, 0.1);
  add(solid(new THREE.BoxGeometry(0.06, 0.06, 0.1), '#d4a017'), doorU - 0.4, 1.1, 0.16);
  // caisson du rideau de fer
  add(solid(new THREE.BoxGeometry(W - 0.2, 0.28, 0.28), '#8f969c'), 0, 2.38, 0.16, MAT.metal);
  // store au-dessus de la vitrine
  awning(out, rand, vitU, th, vitW + 0.6, at, 2.3, [col, light]);
  // étal devant la boutique
  display(out, rand, type, vitU, vitW, doorU, at);
  const signW = Math.min(W - 0.4, 5.5);
  const sign = world(0, 0.16);
  sign.y = th - 0.42;
  const keeper = world(doorU, 0.9);
  return { type, sign, rot, signW, keeper };
}

function display(out: FacadeBatches, rand: () => number, type: ShopType, vitU: number, vitW: number, doorU: number, at: At): void {
  const add = (g: THREE.BufferGeometry, u: number, y: number, o: number, mat: THREE.Material = MAT.vertexColor) => out.deco.add(mat, at(u, y, o, g));
  const n = Math.max(2, Math.floor(vitW / 1.1));
  const step = vitW / n;
  switch (type) {
    case 'fruits': {
      const fruit = ['#f08a1c', '#d9351f', '#8bbf3a', '#f5d142', '#7a1f3d'];
      for (let i = 0; i < n; i++) {
        const u = vitU - vitW / 2 + step * (i + 0.5);
        const crate = solid(new THREE.BoxGeometry(0.85, 0.3, 0.55).rotateX(-0.25), '#b58a55');
        add(crate, u, 0.55, 0.55);
        const leg = solid(new THREE.BoxGeometry(0.8, 0.4, 0.5), '#8a6a42');
        add(leg, u, 0.2, 0.55);
        const c = fruit[Math.floor(rand() * fruit.length)];
        for (let k = 0; k < 6; k++) add(solid(new THREE.IcosahedronGeometry(0.09, 1), c), u - 0.28 + (k % 3) * 0.28, 0.78 - Math.floor(k / 3) * 0.06, 0.45 + Math.floor(k / 3) * 0.2);
      }
      break;
    }
    case 'epices': {
      const spice = ['#c0391b', '#e8b21c', '#8a5a2a', '#6b7d3a', '#d96a1c', '#a33a5a'];
      for (let i = 0; i < n + 1; i++) {
        const u = vitU - vitW / 2 + (vitW / (n + 1)) * (i + 0.5);
        add(solid(new THREE.CylinderGeometry(0.26, 0.22, 0.4, 10), '#c9a46a'), u, 0.2, 0.5);
        add(solid(new THREE.ConeGeometry(0.24, 0.34, 10), spice[i % spice.length]), u, 0.55, 0.5);
      }
      break;
    }
    case 'tapis': {
      const pal = ['#8b1e2d', '#1f3f6f', '#d9a55b', '#2e6b4f', '#f1e7d4'];
      for (let i = 0; i < 2; i++) {
        const u = vitU - vitW / 4 + i * (vitW / 2);
        for (let k = 0; k < 5; k++) add(solid(new THREE.BoxGeometry(1.1, 0.38, 0.02), pal[(k + i * 2) % pal.length]), u, 2.05 - k * 0.38, 0.16);
      }
      for (let i = 0; i < 3; i++) add(solid(new THREE.CylinderGeometry(0.13, 0.13, 1.4, 8).rotateZ(Math.PI / 2), pal[(i * 2) % pal.length]), vitU + (i - 1) * 0.15, 0.13 + (i === 1 ? 0.22 : 0), 0.6);
      break;
    }
    case 'poterie': {
      for (let i = 0; i < n + 1; i++) {
        const u = vitU - vitW / 2 + (vitW / (n + 1)) * (i + 0.5);
        if (i % 2) {
          add(solid(new THREE.CylinderGeometry(0.32, 0.3, 0.06, 14), '#b8643f'), u, 0.03, 0.55);
          add(solid(new THREE.ConeGeometry(0.28, 0.42, 14), i % 4 === 1 ? '#2f6fa3' : '#c0643e'), u, 0.27, 0.55);
        } else {
          add(solid(new THREE.SphereGeometry(0.25, 10, 8).scale(1, 1.3, 1), '#c47a4a'), u, 0.32, 0.5);
          add(solid(new THREE.CylinderGeometry(0.1, 0.14, 0.14, 10), '#c47a4a'), u, 0.68, 0.5);
        }
      }
      break;
    }
    case 'vetements': {
      // portant : des vêtements qui bougent au vent
      add(solid(new THREE.BoxGeometry(vitW * 0.8, 0.04, 0.04), '#ffffff'), vitU, 1.75, 0.7, MAT.iron);
      for (const s of [-1, 1]) add(solid(new THREE.BoxGeometry(0.04, 1.75, 0.04), '#ffffff'), vitU + s * vitW * 0.4, 0.875, 0.7, MAT.iron);
      const cols = ['#c94f3d', '#2f6fa3', '#efd27a', '#3a3f58', '#e9e4da', '#6aa36f', '#c25a85'];
      const k = Math.floor(vitW * 0.8 / 0.42);
      for (let i = 0; i < k; i++) {
        const h = 0.7 + rand() * 0.35;
        const g = clothWeights(solid(new THREE.BoxGeometry(0.36, h, 0.03, 1, 3), cols[Math.floor(rand() * cols.length)]).translate(0, -h / 2, 0), 0, h);
        add(g, vitU - vitW * 0.4 + 0.25 + i * 0.42, 1.72, 0.7, CLOTH_MAT);
      }
      break;
    }
    case 'coiffeur': {
      // enseigne tournante tricolore
      for (let i = 0; i < 6; i++) add(solid(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 10), ['#d21f2b', '#f4f4f0', '#1f4f8b'][i % 3]), doorU + 0.85, 1.4 + i * 0.14, 0.22);
      add(solid(new THREE.SphereGeometry(0.1, 8, 6), '#f4f4f0'), doorU + 0.85, 2.25, 0.22);
      break;
    }
    case 'librairie': {
      add(solid(new THREE.BoxGeometry(1.4, 0.9, 0.35).rotateX(-0.35), '#5a3a22'), vitU, 0.65, 0.55);
      const paper = ['#f4f1e6', '#e8e2c8', '#f2d6c0', '#dfe8f2'];
      for (let i = 0; i < 6; i++) add(solid(new THREE.BoxGeometry(0.38, 0.28, 0.01).rotateX(-0.35), paper[i % 4]), vitU - 0.45 + (i % 3) * 0.45, 0.85 - Math.floor(i / 3) * 0.33, 0.77 - Math.floor(i / 3) * 0.11);
      break;
    }
    case 'quincaillerie': {
      const pl = ['#d9351f', '#2f6fa3', '#3f9a5a', '#efd27a'];
      for (let i = 0; i < n + 1; i++) {
        const u = vitU - vitW / 2 + (vitW / (n + 1)) * (i + 0.5);
        if (i % 3 === 2) {
          add(solid(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 5), '#b58a55'), u, 0.85, 0.35);
          add(solid(new THREE.BoxGeometry(0.3, 0.22, 0.08), '#d8c28a'), u, 0.11, 0.35);
        } else {
          add(solid(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 10), pl[i % pl.length]), u, 0.16, 0.55);
          add(solid(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 10), pl[(i + 1) % pl.length]), u, 0.42, 0.55);
        }
      }
      break;
    }
    case 'patisserie':
    case 'taxiphone':
      // la vitrine suffit ; une chaise en plastique pour le patron
      add(solid(new THREE.BoxGeometry(0.42, 0.05, 0.42), '#e9e4da'), doorU - 1.2, 0.45, 0.6);
      add(solid(new THREE.BoxGeometry(0.42, 0.45, 0.04), '#e9e4da'), doorU - 1.2, 0.7, 0.4);
      break;
  }
}
