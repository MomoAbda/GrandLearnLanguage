/**
 * Circulation : voitures, taxis collectifs jaunes, bus, camionnettes et scooters
 * suivent les voies (conduite à droite), tournent aux intersections par courbes
 * de Bézier, respectent les feux tricolores, freinent pour le joueur et les
 * piétons (et klaxonnent gentiment). Les véhicules ont un corps cinématique Rapier.
 */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { buildLanes, ROAD_LINES, GRID, type Lane, type Intersection } from '../world/CityLayout';
import { createVehicle, VEHICLE_DIMS, type VehicleKind, type VehicleMesh } from '../entities/VehicleFactory';
import { physics } from '../core/Physics';
import { bus } from '../core/EventBus';
import { rng } from '../world/GeoUtils';

const CYCLE = 30; // s : 12 vert X, 3 orange, 12 vert Z, 3 orange
type LightState = 'green' | 'yellow' | 'red';

interface Vehicle {
  kind: VehicleKind;
  mesh: VehicleMesh;
  body: RAPIER.RigidBody;
  lane: Lane;
  s: number;
  speed: number;
  maxSpeed: number;
  turn: { p0: THREE.Vector3; p1: THREE.Vector3; p2: THREE.Vector3; t: number; len: number; next: Lane } | null;
  honkCd: number;
  braking: boolean;
  pos: THREE.Vector3;
  heading: THREE.Vector3;
}

export class Traffic {
  private lanes: Lane[];
  private inters: Intersection[];
  vehicles: Vehicle[] = [];
  private t = 0;
  private rand = rng(4242);
  private lamps!: THREE.InstancedMesh;
  private lampSlots: { inter: number; axis: 'x' | 'z'; pos: THREE.Vector3 }[] = [];
  /** Obstacles dynamiques (joueur, piétons) que les véhicules évitent. */
  obstacles: THREE.Vector3[] = [];

  constructor(private scene: THREE.Scene) {
    const { lanes, intersections } = buildLanes();
    this.lanes = lanes;
    this.inters = intersections;
    this.buildLightLamps();
  }

  private hasLight(inter: Intersection): boolean {
    const n = ROAD_LINES.length;
    return inter.i > 0 && inter.i < n - 1 && inter.j > 0 && inter.j < n - 1;
  }

  /** État du feu pour un axe à une intersection (décalage de phase par intersection). */
  lightState(inter: Intersection, axis: 'x' | 'z'): LightState {
    if (!this.hasLight(inter)) return 'green';
    const ph = (this.t + (inter.i * 7 + inter.j * 11)) % CYCLE;
    if (axis === 'x') return ph < 12 ? 'green' : ph < 15 ? 'yellow' : 'red';
    return ph >= 15 && ph < 27 ? 'green' : ph >= 27 ? 'yellow' : 'red';
  }

