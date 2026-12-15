/**
 * Animaux du quartier — eux aussi SANS VISAGE, avec des lunettes :
 * chats (dont Mimi, la chatte de Khalti Fatiha), chiens errants placides,
 * pigeons (s'envolent quand on approche), un âne de marchand près du marché.
 * Animation procédurale légère (pattes, queue, respiration).
 */
import * as THREE from 'three';
import { MAT } from '../world/Materials';
import { buildGlasses } from './CharacterBuilder';
import { GLASSES_STYLES } from '../data/schemas';
import { rng } from '../world/GeoUtils';
import { PLACEMENT_BY_ID } from '../world/CityLayout';

type Kind = 'cat' | 'dog' | 'pigeon' | 'donkey';

interface Legs { fl: THREE.Object3D; fr: THREE.Object3D; bl: THREE.Object3D; br: THREE.Object3D }

class Animal {
  root = new THREE.Group();
  legs: Legs | null = null;
  tail: THREE.Object3D | null = null;
  head = new THREE.Group();
  vel = new THREE.Vector3();
  home: THREE.Vector3;
  target: THREE.Vector3;
  t = Math.random() * 10;
  wait = Math.random() * 4;
  /** pigeons : en vol */
  flying = 0;
  id: string;

  constructor(public kind: Kind, pos: THREE.Vector3, colors: { body: string; accent: string }, glasses: { style: (typeof GLASSES_STYLES)[number]; frame: string; lens: string }, id = '') {
    this.id = id;
    this.home = pos.clone();
    this.target = pos.clone();
    this.root.position.copy(pos);
    const body = MAT.color(colors.body, 0.9);
    const accent = MAT.color(colors.accent, 0.9);
    const dims = {
      cat: { L: 0.42, H: 0.2, R: 0.11, leg: 0.2, head: 0.1, neckY: 0.36, neckZ: 0.24 },
      dog: { L: 0.62, H: 0.3, R: 0.16, leg: 0.34, head: 0.14, neckY: 0.58, neckZ: 0.36 },
      donkey: { L: 1.2, H: 0.5, R: 0.3, leg: 0.75, head: 0.22, neckY: 1.45, neckZ: 0.75 },
      pigeon: { L: 0.18, H: 0.12, R: 0.07, leg: 0.06, head: 0.045, neckY: 0.2, neckZ: 0.08 },
    }[kind];
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(dims.R, dims.L, 6, 12).rotateX(Math.PI / 2), body);
    torso.position.y = dims.leg + dims.R * 0.8;
    torso.castShadow = kind !== 'pigeon';
    this.root.add(torso);

