/**
 * GPS : itinéraire A* sur le graphe des trottoirs vers la cible de quête (ou un
 * point choisi sur la carte), affiché comme un ruban doré animé au sol + balise
 * lumineuse à destination. Recalculé quand le joueur s'écarte ou que la cible change.
 */
import * as THREE from 'three';
import { buildSidewalkGraph, findPath, type NavNode } from './CityLayout';

export class Gps {
  path: { x: number; z: number }[] | null = null;
  private nodes: NavNode[] = buildSidewalkGraph();
  private mesh: THREE.Mesh;
  private beacon: THREE.Mesh;
  private tex: THREE.CanvasTexture;
  private target: { x: number; z: number } | null = null;
  private lastFrom = new THREE.Vector3(1e9, 0, 0);
  private acc = 0;

  constructor(scene: THREE.Scene) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 16;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(242,193,78,0.95)';
    g.beginPath(); g.moveTo(8, 2); g.lineTo(40, 8); g.lineTo(8, 14); g.lineTo(18, 8); g.closePath(); g.fill();
    this.tex = new THREE.CanvasTexture(c);
    this.tex.wrapS = THREE.RepeatWrapping;
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }));
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.beacon.visible = false;
    scene.add(this.beacon);
  }

  setTarget(t: { x: number; z: number } | null): void {
    this.target = t;
    this.lastFrom.set(1e9, 0, 0);
    if (!t) { this.path = null; this.mesh.visible = false; this.beacon.visible = false; }
  }

  update(dt: number, from: THREE.Vector3, indoors: boolean): void {
    this.tex.offset.x -= dt * 1.5;
    if (!this.target || indoors) { this.mesh.visible = false; this.beacon.visible = false; return; }
    this.beacon.visible = true;
    this.beacon.position.set(this.target.x, 15, this.target.z);
    (this.beacon.material as THREE.MeshBasicMaterial).opacity = 0.2 + Math.sin(performance.now() / 300) * 0.08;
    this.acc += dt;
    if (this.acc < 0.5 && from.distanceTo(this.lastFrom) < 4) return;
    this.acc = 0;
    if (from.distanceTo(this.lastFrom) < 2.5 && this.path) return;
    this.lastFrom.copy(from);
    const direct = Math.hypot(this.target.x - from.x, this.target.z - from.z) < 18;
    this.path = direct ? [{ x: from.x, z: from.z }, this.target] : findPath(this.nodes, { x: from.x, z: from.z }, this.target);
    this.rebuild();
  }

  private rebuild(): void {
    const p = this.path;
    if (!p || p.length < 2) { this.mesh.visible = false; return; }
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    let dist = 0;
    const W = 0.35;
    // échantillonnage tous les ~1 m pour un ruban régulier
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = new THREE.Vector2(p[i].x, p[i].z), b = new THREE.Vector2(p[i + 1].x, p[i + 1].z);
      const n = Math.max(1, Math.ceil(a.distanceTo(b)));
      for (let k = 0; k < n; k++) pts.push(a.clone().lerp(b, k / n));
    }
    pts.push(new THREE.Vector2(p[p.length - 1].x, p[p.length - 1].z));
    // on n'affiche pas le premier mètre (sous les pieds)
    const start = Math.min(2, pts.length - 2);
    for (let i = start; i < pts.length; i++) {
      const prev = pts[Math.max(start, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
      const d = next.clone().sub(prev).normalize();
      const nrm = new THREE.Vector2(-d.y, d.x).multiplyScalar(W);
      if (i > start) dist += pts[i].distanceTo(pts[i - 1]);
      pos.push(pts[i].x + nrm.x, 0.07, pts[i].y + nrm.y, pts[i].x - nrm.x, 0.07, pts[i].y - nrm.y);
      uv.push(dist / 1.2, 0, dist / 1.2, 1);
      if (i > start) { const j = (i - start) * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.mesh.visible = true;
  }
}
