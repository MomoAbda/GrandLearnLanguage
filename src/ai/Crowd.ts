/**
 * Foule : passants anonymes (sans visage, lunettes variées) qui marchent sur le
 * graphe des trottoirs, traversent aux passages piétons quand le feu le permet,
 * petits groupes qui discutent (bribes sous-titrées), et interpellations
 * spontanées du joueur (« Pardon, quelle heure est-il ? »).
 */
import * as THREE from 'three';
import { buildSidewalkGraph, PLACEMENT_BY_ID, type NavNode, GRID } from '../world/CityLayout';
import { Character, randomLook } from '../entities/CharacterBuilder';
import { randomName, type Person } from '../data/people';
import { rng } from '../world/GeoUtils';
import { bus } from '../core/EventBus';
import { getPack } from '../language/registry';
import { getState } from '../state/store';
import type { Traffic } from './Traffic';

interface Ped {
  c: Character;
  from: NavNode;
  to: NavNode;
  prev: number;
  t: number;
  len: number;
  speed: number;
  offset: THREE.Vector3;
  hold: number;
  waiting: boolean;
  person: Person;
}

interface Group { members: Character[]; persons: Person[]; center: THREE.Vector3; cd: number }

/** Quelqu'un à qui parler : passant ou membre d'un groupe. */
export interface Talker { c: Character; person: Person; group: boolean; /** Métier affiché (marchands). */ role?: string }

export class Crowd {
  nodes: NavNode[] = buildSidewalkGraph();
  peds: Ped[] = [];
  groups: Group[] = [];
  private rand = rng(9001);
  private ambientCd = 40;
  private chatterCd = 0;
  /** Positions courantes (pour l'évitement par les véhicules). */
  positions: THREE.Vector3[] = [];

  constructor(private scene: THREE.Scene, private traffic: Traffic) {
    this.buildGroups();
  }

  private buildGroups(): void {
    const spots = [
      { loc: 'market', off: [5, 7] }, { loc: 'station', off: [-3, -5] }, { loc: 'park', off: [-8, 2] }, { loc: 'park', off: [8, 8] },
    ];
    const promenade = [new THREE.Vector3(-40, 0, 100), new THREE.Vector3(30, 0, 101)];
    const centers = spots.map((s) => { const p = PLACEMENT_BY_ID[s.loc]; return new THREE.Vector3(p.x + s.off[0], 0, p.z + s.off[1]); }).concat(promenade);
    for (const center of centers) {
      const n = 2 + Math.floor(this.rand() * 2);
      const members: Character[] = [];
      const persons: Person[] = [];
      for (let i = 0; i < n; i++) {
        const kind = this.rand() < 0.2 ? 'elder' : this.rand() < 0.15 ? 'kid' : 'adult';
        const look = randomLook(this.rand, kind);
        persons.push({ name: randomName(this.rand, look.female), female: look.female, kid: kind === 'kid' });
        const c = new Character(look.appearance, { shadows: true });
        const a = (i / n) * Math.PI * 2;
        c.root.position.set(center.x + Math.cos(a) * 0.8, 0, center.z + Math.sin(a) * 0.8);
        c.root.rotation.y = Math.atan2(center.x - c.root.position.x, center.z - c.root.position.z);
        c.play(i === 0 ? 'talk' : this.rand() < 0.5 ? 'wait' : 'idle', 0.01);
        this.scene.add(c.root);
        members.push(c);
      }
      this.groups.push({ members, persons, center, cd: this.rand() * 10 });
    }
  }