    if (kind !== 'pigeon') {
      const mkLeg = (x: number, z: number) => {
        const o = new THREE.Object3D();
        o.position.set(x, dims.leg + dims.R * 0.5, z);
        const m = new THREE.Mesh(new THREE.CapsuleGeometry(dims.R * 0.28, dims.leg - dims.R * 0.5, 3, 6).translate(0, -dims.leg / 2, 0), kind === 'donkey' ? body : accent);
        o.add(m);
        this.root.add(o);
        return o;
      };
      const w = dims.R * 0.6, l = dims.L * 0.45;
      this.legs = { fl: mkLeg(w, l), fr: mkLeg(-w, l), bl: mkLeg(w, -l), br: mkLeg(-w, -l) };
      const tail = new THREE.Object3D();
      tail.position.set(0, dims.leg + dims.R * 1.1, -dims.L / 2 - dims.R * 0.6);
      const tm = new THREE.Mesh(new THREE.CapsuleGeometry(dims.R * 0.18, dims.L * (kind === 'cat' ? 0.9 : 0.45), 3, 6).translate(0, dims.L * 0.3, 0), kind === 'donkey' ? accent : body);
      tail.rotation.x = kind === 'cat' ? -0.4 : -0.9;
      tail.add(tm);
      this.root.add(tail);
      this.tail = tail;
    } else {
      // pigeon : ailes + pattes roses
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.16), accent);
        wing.position.set(s * 0.07, dims.leg + 0.08, -0.01);
        this.root.add(wing);
      }
      for (const s of [-1, 1]) {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07), MAT.color('#e08a8a'));
        f.position.set(s * 0.03, 0.035, 0);
        this.root.add(f);
      }
    }

    // tête lisse (aucun œil, aucune bouche) + oreilles + lunettes
    this.head.position.set(0, dims.neckY, dims.neckZ);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(dims.head, 16, 12), body);
    headMesh.scale.set(1, 0.92, kind === 'donkey' ? 1.7 : kind === 'dog' ? 1.25 : 1.05);
    headMesh.position.z = kind === 'donkey' ? dims.head * 0.4 : 0;
    headMesh.castShadow = kind !== 'pigeon';
    this.head.add(headMesh);
    if (kind === 'cat' || kind === 'dog' || kind === 'donkey') {
      const earGeo = kind === 'cat' ? new THREE.ConeGeometry(dims.head * 0.4, dims.head * 0.7, 4) : new THREE.CapsuleGeometry(dims.head * 0.18, dims.head * (kind === 'donkey' ? 1.6 : 0.6), 3, 6);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, kind === 'dog' ? accent : body);
        ear.position.set(s * dims.head * 0.55, dims.head * (kind === 'dog' ? 0.5 : 0.85), -dims.head * 0.1);
        ear.rotation.z = s * (kind === 'dog' ? -1.2 : -0.25);
        this.head.add(ear);
      }
    }
    if (kind === 'donkey') {
      const neck = new THREE.Mesh(new THREE.CapsuleGeometry(dims.R * 0.5, 0.45, 4, 8), body);
      neck.position.set(0, 1.15, 0.6);
      neck.rotation.x = 0.6;
      this.root.add(neck);
    }
    if (kind === 'pigeon') {
      const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12).rotateX(Math.PI / 2), MAT.color('#5a8f7a', 0.5, 0.3));
      neckRing.position.set(0, dims.neckY - 0.04, dims.neckZ - 0.01);
      this.root.add(neckRing);
    }
    const scale = dims.head / 0.13;
    const gl = buildGlasses(glasses.style, glasses.frame, glasses.lens, 0.05, 0.1);
    gl.group.scale.setScalar(scale * (kind === 'pigeon' ? 1.1 : 1));
    gl.group.position.set(0, dims.head * 0.15, (kind === 'donkey' ? dims.head * 1.1 : dims.head * 0.95));
    this.head.add(gl.group);
    this.root.add(this.head);
    this.root.rotation.y = Math.random() * Math.PI * 2;
  }

  update(dt: number, player: THREE.Vector3): void {
    this.t += dt;
    const pos = this.root.position;
    const dist = pos.distanceTo(player);
    const speedMax = { cat: 1.2, dog: 1.0, donkey: 0.5, pigeon: 0.5 }[this.kind];

    if (this.kind === 'pigeon') {
      if (this.flying <= 0 && dist < 3) {
        this.flying = 4;
        const away = pos.clone().sub(player).setY(0).normalize();
        this.vel.set(away.x * 4, 3.5, away.z * 4);
      }
      if (this.flying > 0) {
        this.flying -= dt;
        pos.addScaledVector(this.vel, dt);
        this.vel.y -= dt * 0.6;
        this.root.rotation.y = Math.atan2(this.vel.x, this.vel.z);
        this.root.children.forEach((c, i) => { if (i === 1 || i === 2) c.rotation.z = Math.sin(this.t * 30) * 0.9 * (i === 1 ? 1 : -1); });
        if (this.flying <= 0) { pos.copy(this.home).add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)); this.vel.set(0, 0, 0); }
        return;
      }
      // picore
      this.head.rotation.x = Math.max(0, Math.sin(this.t * 6)) * 0.8;
      if (Math.random() < dt * 0.3) this.root.rotation.y += (Math.random() - 0.5) * 2;
      return;
    }

    this.wait -= dt;
    const toT = this.target.clone().sub(pos).setY(0);
    let moving = false;
    if (this.wait <= 0) {
      if (toT.length() < 0.2) {
        this.wait = 3 + Math.random() * 6;
        const r = this.kind === 'donkey' ? 1.5 : 4;
        this.target.copy(this.home).add(new THREE.Vector3((Math.random() - 0.5) * r * 2, 0, (Math.random() - 0.5) * r * 2));
      } else {
        toT.normalize();
        pos.addScaledVector(toT, speedMax * dt);
        const want = Math.atan2(toT.x, toT.z);
        let diff = want - this.root.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        this.root.rotation.y += diff * Math.min(1, dt * 5);
        moving = true;
      }
    }
    if (this.legs) {
      const a = moving ? Math.sin(this.t * (this.kind === 'donkey' ? 6 : 10)) * 0.5 : 0;
      this.legs.fl.rotation.x = a; this.legs.br.rotation.x = a;
      this.legs.fr.rotation.x = -a; this.legs.bl.rotation.x = -a;
    }
    if (this.tail) this.tail.rotation.z = Math.sin(this.t * (this.kind === 'dog' ? 8 : 2)) * (this.kind === 'dog' ? 0.5 : 0.3);
    // tourne la tête vers le joueur s'il est proche (curiosité)
    if (dist < 4) {
      const d = player.clone().sub(pos);
      const local = Math.atan2(d.x, d.z) - this.root.rotation.y;
      this.head.rotation.y = THREE.MathUtils.clamp(Math.atan2(Math.sin(local), Math.cos(local)), -0.9, 0.9);
    } else this.head.rotation.y *= 0.95;
    this.head.position.y += Math.sin(this.t * 2) * 0.0004; // respiration
  }
}

