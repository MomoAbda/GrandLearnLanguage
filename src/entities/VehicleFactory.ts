/**
 * Véhicules low-poly « toy-like » : voitures, taxis jaunes collectifs, bus, camionnettes, scooters.
 * Profil latéral extrudé pour une silhouette lisible, roues séparées (animées).
 * Les conducteurs sont sans visage et portent des lunettes, comme tout le monde.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT } from '../world/Materials';
import { paint } from '../world/GeoUtils';

export type VehicleKind = 'car' | 'taxi' | 'bus' | 'van' | 'scooter';

export const VEHICLE_DIMS: Record<VehicleKind, { len: number; wid: number; hei: number; speed: number }> = {
  car: { len: 4.2, wid: 1.8, hei: 1.5, speed: 9 },
  taxi: { len: 4.3, wid: 1.8, hei: 1.6, speed: 9.5 },
  bus: { len: 10, wid: 2.5, hei: 3.1, speed: 7 },
  van: { len: 5, wid: 2, hei: 2.2, speed: 8 },
  scooter: { len: 1.8, wid: 0.7, hei: 1.3, speed: 10 },
};

export const CAR_COLORS = ['#d9d9d9', '#f4f4f4', '#1f1f22', '#8b1e1e', '#2a4f86', '#5f6f52', '#c2a15a', '#7a7f87', '#3a6f6a', '#b5523b'];

function profileShape(len: number, hei: number, kind: VehicleKind): THREE.Shape {
  const s = new THREE.Shape();
  const L = len / 2;
  const base = 0.35;
  if (kind === 'bus') {
    s.moveTo(-L, base); s.lineTo(L, base); s.lineTo(L, hei - 0.2); s.quadraticCurveTo(L, hei, L - 0.3, hei); s.lineTo(-L + 0.2, hei); s.lineTo(-L, hei - 0.2); s.closePath();
  } else if (kind === 'van') {
    s.moveTo(-L, base); s.lineTo(L, base); s.lineTo(L, 1.0); s.lineTo(L - 0.9, hei); s.lineTo(-L, hei); s.closePath();
  } else {
    s.moveTo(-L, base); s.lineTo(L, base); s.lineTo(L, 0.85); s.quadraticCurveTo(L - 0.2, 0.95, L - 0.9, 1.0);
    s.lineTo(L - 1.6, hei); s.lineTo(-L + 1.1, hei); s.lineTo(-L + 0.45, 1.0); s.lineTo(-L, 0.95); s.closePath();
  }
  return s;
}

const geoCache = new Map<string, THREE.BufferGeometry>();

function bodyGeometry(kind: VehicleKind): THREE.BufferGeometry {
  const key = `body-${kind}`;
  if (geoCache.has(key)) return geoCache.get(key)!;
  const d = VEHICLE_DIMS[kind];
  const g = new THREE.ExtrudeGeometry(profileShape(d.len, d.hei, kind), { depth: d.wid, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -d.wid / 2);
  g.rotateY(Math.PI / 2); // longueur selon z
  g.computeVertexNormals();
  geoCache.set(key, g);
  return g;
}

function windowGeometry(kind: VehicleKind): THREE.BufferGeometry {
  const key = `win-${kind}`;
  if (geoCache.has(key)) return geoCache.get(key)!;
  const d = VEHICLE_DIMS[kind];
  const parts: THREE.BufferGeometry[] = [];
  if (kind === 'bus') {
    for (let i = 0; i < 5; i++) {
      for (const side of [-1, 1]) {
        const p = new THREE.BoxGeometry(0.02, 0.9, 1.4); p.translate(side * (d.wid / 2 + 0.07), 2.15, -3.6 + i * 1.75); parts.push(p);
      }
    }
    const f = new THREE.BoxGeometry(d.wid - 0.3, 1.2, 0.02); f.translate(0, 2.0, d.len / 2 + 0.07); parts.push(f);
  } else if (kind !== 'scooter') {
    const top = kind === 'van' ? 1.6 : 1.22;
    for (const side of [-1, 1]) { const p = new THREE.BoxGeometry(0.02, 0.42, kind === 'van' ? 1.0 : 1.9); p.translate(side * (d.wid / 2 + 0.07), top, kind === 'van' ? 1.2 : -0.15); parts.push(p); }
    const ws = new THREE.BoxGeometry(d.wid - 0.35, 0.45, 0.02); ws.rotateX(-0.6); ws.translate(0, top, kind === 'van' ? d.len / 2 - 0.55 : 0.95); parts.push(ws);
  }
  const g = parts.length ? mergeGeometries(parts.map((p) => p.toNonIndexed())) : new THREE.BufferGeometry();
  geoCache.set(key, g);
  return g;
}

const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14).rotateZ(Math.PI / 2);
const tireMat = () => MAT.color('#1b1b1d', 0.9);

/** Petit conducteur sans visage (tête lisse + lunettes). */
function driver(color: string): THREE.Group {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), MAT.color('#c58c5c', 0.7));
  head.position.y = 0.32;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.25, 4, 8), MAT.color(color, 0.8));
  const glasses = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 6, 12), MAT.color('#111', 0.3, 0.6));
  glasses.position.set(-0.06, 0.34, 0.15);
  const glasses2 = glasses.clone(); glasses2.position.x = 0.06;
  g.add(head, body, glasses, glasses2);
  return g;
}

export interface VehicleMesh { root: THREE.Group; wheels: THREE.Mesh[]; brake: THREE.MeshStandardMaterial; headlight: THREE.MeshStandardMaterial }