  setCount(n: number): void {
    for (const p of this.peds) this.scene.remove(p.c.root);
    this.peds = [];
    for (let i = 0; i < n; i++) {
      const from = this.nodes[Math.floor(this.rand() * this.nodes.length)];
      const to = this.nodes[from.links[Math.floor(this.rand() * from.links.length)]];
      const kind = this.rand() < 0.15 ? 'elder' : this.rand() < 0.12 ? 'kid' : 'adult';
      const look = randomLook(this.rand, kind);
      const c = new Character(look.appearance, { shadows: i < 16 });
      c.play('walk', 0.01);
      this.scene.add(c.root);
      const p: Ped = {
        c, from, to, prev: -1, t: this.rand(), len: Math.hypot(to.x - from.x, to.z - from.z), speed: kind === 'elder' ? 0.9 : kind === 'kid' ? 1.5 : 1.15 + this.rand() * 0.35,
        offset: new THREE.Vector3((this.rand() - 0.5) * 1.6, 0, (this.rand() - 0.5) * 1.6), hold: 0, waiting: false,
        person: { name: randomName(this.rand, look.female), female: look.female, kid: kind === 'kid' },
      };
      this.peds.push(p);
    }
  }

  /** La traversée from→to coupe-t-elle une chaussée ? Si oui, quel axe de circulation ? */
  private crossingAxis(a: NavNode, b: NavNode): 'x' | 'z' | null {
    const off = GRID.roadHalf + GRID.sidewalk / 2;
    const same = (u: number, v: number) => Math.abs(u - v) < 0.01;
    if (same(a.z, b.z) && Math.abs(a.x - b.x) < off * 2 + 0.1) return 'z'; // traverse une rue nord-sud
    if (same(a.x, b.x) && Math.abs(a.z - b.z) < off * 2 + 0.1) return 'x';
    return null;
  }

  /** Immobilise un passant (interpellation). */
  holdNearest(p: THREE.Vector3, seconds: number): void {
    let best: Ped | null = null, bd = 8;
    for (const ped of this.peds) { const d = ped.c.root.position.distanceTo(p); if (d < bd) { bd = d; best = ped; } }
    if (best) { best.hold = seconds; best.c.play('wave', 0.2); }
  }

