/**
 * Utilitaires de géométrie : boîtes de façade à UV « monde » (tuile 4 m × 3 m),
 * couleurs par sommet, fusion en lots (1 draw call par lot et par matériau).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TILE_W = 4;
export const TILE_H = 3;

/** Boîte de murs : UV mis à l'échelle pour répéter la tuile de façade. */
export function facadeBox(w: number, h: number, d: number, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  // ordre des faces : +x, -x, +y, -y, +z, -z (4 sommets chacune)
  const dims: [number, number][] = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [fw, fh] = dims[f];
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      if (fw === 0) { uv.setXY(i, 0.02, 0.98); continue; }
      const u0 = uv.getX(i), v0 = uv.getY(i);
      uv.setXY(i, u0 * Math.max(1, Math.round(fw / TILE_W)), v0 * Math.max(1, Math.round(fh / TILE_H)));
    }
  }
  paint(g, color);
  return g;
}

/** Applique une couleur uniforme (attribut color). */
export function paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/** Place une géométrie (translation + rotation Y + échelle optionnelle). */
export function place(g: THREE.BufferGeometry, x: number, y: number, z: number, rotY = 0, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(sx, sy, sz));
  g.applyMatrix4(m);
  return g;
}

/** Lot de géométries à fusionner par matériau. */
export class Batch {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(mat: THREE.Material, g: THREE.BufferGeometry): void {
    // normalise les attributs pour la fusion : non indexé, position/normal/uv/color
    let geo = g.index ? g.toNonIndexed() : g;
    if (!geo.getAttribute('color')) paint(geo, '#ffffff');
    if (!geo.getAttribute('uv')) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count * 2), 2));
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) geo.deleteAttribute(name);
    geo = geo.index ? geo.toNonIndexed() : geo;
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat)!.push(geo);
  }

  build(parent: THREE.Object3D, opts: { castShadow?: boolean; receiveShadow?: boolean; name?: string } = {}): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const [mat, geos] of this.parts) {
      if (!geos.length) continue;
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = opts.castShadow ?? true;
      mesh.receiveShadow = opts.receiveShadow ?? true;
      if (opts.name) mesh.name = opts.name;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      parent.add(mesh);
      meshes.push(mesh);
      geos.forEach((g) => g.dispose());
    }
    this.parts.clear();
    return meshes;
  }
}

/** Petit générateur pseudo-aléatoire déterministe (le quartier est identique à chaque partie). */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