export function createVehicle(kind: VehicleKind, color?: string): VehicleMesh {
  const d = VEHICLE_DIMS[kind];
  const root = new THREE.Group();
  root.name = `vehicle-${kind}`;
  const bodyColor = color ?? (kind === 'taxi' ? '#f2c230' : kind === 'bus' ? '#e6e1d4' : kind === 'van' ? '#f4f4f4' : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]);
  const wheels: THREE.Mesh[] = [];
  const brake = new THREE.MeshStandardMaterial({ color: '#7a1010', emissive: new THREE.Color('#ff2020'), emissiveIntensity: 0.2 });
  const headlight = new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: new THREE.Color('#fff2c0'), emissiveIntensity: 0.1 });

  if (kind === 'scooter') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 1.4), MAT.color(bodyColor, 0.5, 0.2));
    frame.position.y = 0.6;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.6), MAT.color('#1c1c1c'));
    seat.position.set(0, 0.92, -0.2);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7), MAT.metal); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.15, 0.55);
    root.add(frame, seat, bar);
    for (const z of [-0.6, 0.6]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12).rotateZ(Math.PI / 2), tireMat()); w.position.set(0, 0.28, z); root.add(w); wheels.push(w); }
    const rider = driver('#2a5f8a'); rider.position.set(0, 1.15, -0.15); root.add(rider);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.color('#e23b3b', 0.4)); helmet.position.set(0, 1.53, -0.15); root.add(helmet);
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
    return { root, wheels, brake, headlight };
  }

  const body = new THREE.Mesh(bodyGeometry(kind), MAT.color(bodyColor, 0.35, 0.3));
  body.castShadow = true;
  root.add(body);
  const win = new THREE.Mesh(windowGeometry(kind), MAT.glass);
  root.add(win);
  // phares et feux arrière
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.05), headlight);
    hl.position.set(sx * (d.wid / 2 - 0.3), kind === 'bus' ? 0.9 : 0.75, d.len / 2 + 0.06);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.05), brake);
    bl.position.set(sx * (d.wid / 2 - 0.3), kind === 'bus' ? 0.9 : 0.8, -d.len / 2 - 0.06);
    root.add(hl, bl);
  }
  if (kind === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.3), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color('#ffe48a'), emissiveIntensity: 0.6 }));
    sign.position.set(0, d.hei + 0.12, -0.2);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(d.wid + 0.14, 0.14, d.len * 0.7), MAT.color('#1e1e1e', 0.5));
    stripe.position.set(0, 0.7, 0);
    root.add(sign, stripe);
  }
  if (kind === 'bus') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(d.wid + 0.12, 0.3, d.len - 0.4), MAT.color('#1f6f8b', 0.5));
    stripe.position.y = 1.1;
    const dest = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 0.05), new THREE.MeshStandardMaterial({ color: '#111', emissive: new THREE.Color('#ffb020'), emissiveIntensity: 0.8 }));
    dest.position.set(0, d.hei - 0.25, d.len / 2 + 0.08);
    root.add(stripe, dest);
  }
  const axleZ = kind === 'bus' ? [d.len / 2 - 1.6, -d.len / 2 + 2] : [d.len / 2 - 0.85, -d.len / 2 + 0.85];
  const wheelScale = kind === 'bus' ? 1.35 : kind === 'van' ? 1.1 : 1;
  for (const z of axleZ) for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, tireMat());
    w.scale.setScalar(wheelScale);
    w.position.set(sx * (d.wid / 2 - 0.05), 0.36 * wheelScale, z);
    w.castShadow = true;
    root.add(w); wheels.push(w);
  }
  const drv = driver(kind === 'bus' ? '#4a6f9a' : '#5a5a5a');
  drv.position.set(kind === 'bus' ? -0.7 : -0.42, kind === 'bus' ? 1.75 : 0.95, kind === 'bus' ? d.len / 2 - 1.2 : 0.1);
  root.add(drv);
  return { root, wheels, brake, headlight };
}

/** Géométrie fusionnée d'une voiture garée (pour InstancedMesh, couleur par instance). */
export function parkedCarGeometry(): THREE.BufferGeometry {
  const key = 'parked';
  if (geoCache.has(key)) return geoCache.get(key)!;
  const body = bodyGeometry('car').clone().toNonIndexed();
  paint(body, '#ffffff');
  const parts: THREE.BufferGeometry[] = [body];
  for (const z of [1.25, -1.25]) for (const sx of [-1, 1]) {
    const w = wheelGeo.clone().toNonIndexed();
    w.translate(sx * 0.85, 0.36, z);
    paint(w, '#18181a');
    parts.push(w);
  }
  for (const sx of [-1, 1]) {
    const p = new THREE.BoxGeometry(0.02, 0.42, 1.9).toNonIndexed(); p.translate(sx * 0.97, 1.22, -0.15); paint(p, '#2b3a46'); parts.push(p);
  }
  const ws = new THREE.BoxGeometry(1.45, 0.45, 0.02).toNonIndexed(); ws.rotateX(-0.6); ws.translate(0, 1.22, 0.95); paint(ws, '#2b3a46'); parts.push(ws);
  for (const p of parts) for (const n of Object.keys(p.attributes)) if (!['position', 'normal', 'color'].includes(n)) p.deleteAttribute(n);
  const g = mergeGeometries(parts)!;
  geoCache.set(key, g);
  return g;
}