  private buildLightLamps(): void {
    // une pastille lumineuse par face de feu (le mobilier « feu » est posé par CityBuilder)
    for (const it of this.inters) {
      if (!this.hasLight(it)) continue;
      const se = new THREE.Vector3(it.x + GRID.roadHalf + 0.5, 3.4, it.z + GRID.roadHalf + 0.5);
      const nw = new THREE.Vector3(it.x - GRID.roadHalf - 0.5, 3.4, it.z - GRID.roadHalf - 0.5);
      this.lampSlots.push({ inter: it.id, axis: 'z', pos: se.clone().add(new THREE.Vector3(0, 0, 0.17)) });
      this.lampSlots.push({ inter: it.id, axis: 'x', pos: se.clone().add(new THREE.Vector3(0.19, 0, 0)) });
      this.lampSlots.push({ inter: it.id, axis: 'z', pos: nw.clone().add(new THREE.Vector3(0, 0, -0.17)) });
      this.lampSlots.push({ inter: it.id, axis: 'x', pos: nw.clone().add(new THREE.Vector3(-0.19, 0, 0)) });
    }
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.6, toneMapped: false });
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), mat, this.lampSlots.length);
    this.lamps.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.lampSlots.length * 3), 3);
    this.scene.add(this.lamps);
  }

  /** (Re)crée le parc de véhicules selon la qualité. */
  setCount(n: number): void {
    for (const v of this.vehicles) { this.scene.remove(v.mesh.root); physics.world.removeRigidBody(v.body); }
    this.vehicles = [];
    const kinds: VehicleKind[] = [];
    kinds.push('bus');
    if (n > 8) kinds.push('bus');
    while (kinds.length < n) {
      const r = this.rand();
      kinds.push(r < 0.35 ? 'car' : r < 0.62 ? 'taxi' : r < 0.78 ? 'van' : 'scooter');
    }
    const used = new Set<number>();
    kinds.forEach((kind) => {
      let li = Math.floor(this.rand() * this.lanes.length);
      while (used.has(li)) li = (li + 1) % this.lanes.length;
      used.add(li);
      const lane = this.lanes[li];
      const mesh = createVehicle(kind);
      this.scene.add(mesh.root);
      const d = VEHICLE_DIMS[kind];
      const body = physics.addKinematicBox(new THREE.Vector3(d.wid / 2, d.hei / 2, d.len / 2));
      const v: Vehicle = {
        kind, mesh, body, lane, s: this.rand() * this.laneLen(lane) * 0.6, speed: 0, maxSpeed: d.speed * (0.85 + this.rand() * 0.3),
        turn: null, honkCd: 0, braking: false, pos: new THREE.Vector3(), heading: new THREE.Vector3(),
      };
      this.place(v);
      this.vehicles.push(v);
    });
  }

  private laneLen(l: Lane): number { return Math.hypot(l.bx - l.ax, l.bz - l.az); }

  private place(v: Vehicle): void {
    if (v.turn) {
      const { p0, p1, p2, t } = v.turn;
      const a = 1 - t;
      v.pos.set(a * a * p0.x + 2 * a * t * p1.x + t * t * p2.x, 0, a * a * p0.z + 2 * a * t * p1.z + t * t * p2.z);
      v.heading.set(2 * a * (p1.x - p0.x) + 2 * t * (p2.x - p1.x), 0, 2 * a * (p1.z - p0.z) + 2 * t * (p2.z - p1.z)).normalize();
    } else {
      const L = this.laneLen(v.lane);
      const k = Math.min(1, v.s / L);
      v.pos.set(v.lane.ax + (v.lane.bx - v.lane.ax) * k, 0, v.lane.az + (v.lane.bz - v.lane.az) * k);
      v.heading.set(v.lane.dir[0], 0, v.lane.dir[1]);
    }
    const root = v.mesh.root;
    root.position.copy(v.pos);
    const yaw = Math.atan2(v.heading.x, v.heading.z);
    let diff = yaw - root.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    root.rotation.y += diff * 0.5;
    const d = VEHICLE_DIMS[v.kind];
    v.body.setNextKinematicTranslation({ x: v.pos.x, y: d.hei / 2, z: v.pos.z });
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), root.rotation.y);
    v.body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
  }

  private startTurn(v: Vehicle): void {
    const opts = v.lane.next;
    // préférence pour tout droit (60 %)
    const straight = opts.map((id) => this.lanes[id]).find((l) => l.dir[0] === v.lane.dir[0] && l.dir[1] === v.lane.dir[1]);
    const next = straight && this.rand() < 0.6 ? straight : this.lanes[opts[Math.floor(this.rand() * opts.length)]];
    const p0 = new THREE.Vector3(v.lane.bx, 0, v.lane.bz);
    const p2 = new THREE.Vector3(next.ax, 0, next.az);
    const isStraight = next.dir[0] === v.lane.dir[0] && next.dir[1] === v.lane.dir[1];
    const p1 = isStraight ? p0.clone().lerp(p2, 0.5) : new THREE.Vector3(v.lane.dir[0] !== 0 ? p2.x : p0.x, 0, v.lane.dir[1] !== 0 ? p2.z : p0.z);
    const len = (p0.distanceTo(p1) + p1.distanceTo(p2) + p0.distanceTo(p2)) / 2;
    v.turn = { p0, p1, p2, t: 0, len, next };
  }

  /** Distance libre devant le véhicule (autres véhicules, joueur, piétons). */
  private clearance(v: Vehicle): { dist: number; human: boolean } {
    let best = 99, human = false;
    const check = (p: THREE.Vector3, radius: number, isHuman: boolean) => {
      const rel = p.clone().sub(v.pos).setY(0);
      const ahead = rel.dot(v.heading);
      if (ahead <= 0 || ahead > 16) return;
      const lateral = Math.abs(rel.x * v.heading.z - rel.z * v.heading.x);
      if (lateral < radius) {
        const d = ahead - VEHICLE_DIMS[v.kind].len / 2;
        if (d < best) { best = d; human = isHuman; }
      }
    };
    for (const o of this.vehicles) if (o !== v) check(o.pos, 1.6 + VEHICLE_DIMS[o.kind].len * 0.1, false);
    for (const o of this.obstacles) check(o, 1.7, true);
    return { dist: best, human };
  }

  update(dt: number, night: number, playerPos: THREE.Vector3): void {
    this.t += dt;
    // pastilles de feux
    const c = new THREE.Color();
    const m = new THREE.Matrix4();
    this.lampSlots.forEach((slot, i) => {
      const st = this.lightState(this.inters[slot.inter], slot.axis);
      const y = st === 'red' ? 0.28 : st === 'yellow' ? 0 : -0.28;
      m.makeTranslation(slot.pos.x, slot.pos.y + y, slot.pos.z);
      this.lamps.setMatrixAt(i, m);
      this.lamps.setColorAt(i, c.set(st === 'red' ? '#ff2a1a' : st === 'yellow' ? '#ffb000' : '#28ff6a'));
    });
    this.lamps.instanceMatrix.needsUpdate = true;
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;

    for (const v of this.vehicles) {
      let target = v.maxSpeed;
      const { dist, human } = this.clearance(v);
      if (dist < 12) target = Math.min(target, Math.max(0, (dist - 2.5) * 1.2));
      if (human && dist < 6) {
        v.honkCd -= dt;
        if (v.honkCd <= 0 && v.speed < 1 && v.pos.distanceTo(playerPos) < 10) { bus.emit('sfx', { name: 'horn' }); v.honkCd = 6 + this.rand() * 4; }
      }
      if (!v.turn) {
        const L = this.laneLen(v.lane);
        const remain = L - v.s;
        const inter = this.inters[v.lane.light];
        const axis = v.lane.dir[0] !== 0 ? 'x' : 'z';
        const st = this.lightState(inter, axis);
        if (st !== 'green' && remain < 14 && remain > 0.3) target = Math.min(target, Math.max(0, (remain - 0.8) * 0.9));
        if (remain < 10) target = Math.min(target, 6.5); // ralentit avant de tourner
        v.braking = target < v.speed - 0.5;
        v.speed = THREE.MathUtils.damp(v.speed, target, target < v.speed ? 4 : 1.2, dt);
        v.s += v.speed * dt;
        if (v.s >= L) {
          if (st === 'green' || st === 'yellow') this.startTurn(v);
          else v.s = L;
        }
      } else {
        v.braking = target < v.speed - 0.5;
        v.speed = THREE.MathUtils.damp(v.speed, Math.min(target, 6), 3, dt);
        v.turn.t += (v.speed * dt) / v.turn.len;
        if (v.turn.t >= 1) {
          v.lane = v.turn.next;
          v.s = 0;
          v.turn = null;
        }
      }
      this.place(v);
      // roues, feux
      for (const w of v.mesh.wheels) w.rotation.x += (v.speed * dt) / 0.36;
      v.mesh.brake.emissiveIntensity = v.braking || v.speed < 0.3 ? 1.8 : 0.25 + night * 0.6;
      v.mesh.headlight.emissiveIntensity = 0.1 + night * 2.5;
    }
  }

  /** Un piéton au coin (x,z) peut-il traverser la chaussée parcourue par l'axe donné ? */
  pedestrianMayCross(x: number, z: number, axis: 'x' | 'z'): boolean {
    let best = this.inters[0], bd = Infinity;
    for (const it of this.inters) { const d = (it.x - x) ** 2 + (it.z - z) ** 2; if (d < bd) { bd = d; best = it; } }
    return !this.hasLight(best) || this.lightState(best, axis) === 'red';
  }

  /** Véhicule (taxi/bus) proche du joueur et à l'arrêt — pour monter à bord. */
  nearestRideable(p: THREE.Vector3, kinds: VehicleKind[] = ['taxi', 'bus']): Vehicle | null {
    let best: Vehicle | null = null, bd = 5;
    for (const v of this.vehicles) {
      if (!kinds.includes(v.kind)) continue;
      const d = v.pos.distanceTo(p);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
}
