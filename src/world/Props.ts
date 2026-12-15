/**
 * Mobilier urbain et végétation en InstancedMesh (un draw call par type) :
 * palmiers, ficus, oliviers, lampadaires, bancs, poubelles, jardinières, voitures garées, feux.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT } from './Materials';
import { paint } from './GeoUtils';
import { windSway } from './Wind';
import { parkedCarGeometry, CAR_COLORS } from '../entities/VehicleFactory';
import { physics } from '../core/Physics';

type PropKind = 'palm' | 'tree' | 'olive' | 'lamp' | 'bench' | 'bin' | 'planter' | 'car' | 'trafficLight' | 'crate' | 'umbrella' | 'table' | 'chair';

interface PropPart { geo: THREE.BufferGeometry; mat: THREE.Material; shadow: boolean }

function g(geo: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const n = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal'].includes(k)) n.deleteAttribute(k);
  return paint(n, color);
}

function palmParts(): PropPart[] {
  const trunk = new THREE.CylinderGeometry(0.16, 0.28, 7, 7, 4);
  const pos = trunk.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setX(i, pos.getX(i) + Math.sin((y + 3.5) * 0.35) * 0.25); }
  trunk.translate(0, 3.5, 0);
  const leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.PlaneGeometry(0.9, 3.6, 1, 4);
    const lp = leaf.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < lp.count; k++) { const y = lp.getY(k) + 1.8; lp.setZ(k, -0.12 * y * y); lp.setX(k, lp.getX(k) * (1 - y / 4.2)); }
    leaf.rotateX(-Math.PI / 2 + 0.5);
    leaf.translate(0, 0, 1.6);
    leaf.rotateY((i / 9) * Math.PI * 2 + (i % 2) * 0.2);
    leaf.translate(0.25, 7.05, 0);
    leaves.push(g(leaf, i % 3 === 0 ? '#5f8f3c' : '#4a7a30'));
  }
  return [
    { geo: g(trunk, '#8b6a45'), mat: MAT.vertexColor, shadow: true },
    { geo: mergeGeometries(leaves)!, mat: windSway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 'palm'), shadow: true },
  ];
}

function treeParts(color = '#5d7f3a', h = 3.2): PropPart[] {
  const trunk = new THREE.CylinderGeometry(0.14, 0.22, h, 6).translate(0, h / 2, 0);
  const crown = mergeGeometries([
    g(new THREE.IcosahedronGeometry(1.7, 1).translate(0, h + 0.9, 0), color),
    g(new THREE.IcosahedronGeometry(1.2, 1).translate(0.9, h + 0.4, 0.3), color),
    g(new THREE.IcosahedronGeometry(1.1, 1).translate(-0.8, h + 0.6, -0.4), color),
  ])!;
  return [
    { geo: g(trunk, '#6e5038'), mat: MAT.vertexColor, shadow: true },
    { geo: crown, mat: windSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), 'tree', h > 3 ? 1 : 0.7), shadow: true },
  ];
}

function lampParts(): PropPart[] {
  const pole = new THREE.CylinderGeometry(0.07, 0.11, 5, 6).translate(0, 2.5, 0);
  const arm = new THREE.BoxGeometry(0.08, 0.08, 1.1).translate(0, 4.95, 0.5);
  const base = new THREE.CylinderGeometry(0.2, 0.25, 0.4, 8).translate(0, 0.2, 0);
  const head = new THREE.CylinderGeometry(0.12, 0.32, 0.3, 8).translate(0, 4.82, 1.0);
  return [
    { geo: mergeGeometries([g(pole, '#1f2326'), g(arm, '#1f2326'), g(base, '#1f2326')])!, mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 }), shadow: true },
    { geo: g(head, '#fff4d6'), mat: MAT.lampHead, shadow: false },
  ];
}

function benchParts(): PropPart[] {
  const parts = [
    g(new THREE.BoxGeometry(1.8, 0.08, 0.45).translate(0, 0.45, 0), '#8a5a35'),
    g(new THREE.BoxGeometry(1.8, 0.4, 0.06).translate(0, 0.75, -0.22), '#8a5a35'),
    g(new THREE.BoxGeometry(0.08, 0.45, 0.45).translate(-0.8, 0.22, 0), '#222'),
    g(new THREE.BoxGeometry(0.08, 0.45, 0.45).translate(0.8, 0.22, 0), '#222'),
  ];
  return [{ geo: mergeGeometries(parts)!, mat: MAT.vertexColor, shadow: true }];
}

function binParts(): PropPart[] {
  return [{ geo: g(new THREE.CylinderGeometry(0.28, 0.24, 0.9, 10).translate(0, 0.45, 0), '#2e6b4f'), mat: MAT.vertexColor, shadow: true }];
}

function planterParts(): PropPart[] {
  return [
    { geo: g(new THREE.CylinderGeometry(0.45, 0.35, 0.6, 10).translate(0, 0.3, 0), '#c0643e'), mat: MAT.vertexColor, shadow: true },
    { geo: g(new THREE.IcosahedronGeometry(0.55, 0).translate(0, 0.95, 0), '#4f7f36'), mat: windSway(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true }), 'bush'), shadow: true },
  ];
}

function trafficLightParts(): PropPart[] {
  const pole = g(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 6).translate(0, 1.6, 0), '#222');
  const box = g(new THREE.BoxGeometry(0.35, 0.9, 0.3).translate(0, 3.4, 0), '#1a1a1a');
  return [{ geo: mergeGeometries([pole, box])!, mat: MAT.vertexColor, shadow: true }];
}

function crateParts(): PropPart[] {
  const crate = g(new THREE.BoxGeometry(0.7, 0.35, 0.5).translate(0, 0.175, 0), '#b58a55');
  return [{ geo: crate, mat: MAT.vertexColor, shadow: true }];
}

function umbrellaParts(): PropPart[] {
  const pole = g(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6).translate(0, 1.2, 0), '#ddd');
  const top = g(new THREE.ConeGeometry(1.4, 0.6, 8, 1, true).translate(0, 2.5, 0), '#ffffff');
  return [{ geo: mergeGeometries([pole, top])!, mat: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), shadow: true }];
}

function tableParts(): PropPart[] {
  const top = g(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 14).translate(0, 0.75, 0), '#f4f4f0');
  const leg = g(new THREE.CylinderGeometry(0.04, 0.06, 0.75, 6).translate(0, 0.375, 0), '#555');
  return [{ geo: mergeGeometries([top, leg])!, mat: MAT.vertexColor, shadow: true }];
}

function chairParts(): PropPart[] {
  const seat = g(new THREE.BoxGeometry(0.42, 0.05, 0.42).translate(0, 0.45, 0), '#c43d3d');
  const back = g(new THREE.BoxGeometry(0.42, 0.45, 0.04).translate(0, 0.7, -0.2), '#c43d3d');
  const legs = [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([x, z]) => g(new THREE.BoxGeometry(0.04, 0.45, 0.04).translate(x, 0.225, z), '#888'));
  return [{ geo: mergeGeometries([seat, back, ...legs])!, mat: MAT.vertexColor, shadow: true }];
}

const FACTORIES: Record<PropKind, () => PropPart[]> = {
  palm: palmParts,
  tree: () => treeParts('#5d7f3a', 3.2),
  olive: () => treeParts('#8a9a5b', 2.2),
  lamp: lampParts,
  bench: benchParts,
  bin: binParts,
  planter: planterParts,
  car: () => [{ geo: parkedCarGeometry(), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.3 }), shadow: true }],
  trafficLight: trafficLightParts,
  crate: crateParts,
  umbrella: umbrellaParts,
  table: tableParts,
  chair: chairParts,
};

const COLLIDER: Partial<Record<PropKind, (m: THREE.Matrix4) => void>> = {
  palm: (m) => { const p = new THREE.Vector3().setFromMatrixPosition(m); physics.addCylinder(p.setY(1.5), 1.5, 0.3); },
  tree: (m) => { const p = new THREE.Vector3().setFromMatrixPosition(m); physics.addCylinder(p.setY(1.5), 1.5, 0.3); },
  olive: (m) => { const p = new THREE.Vector3().setFromMatrixPosition(m); physics.addCylinder(p.setY(1.2), 1.2, 0.3); },
  lamp: (m) => { const p = new THREE.Vector3().setFromMatrixPosition(m); physics.addCylinder(p.setY(1.5), 1.5, 0.15); },
  car: (m) => {
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(p, q, s);
    physics.addBox(p.setY(0.75), new THREE.Vector3(0.9, 0.75, 2.1), new THREE.Euler().setFromQuaternion(q).y);
  },
  bench: (m) => { const p = new THREE.Vector3().setFromMatrixPosition(m); physics.addBox(p.setY(0.4), new THREE.Vector3(0.9, 0.4, 0.3)); },
};

/** Collecte des instances puis création des InstancedMesh. */
export class PropSet {
  private items = new Map<PropKind, { m: THREE.Matrix4; color?: THREE.Color }[]>();
  /** Positions des têtes de lampadaire (pour les lumières de nuit). */
  lampHeads: THREE.Vector3[] = [];

  add(kind: PropKind, x: number, z: number, rotY = 0, scale = 1, color?: string, y = 0, collide = true): void {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(scale, scale, scale));
    if (!this.items.has(kind)) this.items.set(kind, []);
    const c = color ? new THREE.Color(color) : kind === 'car' ? new THREE.Color(CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]) : undefined;
    this.items.get(kind)!.push({ m, color: c });
    if (kind === 'lamp') this.lampHeads.push(new THREE.Vector3(0, 4.7, 1.0).applyMatrix4(m));
    if (collide) COLLIDER[kind]?.(m);
  }

  build(parent: THREE.Object3D): void {
    for (const [kind, list] of this.items) {
      const parts = FACTORIES[kind]();
      for (const part of parts) {
        const mesh = new THREE.InstancedMesh(part.geo, part.mat, list.length);
        list.forEach((it, i) => {
          mesh.setMatrixAt(i, it.m);
          if (it.color) mesh.setColorAt(i, it.color);
        });
        if (kind === 'umbrella' || kind === 'chair') list.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(['#ffffff', '#e23b3b', '#2f6fa3', '#efd27a'][i % 4])));
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.castShadow = part.shadow;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        mesh.name = `props-${kind}`;
        parent.add(mesh);
      }
    }
  }
}
