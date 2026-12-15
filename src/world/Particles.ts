/**
 * Particules légères (une seule géométrie Points par système) :
 * poussière dorée / feuilles en extérieur, vapeur dans les intérieurs (four, café, marmites),
 * confettis pour les réussites, feuilles et papiers emportés par le vent,
 * nuages de poussière soulevés par les rafales, fumée des braseros.
 * Le nombre dépend du préréglage de qualité.
 */
import * as THREE from 'three';
import { wind } from './Wind';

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

/** Petite feuille / bout de papier (forme ovale à nervure). */
function leafTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  g.translate(16, 16); g.rotate(0.6);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const TEX = { dot: null as THREE.CanvasTexture | null, leaf: null as THREE.CanvasTexture | null };
const dot = () => (TEX.dot ??= dotTexture());
const leaf = () => (TEX.leaf ??= leafTexture());

/**
 * Feuilles mortes, pétales et papiers qui roulent au sol et s'envolent lors des rafales.
 * Chaque particule a une « légèreté » : les plus légères montent plus haut.
 */
class WindLeaves {
  points: THREE.Points;
  private vel: Float32Array;
  private light: Float32Array;
  constructor(count: number) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.light = new Float32Array(count);
    const palette = ['#b07a2a', '#8a5a22', '#c9a046', '#6f8a3a', '#d9c7a0', '#f2efe6', '#e27a9a'].map((h) => new THREE.Color(h));
    for (let i = 0; i < count; i++) {
      pos.set([(Math.random() - 0.5) * 70, Math.random() * 0.3, (Math.random() - 0.5) * 70], i * 3);
      const c = palette[i % palette.length];
      col.set([c.r, c.g, c.b], i * 3);
      this.light[i] = 0.3 + Math.random() * 0.7;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ map: leaf(), size: 0.22, vertexColors: true, transparent: true, alphaTest: 0.4, depthWrite: true }));
    this.points.frustumCulled = false;
  }
  update(dt: number, center: THREE.Vector3): void {
    const a = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const p = a.array as Float32Array;
    const wx = wind.dir.value.x, wz = wind.dir.value.y;
    const str = wind.strength.value, gust = wind.gust;
    const t = wind.time.value;
    const n = this.light.length;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      const l = this.light[i];
      const v = this.vel;
      // poussée du vent (forte en rafale), traînée, gravité douce
      const push = (0.4 + str * 2.2 + gust * 4) * l;
      v[k] += (wx * push - v[k]) * Math.min(1, dt * 1.5);
      v[k + 2] += (wz * push - v[k + 2]) * Math.min(1, dt * 1.5);
      if (p[k + 1] < 0.2 && gust > 0.3 && Math.random() < dt * 3 * l) v[k + 1] = 1.5 + gust * 3 * l; // envol
      v[k + 1] -= 2.2 * dt * (1.2 - l);
      // tourbillon
      const sw = Math.sin(t * 2.3 + i * 1.7) * (0.6 + gust * 1.5);
      p[k] += (v[k] + -wz * sw) * dt;
      p[k + 2] += (v[k + 2] + wx * sw) * dt;
      p[k + 1] += v[k + 1] * dt;
      if (p[k + 1] <= 0.18) {
        p[k + 1] = 0.18;
        v[k + 1] = 0;
        // au sol : les feuilles roulent par à-coups, sauf brise trop faible
        if (str + gust < 0.35) { v[k] *= 0.9; v[k + 2] *= 0.9; }
      }
      const dx = p[k] - center.x, dz = p[k + 2] - center.z;
      if (dx > 35) p[k] -= 70; else if (dx < -35) p[k] += 70;
      if (dz > 35) p[k + 2] -= 70; else if (dz < -35) p[k + 2] += 70;
    }
    a.needsUpdate = true;
  }
}