export class Animals {
  list: Animal[] = [];
  mimi!: Animal;
  private rand = rng(77);

  constructor(private scene: THREE.Scene, spots: THREE.Vector3[]) {
    const r = this.rand;
    const p = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
    const catColors = [{ body: '#e8a24a', accent: '#f4e3c8' }, { body: '#2a2420', accent: '#f4f4f4' }, { body: '#9a9590', accent: '#d8d4cc' }, { body: '#f4efe6', accent: '#e8a24a' }];
    const frames = ['#e23b5a', '#1f5fa8', '#111', '#c9a227', '#2e8b57'];
    spots.forEach((s, i) => {
      if (i % 3 === 2) this.add(new Animal('dog', s, p([{ body: '#c8a070', accent: '#8a6a4a' }, { body: '#e8dcc8', accent: '#b09070' }]), { style: p(GLASSES_STYLES), frame: p(frames), lens: '#e8f4ff' }));
      else this.add(new Animal('cat', s, p(catColors), { style: p(GLASSES_STYLES), frame: p(frames), lens: '#fff1d6' }));
    });
    // Mimi : chatte tigrée roux, petites lunettes rondes roses (quête « Le chat de Fatiha »)
    const park = PLACEMENT_BY_ID.park;
    this.mimi = new Animal('cat', new THREE.Vector3(park.x + 11, 0, park.z - 9), { body: '#d9822b', accent: '#fff1d6' }, { style: 'heart', frame: '#ff6fa8', lens: '#ffe3f0' }, 'mimi');
    this.mimi.root.scale.setScalar(1.15);
    this.add(this.mimi);
    // pigeons sur la place de la station et au front de mer
    const st = PLACEMENT_BY_ID.station;
    for (let i = 0; i < 14; i++) {
      const base = i < 8 ? new THREE.Vector3(st.x + (r() - 0.5) * 10, 0, st.z + (r() - 0.5) * 8) : new THREE.Vector3(-20 + r() * 40, 0, 97 + r() * 6);
      this.add(new Animal('pigeon', base, { body: '#8a8f98', accent: '#6a6f78' }, { style: 'round', frame: '#111', lens: '#e8f4ff' }));
    }
    // âne du marchand près du marché
    const mk = PLACEMENT_BY_ID.market;
    this.add(new Animal('donkey', new THREE.Vector3(mk.x - 12, 0, mk.z + 9), { body: '#8a7f74', accent: '#3a3430' }, { style: 'aviator', frame: '#c9a227', lens: '#3a2a1a' }));
  }

  private add(a: Animal): void { this.list.push(a); this.scene.add(a.root); }

  update(dt: number, player: THREE.Vector3, indoors: boolean): void {
    if (indoors) return;
    for (const a of this.list) if (a.root.position.distanceToSquared(player) < 70 * 70) a.update(dt, player);
  }

  /** Animal « trouvable » à proximité (quête). */
  nearestFindable(player: THREE.Vector3, max = 2.5): string | null {
    return this.mimi.root.visible && this.mimi.root.position.distanceTo(player) < max ? 'mimi' : null;
  }

  /** Mimi rentre à la maison après la quête. */
  setMimiFound(found: boolean): void { this.mimi.root.visible = !found; }
}
