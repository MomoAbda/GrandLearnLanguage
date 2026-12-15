/**
 * Oiseaux : mouettes qui planent au-dessus du front de mer, pigeons qui picorent
 * sur les places et s'envolent en nuée quand le joueur approche (ou sans raison,
 * comme les vrais pigeons), font quelques tours puis se reposent.
 * Trois InstancedMesh (corps, aile gauche, aile droite) pour tous les oiseaux.
 */
import * as THREE from 'three';
import { wind } from './Wind';

interface Bird {
  kind: 'gull' | 'pigeon';
  pos: THREE.Vector3;
  yaw: number;
  bank: number;
  flap: number;
  flapSpeed: number;
  /** mouette : cercle de vol */
  cx: number; cz: number; r: number; h: number; w: number; ang: number;
  /** pigeon : place au sol, retard d'envol */
  home?: THREE.Vector3;
  delay: number;
  peck: number;
  flock?: Flock;
}

interface Flock {
  center: THREE.Vector3;
  radius: number;
  state: 'ground' | 'flying';
  t: number;
  ang: number;
  birds: Bird[];
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _s = new THREE.Vector3();
const _w = new THREE.Matrix4();
const _sc = new THREE.Matrix4();
const _t = new THREE.Matrix4();
const _up = new THREE.Matrix4().makeTranslation(0, 0.03, 0);

export class Birds {
  private birds: Bird[] = [];
  private flocks: Flock[] = [];
  private body: THREE.InstancedMesh;
  private wingL: THREE.InstancedMesh;
  private wingR: THREE.InstancedMesh;