  update(dt: number, player: THREE.Vector3, indoors: boolean, busy: boolean, drawDistance: number): void {
    this.positions.length = 0;
    const vis2 = (drawDistance * 0.55) ** 2;
    for (const p of this.peds) {
      const root = p.c.root;
      const d2 = root.position.distanceToSquared(player);
      root.visible = !indoors && d2 < vis2;
      if (p.hold > 0) {
        p.hold -= dt;
        const d = player.clone().sub(root.position);
        root.rotation.y = Math.atan2(d.x, d.z);
        if (p.hold <= 0) p.c.play('walk', 0.3);
        if (root.visible) p.c.update(dt);
        this.positions.push(root.position);
        continue;
      }
      // attente au feu
      const axis = this.crossingAxis(p.from, p.to);
      if (axis && p.t < 0.02) {
        const blocked = !this.traffic.pedestrianMayCross(p.from.x, p.from.z, axis);
        if (blocked) {
          if (!p.waiting) { p.waiting = true; p.c.play('idle', 0.3); }
          if (root.visible) p.c.update(dt);
          this.positions.push(root.position);
          continue;
        }
        if (p.waiting) { p.waiting = false; p.c.play('walk', 0.3); }
      }
      p.t += (p.speed * dt) / Math.max(0.1, p.len);
      if (p.t >= 1) {
        const opts = p.to.links.filter((l) => l !== p.from.id);
        const nextId = opts.length ? opts[Math.floor(this.rand() * opts.length)] : p.from.id;
        p.prev = p.from.id;
        p.from = p.to;
        p.to = this.nodes[nextId];
        p.len = Math.hypot(p.to.x - p.from.x, p.to.z - p.from.z);
        p.t = 0;
      }
      const x = p.from.x + (p.to.x - p.from.x) * p.t;
      const z = p.from.z + (p.to.z - p.from.z) * p.t;
      // décalage latéral pour ne pas marcher tous sur la même ligne
      const dir = new THREE.Vector3(p.to.x - p.from.x, 0, p.to.z - p.from.z).normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(p.offset.x * 0.6);
      // évite le joueur
      const tgt = new THREE.Vector3(x, 0, z).add(side);
      const away = tgt.clone().sub(player).setY(0);
      if (away.length() < 0.9) tgt.addScaledVector(away.normalize(), 0.9 - away.length());
      root.position.lerp(tgt, Math.min(1, dt * 8));
      const yaw = Math.atan2(dir.x, dir.z);
      let diff = yaw - root.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      root.rotation.y += diff * Math.min(1, dt * 6);
      if (root.visible && d2 < 60 * 60) { p.c.setSpeed(p.speed / 1.3); p.c.update(dt); }
      this.positions.push(root.position);
    }

    for (const g of this.groups) {
      const d = g.center.distanceTo(player);
      for (const m of g.members) { m.root.visible = !indoors && d < drawDistance * 0.6; if (m.root.visible && d < 50) m.update(dt); }
      g.cd -= dt;
      // tour de parole tournant dans le groupe
      if (g.cd <= 0) {
        g.cd = 3 + this.rand() * 4;
        const speaker = Math.floor(this.rand() * g.members.length);
        g.members.forEach((m, i) => m.play(i === speaker ? (this.rand() < 0.2 ? 'laugh' : 'talk') : this.rand() < 0.3 ? 'nod' : 'idle', 0.4));
      }
    }

    if (indoors || busy) return;
    const s = getState().settings;
    // bribes de conversation
    this.chatterCd -= dt;
    if (this.chatterCd <= 0) {
      const near = this.groups.find((g) => g.center.distanceTo(player) < 8);
      if (near) {
        const pack = getPack();
        bus.emit('chatter', { text: pack.chatter[Math.floor(this.rand() * pack.chatter.length)], x: near.center.x, z: near.center.z });
        this.chatterCd = 14 + this.rand() * 10;
      } else this.chatterCd = 2;
    }
    // interpellations spontanées
    if (s.ambientFrequency <= 0) return;
    this.ambientCd -= dt * s.ambientFrequency;
    if (this.ambientCd <= 0) {
      const ped = this.peds.find((p) => p.c.root.position.distanceTo(player) < 5 && p.hold <= 0);
      if (ped) {
        const pack = getPack();
        const idx = Math.floor(this.rand() * pack.ambient.length);
        ped.hold = 14;
        ped.c.play('wave', 0.2);
        bus.emit('ambient:prompt', { index: idx, x: ped.c.root.position.x, z: ped.c.root.position.z });
        this.ambientCd = 70 + this.rand() * 60;
      } else this.ambientCd = 3;
    }
  }

  /** Passant ou membre de groupe le plus proche (pour engager la conversation avec E). */
  nearestTalker(p: THREE.Vector3, max = 2.4): Talker | null {
    let best: Talker | null = null, bd = max;
    for (const ped of this.peds) {
      if (!ped.c.root.visible) continue;
      const d = ped.c.root.position.distanceTo(p);
      if (d < bd) { bd = d; best = { c: ped.c, person: ped.person, group: false }; }
    }
    for (const g of this.groups) {
      g.members.forEach((m, i) => {
        if (!m.root.visible) return;
        const d = m.root.position.distanceTo(p);
        if (d < bd) { bd = d; best = { c: m, person: g.persons[i], group: true }; }
      });
    }
    return best;
  }

  /** Passant le plus proche d'un point (celui qui vient d'interpeller le joueur). */
  talkerAt(x: number, z: number): Talker | null {
    let best: Talker | null = null, bd = 3;
    for (const ped of this.peds) {
      const d = Math.hypot(ped.c.root.position.x - x, ped.c.root.position.z - z);
      if (d < bd) { bd = d; best = { c: ped.c, person: ped.person, group: false }; }
    }
    return best;
  }

  /** Immobilise ce personnage face au joueur pendant la conversation. */
  hold(c: Character, seconds: number): void {
    const ped = this.peds.find((p) => p.c === c);
    if (ped) { ped.hold = seconds; ped.c.play('idle', 0.3); }
  }

  /** Relâche le passant qui a interpellé le joueur. */
  release(): void { for (const p of this.peds) if (p.hold > 0) p.hold = 0.5; }
}
