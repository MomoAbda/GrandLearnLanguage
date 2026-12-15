/**
 * Particules légères (une seule géométrie Points par système) :
 * poussière dorée / feuilles en extérieur, vapeur dans les intérieurs (four, café, marmites),
 * confettis pour les réussites. Le nombre dépend du préréglage de qualité.
 */
import * as THREE from 'three';

function dotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const TEX = { dot: null as THREE.CanvasTexture | null };
const dot = () => (TEX.dot ??= dotTexture());

/** Poussière / pollen flottant autour du joueur (boîte qui le suit). */
class Dust {
  points: THREE.Points;
  private vel: Float32Array;
  constructor(count: number) {
    const pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos.set([(Math.random() - 0.5) * 60, Math.random() * 12, (Math.random() - 0.5) * 60], i * 3);
      this.vel.set([(Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.3], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({
      map: dot(), color: '#ffe9b8', size: 0.12, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.points.frustumCulled = false;
  }
  update(dt: number, center: THREE.Vector3, night: number): void {
    const a = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const p = a.array as Float32Array;
    for (let i = 0; i < p.length; i += 3) {
      p[i] += this.vel[i] * dt + Math.sin(performance.now() * 0.0003 + i) * 0.004;
      p[i + 1] += this.vel[i + 1] * dt;
      p[i + 2] += this.vel[i + 2] * dt;
      // recentrage autour du joueur (enveloppe torique)
      const dx = p[i] - center.x, dz = p[i + 2] - center.z;
      if (dx > 30) p[i] -= 60; else if (dx < -30) p[i] += 60;
      if (dz > 30) p[i + 2] -= 60; else if (dz < -30) p[i + 2] += 60;
      if (p[i + 1] > 12) p[i + 1] = 0.2; else if (p[i + 1] < 0.1) p[i + 1] = 11.5;
    }
    a.needsUpdate = true;
    const m = this.points.material as THREE.PointsMaterial;
    // la nuit : lucioles discrètes, plus chaudes
    m.color.set(night > 0.5 ? '#ffd27a' : '#ffe9b8');
    m.opacity = 0.35 + night * 0.35;
  }
}

/** Émetteur de vapeur (pain chaud, café, chorba). */
class Steam {
  points: THREE.Points;
  private life: Float32Array;
  constructor(private origins: THREE.Vector3[], perOrigin = 24) {
    const n = Math.max(1, origins.length) * perOrigin;
    const pos = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    for (let i = 0; i < n; i++) this.life[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ map: dot(), color: '#ffffff', size: 0.35, transparent: true, opacity: 0.25, depthWrite: false }));
    this.points.frustumCulled = false;
  }
  update(dt: number): void {
    if (!this.origins.length) return;
    const a = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const p = a.array as Float32Array;
    const n = this.life.length;
    for (let i = 0; i < n; i++) {
      this.life[i] += dt * 0.5;
      const o = this.origins[i % this.origins.length];
      if (this.life[i] > 1) this.life[i] = 0;
      const l = this.life[i];
      const k = i * 3;
      p[k] = o.x + Math.sin(i * 12.9 + l * 4) * 0.15 * (1 + l);
      p[k + 1] = o.y + l * 1.4;
      p[k + 2] = o.z + Math.cos(i * 7.3 + l * 3) * 0.15 * (1 + l);
    }
    a.needsUpdate = true;
  }
}

/** Gerbe de confettis (couleurs zellige) – déclenchée sur réussite. */
class Confetti {
  points: THREE.Points;
  private vel: Float32Array;
  private t = 99;
  constructor(count = 260) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    const palette = ['#1f6f8b', '#c96f4a', '#2e8b57', '#f2c14e', '#e23b5a', '#ffffff'].map((h) => new THREE.Color(h));
    for (let i = 0; i < count; i++) {
      const c = palette[i % palette.length];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, opacity: 1, depthWrite: false }));
    this.points.frustumCulled = false;
    this.points.visible = false;
  }
  burst(at: THREE.Vector3): void {
    const a = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const p = a.array as Float32Array;
    for (let i = 0; i < p.length; i += 3) {
      p[i] = at.x; p[i + 1] = at.y + 1.8; p[i + 2] = at.z;
      const th = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 4;
      this.vel[i] = Math.cos(th) * sp * 0.6;
      this.vel[i + 1] = 4 + Math.random() * 4;
      this.vel[i + 2] = Math.sin(th) * sp * 0.6;
    }
    a.needsUpdate = true;
    this.t = 0;
    this.points.visible = true;
  }
  update(dt: number): void {
    if (this.t > 3) { this.points.visible = false; return; }
    this.t += dt;
    const a = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const p = a.array as Float32Array;
    for (let i = 0; i < p.length; i += 3) {
      this.vel[i + 1] -= 9 * dt;
      this.vel[i] *= 0.985; this.vel[i + 2] *= 0.985;
      p[i] += this.vel[i] * dt + Math.sin(this.t * 8 + i) * 0.01;
      p[i + 1] = Math.max(0.02, p[i + 1] + this.vel[i + 1] * dt * 0.5);
      p[i + 2] += this.vel[i + 2] * dt;
    }
    a.needsUpdate = true;
    (this.points.material as THREE.PointsMaterial).opacity = Math.min(1, 3 - this.t);
  }
}

export class Particles {
  private dust?: Dust;
  private steams: Steam[] = [];
  confetti = new Confetti();

  constructor(private scene: THREE.Scene) {
    scene.add(this.confetti.points);
  }

  setQuality(count: number): void {
    if (this.dust) { this.scene.remove(this.dust.points); this.dust.points.geometry.dispose(); }
    this.dust = new Dust(Math.round(count * 0.5));
    this.scene.add(this.dust.points);
  }

  /** Enregistre les points de vapeur d'une pièce (attachés à son groupe). */
  addSteam(parent: THREE.Object3D, localPoints: THREE.Vector3[]): void {
    if (!localPoints.length) return;
    const s = new Steam(localPoints);
    parent.add(s.points);
    this.steams.push(s);
  }

  update(dt: number, center: THREE.Vector3, night: number, indoors: boolean): void {
    if (this.dust) {
      this.dust.points.visible = !indoors;
      if (!indoors) this.dust.update(dt, center, night);
    }
    for (const s of this.steams) if (s.points.parent?.visible) s.update(dt);
    this.confetti.update(dt);
  }
}