/** Nuages de poussière soulevés au ras du sol pendant les rafales. */
class DustGusts {
  points: THREE.Points;
  private life: Float32Array;
  private vel: Float32Array;
  private head = 0;
  constructor(private count = 90) {
    const pos = new Float32Array(count * 3).fill(-999);
    this.life = new Float32Array(count).fill(1);
    this.vel = new Float32Array(count * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ map: dot(), color: '#d8c39a', size: 2.2, transparent: true, opacity: 0.16, depthWrite: false }));
    this.points.frustumCulled = false;
  }
  update(dt: number, center: THREE.Vector3): void {
    const a = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const p = a.array as Float32Array;
    const wx = wind.dir.value.x, wz = wind.dir.value.y;
    // émission : surtout en amont du joueur, pour que la poussière le traverse
    const rate = wind.gust > 0.25 ? wind.gust * 30 : 0;
    let emit = rate * dt + (Math.random() < (rate * dt) % 1 ? 1 : 0);
    while (emit-- >= 1) {
      const i = this.head = (this.head + 1) % this.count;
      const k = i * 3;
      const up = 8 + Math.random() * 14, side = (Math.random() - 0.5) * 24;
      p[k] = center.x - wx * up - wz * side;
      p[k + 1] = 0.2 + Math.random() * 0.6;
      p[k + 2] = center.z - wz * up + wx * side;
      const sp = 4 + Math.random() * 3;
      this.vel.set([wx * sp, 0.25 + Math.random() * 0.4, wz * sp], k);
      this.life[i] = 0;
    }
    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      if (this.life[i] >= 1) { p[k + 1] = -999; continue; }
      this.life[i] += dt / 3.5;
      p[k] += this.vel[k] * dt;
      p[k + 1] += this.vel[k + 1] * dt;
      p[k + 2] += this.vel[k + 2] * dt;
    }
    a.needsUpdate = true;
    (this.points.material as THREE.PointsMaterial).opacity = 0.06 + wind.gust * 0.14;
  }
}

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
  constructor(private origins: THREE.Vector3[], perOrigin = 24, color = '#ffffff', size = 0.35, opacity = 0.25, private windy = false) {
    const n = Math.max(1, origins.length) * perOrigin;
    const pos = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    for (let i = 0; i < n; i++) this.life[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ map: dot(), color, size, transparent: true, opacity, depthWrite: false }));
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
      // dehors, la fumée se couche dans le sens du vent
      const drift = this.windy ? l * l * (0.6 + wind.strength.value * 2.5) : 0;
      p[k] = o.x + Math.sin(i * 12.9 + l * 4) * 0.15 * (1 + l) + wind.dir.value.x * drift;
      p[k + 1] = o.y + l * 1.4;
      p[k + 2] = o.z + Math.cos(i * 7.3 + l * 3) * 0.15 * (1 + l) + wind.dir.value.y * drift;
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
  private leaves?: WindLeaves;
  private gusts = new DustGusts();
  private steams: Steam[] = [];
  confetti = new Confetti();

  constructor(private scene: THREE.Scene) {
    scene.add(this.confetti.points, this.gusts.points);
  }

  setQuality(count: number): void {
    if (this.dust) { this.scene.remove(this.dust.points); this.dust.points.geometry.dispose(); }
    this.dust = new Dust(Math.round(count * 0.5));
    this.scene.add(this.dust.points);
    if (this.leaves) { this.scene.remove(this.leaves.points); this.leaves.points.geometry.dispose(); }
    this.leaves = new WindLeaves(Math.round(count * 0.35));
    this.scene.add(this.leaves.points);
  }

  /** Enregistre les points de vapeur d'une pièce (attachés à son groupe). */
  addSteam(parent: THREE.Object3D, localPoints: THREE.Vector3[]): void {
    if (!localPoints.length) return;
    const s = new Steam(localPoints);
    parent.add(s.points);
    this.steams.push(s);
  }

  /** Fumée de brasero / vapeur en plein air (dérive avec le vent). */
  addSmoke(parent: THREE.Object3D, localPoints: THREE.Vector3[], color = '#d9d4cc'): void {
    if (!localPoints.length) return;
    const s = new Steam(localPoints, 18, color, 0.6, 0.22, true);
    parent.add(s.points);
    this.steams.push(s);
  }

  update(dt: number, center: THREE.Vector3, night: number, indoors: boolean): void {
    if (this.dust) {
      this.dust.points.visible = !indoors;
      if (!indoors) this.dust.update(dt, center, night);
    }
    if (this.leaves) {
      this.leaves.points.visible = !indoors;
      if (!indoors) this.leaves.update(dt, center);
    }
    this.gusts.points.visible = !indoors;
    if (!indoors) this.gusts.update(dt, center);
    for (const s of this.steams) if (s.points.parent?.visible) s.update(dt);
    this.confetti.update(dt);
  }
}