  constructor(scene: THREE.Scene, seafrontZ: number, pigeonSpots: THREE.Vector3[]) {
    // mouettes
    for (let i = 0; i < 12; i++) {
      this.birds.push({
        kind: 'gull', pos: new THREE.Vector3(), yaw: 0, bank: 0, flap: Math.random() * 6, flapSpeed: 7,
        cx: -120 + Math.random() * 240, cz: seafrontZ + 10 + Math.random() * 40, r: 12 + Math.random() * 22, h: 12 + Math.random() * 16,
        w: (0.15 + Math.random() * 0.12) * (Math.random() < 0.5 ? -1 : 1), ang: Math.random() * Math.PI * 2, delay: 0, peck: 0,
      });
    }
    // pigeons
    for (const c of pigeonSpots) {
      const fl: Flock = { center: c.clone(), radius: 3, state: 'ground', t: 0, ang: Math.random() * 6, birds: [] };
      const n = 7 + Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) {
        const home = c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 5));
        const b: Bird = {
          kind: 'pigeon', pos: home.clone(), yaw: Math.random() * 6, bank: 0, flap: Math.random() * 6, flapSpeed: 16,
          cx: 0, cz: 0, r: 0, h: 0, w: 0, ang: (i / n) * Math.PI * 2, home, delay: Math.random() * 0.6, peck: Math.random() * 3, flock: fl,
        };
        fl.birds.push(b);
        this.birds.push(b);
      }
      this.flocks.push(fl);
    }

    const n = this.birds.length;
    const bodyGeo = new THREE.ConeGeometry(0.09, 0.42, 6).rotateX(Math.PI / 2);
    const head = new THREE.SphereGeometry(0.07, 6, 5).translate(0, 0.05, 0.2);
    const bodyMerged = mergeSimple([bodyGeo, head]);
    const wing = (side: number) => {
      const g = new THREE.BufferGeometry();
      // triangle articulé à l'épaule (origine), envergure 0.45
      const v = new Float32Array([0, 0, 0.1, side * 0.45, 0, -0.05, 0, 0, -0.12, side * 0.45, 0, -0.05, side * 0.2, 0, 0.06, 0, 0, 0.1]);
      g.setAttribute('position', new THREE.BufferAttribute(v, 3));
      g.computeVertexNormals();
      return g;
    };
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide });
    this.body = new THREE.InstancedMesh(bodyMerged, mat, n);
    this.wingL = new THREE.InstancedMesh(wing(-1), mat, n);
    this.wingR = new THREE.InstancedMesh(wing(1), mat, n);
    const gull = new THREE.Color('#f4f4f2'), pigeon = new THREE.Color('#8a8f9a');
    this.birds.forEach((b, i) => {
      const c = b.kind === 'gull' ? gull : pigeon.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.15);
      for (const m of [this.body, this.wingL, this.wingR]) m.setColorAt(i, c);
    });
    for (const m of [this.body, this.wingL, this.wingR]) {
      m.frustumCulled = false;
      m.castShadow = true;
      m.name = 'birds';
      scene.add(m);
    }
  }

  setVisible(v: boolean): void { for (const m of [this.body, this.wingL, this.wingR]) m.visible = v; }

  update(dt: number, player: THREE.Vector3, night: number): void {
    // --- pigeons : décision d'envol / d'atterrissage par nuée
    for (const f of this.flocks) {
      f.t += dt;
      const near = f.center.distanceToSquared(player) < 5.5 * 5.5;
      if (f.state === 'ground' && (near || (f.t > 25 && Math.random() < dt * 0.02))) {
        f.state = 'flying'; f.t = 0;
        for (const b of f.birds) b.delay = Math.random() * 0.5;
      } else if (f.state === 'flying' && f.t > 9 + Math.random() * 6 && !near) {
        f.state = 'ground'; f.t = 0;
      }
      f.ang += dt * 0.7;
    }

    const t = wind.time.value;
    this.birds.forEach((b, i) => {
      let folded = 0;
      let pitch = 0;
      if (b.kind === 'gull') {
        // vol circulaire lent, se laisse porter par le vent, quelques battements
        b.ang += b.w * dt;
        const x = b.cx + Math.cos(b.ang) * b.r + wind.dir.value.x * Math.sin(t * 0.1 + i) * 4;
        const z = b.cz + Math.sin(b.ang) * b.r + wind.dir.value.y * Math.sin(t * 0.1 + i) * 4;
        const y = b.h + Math.sin(t * 0.4 + i) * 1.5;
        const prev = b.pos.clone();
        b.pos.set(x, y, z);
        const d = b.pos.clone().sub(prev);
        if (d.lengthSq() > 1e-6) b.yaw = Math.atan2(d.x, d.z);
        b.bank = -Math.sign(b.w) * 0.35;
        // planer la plupart du temps
        const flapping = Math.sin(t * 0.3 + i * 2.1) > 0.55;
        b.flap += dt * (flapping ? b.flapSpeed : 0.4);
      } else {
        const f = b.flock!;
        if (f.state === 'flying' || b.pos.y > b.home!.y + 0.05) {
          if (f.state === 'flying') {
            b.delay -= dt;
            if (b.delay > 0) { this.write(i, b, 1, 0); return; }
            // nuée qui tourne au-dessus de la place
            const a = f.ang + b.ang;
            const target = new THREE.Vector3(f.center.x + Math.cos(a) * (6 + (i % 3)), f.center.y + 7 + (i % 4) * 0.8, f.center.z + Math.sin(a) * (6 + (i % 3)));
            const d = target.sub(b.pos);
            const step = Math.min(d.length(), dt * 9);
            if (d.lengthSq() > 1e-4) { b.yaw = Math.atan2(d.x, d.z); d.normalize().multiplyScalar(step); b.pos.add(d); }
            b.bank = 0.4;
            pitch = -0.2;
          } else {
            // retour à sa place au sol
            const d = b.home!.clone().sub(b.pos);
            const len = d.length();
            const step = Math.min(len, dt * 6);
            if (len > 1e-3) { b.yaw = Math.atan2(d.x, d.z); b.pos.addScaledVector(d, step / len); }
            b.bank = 0;
            pitch = 0.2;
          }
          b.flap += dt * b.flapSpeed;
        } else {
          // au sol : petits pas et picorage
          folded = 1;
          b.peck += dt;
          const cycle = b.peck % 3;
          if (cycle < 0.6) pitch = Math.sin(cycle * Math.PI / 0.6 * 3) * 0.6;
          else if (cycle > 2 && cycle < 2.5) {
            b.yaw += dt * 2;
            b.pos.x += Math.sin(b.yaw) * dt * 0.25;
            b.pos.z += Math.cos(b.yaw) * dt * 0.25;
          }
          // rester près de sa place
          if (b.pos.distanceToSquared(b.home!) > 4) { b.home!.copy(b.pos); }
          b.pos.y = b.home!.y;
        }
      }
      this.write(i, b, folded, pitch);
    });
    for (const m of [this.body, this.wingL, this.wingR]) m.instanceMatrix.needsUpdate = true;
    // la nuit, les mouettes vont dormir sur l'eau (on les cache) et les pigeons restent au sol
    if (night > 0.7) this.setVisible(false); else this.setVisible(true);
  }

  private write(i: number, b: Bird, folded: number, pitch: number): void {
    _e.set(pitch, b.yaw, b.bank);
    _q.setFromEuler(_e);
    const sc = b.kind === 'gull' ? 1.6 : 0.75;
    _s.set(sc, sc, sc);
    _m.compose(b.pos, _q, _s);
    this.body.setMatrixAt(i, _m);
    // battement d'ailes : rotation autour de l'axe avant-arrière ; ailes repliées = rabattues sur le dos
    const flap = folded ? 0 : Math.sin(b.flap) * (b.kind === 'gull' ? 0.55 : 0.9);
    const wingScale = folded ? 0.35 : 1;
    for (const [mesh, side] of [[this.wingL, -1], [this.wingR, 1]] as const) {
      _w.makeRotationZ(side * flap + (folded ? -side * 0.2 : 0)).multiply(_sc.makeScale(wingScale, 1, 1));
      mesh.setMatrixAt(i, _t.copy(_m).multiply(_up).multiply(_w));
    }
  }
}

/** Fusion minimale (position + normal) sans dépendre de BufferGeometryUtils. */
function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const count = parts.reduce((a, g) => a + g.getAttribute('position').count, 0);
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.getAttribute('position').array as Float32Array, o * 3);
    nor.set(g.getAttribute('normal').array as Float32Array, o * 3);
    o += g.getAttribute('position').count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
