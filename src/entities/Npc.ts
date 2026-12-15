/**
 * PNJ uniques : placement selon l'emploi du temps (fiche data-driven), animation
 * de métier, rotation vers le joueur pendant la conversation, étiquette de nom et
 * marqueur de quête. Les PNJ d'intérieur sont rattachés au groupe de la pièce
 * (ils n'apparaissent que lorsqu'on y entre).
 */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { NPCS } from '../data/npcs';
import { LOCATION_BY_ID } from '../data/locations';
import type { NpcSheet } from '../data/schemas';
import { Character, type AnimName } from './CharacterBuilder';
import type { Interiors } from '../world/Interiors';
import { PLACEMENT_BY_ID } from '../world/CityLayout';
import { physics } from '../core/Physics';
import { gameHour } from '../state/store';
import { bus } from '../core/EventBus';
import { getPack } from '../language/registry';

export type Marker = 'quest' | 'progress' | 'talk' | null;

/** Emplacements secondaires (pause café, banc du parc, flânerie au marché). */
const SECONDARY: Record<string, { loc: string; spots: [number, number, number][]; anim: AnimName }> = {
  cafe: { loc: 'cafe', spots: [[3, 0, 2], [-3.5, 0, -1.5], [1, 0, 2.8]], anim: 'sit' },
  park: { loc: 'park', spots: [[-6, 0, 4], [6, 0, -5], [-4, 0, -7]], anim: 'sit' },
  market: { loc: 'market', spots: [[0, 0, 4], [-3, 0, 6], [4, 0, 3]], anim: 'walk' },
};

function labelSprite(name: string, nameAr: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(20,16,12,0.72)';
  g.beginPath(); g.roundRect(8, 16, 496, 96, 40); g.fill();
  g.fillStyle = '#ffe7b0';
  g.font = '600 44px "Noto Naskh Arabic", serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(nameAr, 256, 52);
  g.fillStyle = '#ffffff';
  g.font = '500 26px Cairo, sans-serif';
  g.fillText(name, 256, 92);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(1.3, 0.325, 1);
  s.renderOrder = 9;
  return s;
}

const markerMats: Partial<Record<Exclude<Marker, null>, THREE.SpriteMaterial>> = {};
function markerMaterial(m: Exclude<Marker, null>): THREE.SpriteMaterial {
  const existing = markerMats[m];
  if (existing) return existing;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const col = m === 'quest' ? '#f2c14e' : m === 'progress' ? '#5ad1a0' : '#ffffff';
  // losange façon zellige
  g.fillStyle = col; g.strokeStyle = '#2a2420'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(64, 6); g.lineTo(118, 64); g.lineTo(64, 122); g.lineTo(10, 64); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#2a2420';
  g.font = 'bold 70px Cairo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(m === 'quest' ? '!' : m === 'progress' ? '?' : '…', 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (markerMats[m] = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
}

export class Npc {
  character: Character;
  label: THREE.Sprite;
  marker: THREE.Sprite;
  markerKind: Marker = null;
  body: RAPIER.RigidBody;
  /** Pièce où se trouve le PNJ (null = extérieur, 'hidden' = rentré chez lui). */
  interior: string | null = null;
  present = true;
  talking = false;
  speaking = false;
  private baseYaw = 0;
  private baseAnim: AnimName = 'idle';
  private wander: { pts: THREE.Vector3[]; i: number } | null = null;
  private lookAt: THREE.Vector3 | null = null;
  private scheduleKey = '';

  constructor(public sheet: NpcSheet, private scene: THREE.Scene, private interiors: Interiors) {
    this.character = new Character(sheet.appearance, { shadows: true });
    this.character.root.name = `npc-${sheet.id}`;
    this.character.root.userData.npcId = sheet.id;
    this.label = labelSprite(sheet.name, sheet.nameAr);
    this.label.position.set(0, 2.25 / sheet.appearance.height, 0);
    this.label.visible = false;
    this.character.root.add(this.label);
    this.marker = new THREE.Sprite(markerMaterial('quest'));
    this.marker.scale.setScalar(0.45 / sheet.appearance.height);
    this.marker.position.set(0, 2.65 / sheet.appearance.height, 0);
    this.marker.visible = false;
    this.marker.renderOrder = 9;
    this.character.root.add(this.marker);
    this.body = physics.addKinematicCapsule(0.5, 0.3);
    this.applySchedule(true);
  }

  get id(): string { return this.sheet.id; }

  /** Position monde des pieds. */
  worldPosition(out = new THREE.Vector3()): THREE.Vector3 { return this.character.root.getWorldPosition(out); }

  setMarker(m: Marker): void {
    this.markerKind = m;
    this.marker.visible = !!m;
    if (m) this.marker.material = markerMaterial(m);
  }

  /** Calcule où doit être le PNJ à l'heure de jeu courante. */
  applySchedule(force = false): void {
    const h = gameHour();
    const slot = this.sheet.schedule.find((s) => (s.from <= s.to ? h >= s.from && h < s.to : h >= s.from || h < s.to)) ?? this.sheet.schedule[0];
    const key = `${slot.place}|${slot.activity}`;
    if (!force && key === this.scheduleKey) return;
    if (this.talking) return; // on ne téléporte pas un PNJ en pleine conversation
    this.scheduleKey = key;
    this.wander = null;
    const root = this.character.root;
    root.removeFromParent();

    if (slot.place === 'home') {
      this.present = false;
      this.interior = null;
      this.body.setNextKinematicTranslation({ x: 0, y: -50, z: 0 });
      this.body.setTranslation({ x: 0, y: -50, z: 0 }, true);
      return;
    }
    this.present = true;
    let locId = this.sheet.locationId;
    let spot = new THREE.Vector3(...this.sheet.spot);
    let yaw = this.sheet.facing;
    let anim: AnimName = this.activityAnim(slot.activity);
    if (slot.place !== 'work') {
      const sec = SECONDARY[slot.place];
      if (sec) {
        locId = sec.loc;
        const idx = Math.abs(hash(this.sheet.id)) % sec.spots.length;
        spot = new THREE.Vector3(...sec.spots[idx]);
        yaw = (hash(this.sheet.id) % 628) / 100;
        anim = sec.anim;
      }
    }
    if (slot.activity === 'wander' || anim === 'walk') {
      const c = spot.clone();
      this.wander = { pts: [0, 1, 2, 3].map((i) => c.clone().add(new THREE.Vector3(Math.cos(i * 1.7) * 3, 0, Math.sin(i * 2.3) * 3))), i: 0 };
      anim = 'walk';
    }
    const loc = LOCATION_BY_ID[locId];
    if (loc.kind === 'interior' && this.interiors.rooms.has(locId)) {
      this.interior = locId;
      this.interiors.rooms.get(locId)!.group.add(root);
    } else {
      this.interior = null;
      const p = PLACEMENT_BY_ID[locId];
      spot.applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rotY).add(new THREE.Vector3(p.x, 0, p.z));
      if (this.wander) this.wander.pts = this.wander.pts.map((q) => q.applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rotY).add(new THREE.Vector3(p.x, 0, p.z)));
      this.scene.add(root);
    }
    root.position.copy(spot);
    root.rotation.y = yaw;
    this.baseYaw = yaw;
    this.baseAnim = anim;
    this.character.play(anim, 0.01);
    this.syncBody();
  }

  private activityAnim(activity: string): AnimName {
    switch (activity) {
      case 'dominoes': return 'dominoes';
      case 'sit': return 'sit';
      case 'serve': case 'work': return this.sheet.workAnim === 'idle' ? 'idle' : (this.sheet.workAnim as AnimName);
      case 'wander': return 'walk';
      default: return this.sheet.workAnim === 'sit' ? 'sit' : 'idle';
    }
  }

  private syncBody(): void {
    const p = this.worldPosition();
    this.body.setNextKinematicTranslation({ x: p.x, y: p.y + 0.8, z: p.z });
  }

  /** Début / fin de conversation. */
  beginTalk(player: THREE.Vector3): void {
    this.talking = true;
    this.lookAt = player.clone();
    const sitting = this.baseAnim === 'sit' || this.baseAnim === 'dominoes';
    if (!sitting) this.character.play('idle', 0.3);
    this.label.visible = false;
  }
  endTalk(): void {
    this.talking = false;
    this.speaking = false;
    this.lookAt = null;
    this.character.voiceAmp = 0;
    this.character.play(this.baseAnim, 0.4);
  }
  /** Le PNJ parle (animation de conversation, sauf s'il est assis). */
  setSpeaking(on: boolean): void {
    this.speaking = on;
    const sitting = this.baseAnim === 'sit' || this.baseAnim === 'dominoes';
    if (sitting) return;
    if (on) this.character.play('talk', 0.25);
    else if (this.talking) this.character.play('idle', 0.4);
  }

  update(dt: number, playerPos: THREE.Vector3, playerInterior: string | null): void {
    if (!this.present) return;
    const sameSpace = this.interior === playerInterior;
    if (!sameSpace) return; // invisible : pas de mise à jour
    const root = this.character.root;
    const wp = this.worldPosition();
    const dist = wp.distanceTo(playerPos);

    if (this.talking && this.lookAt) {
      const d = this.lookAt.clone().sub(wp);
      this.turnTowards(Math.atan2(d.x, d.z), dt);
    } else if (this.wander && dist > 2.2) {
      const target = this.wander.pts[this.wander.i];
      const local = this.interior ? target : target;
      const d = local.clone().sub(root.position).setY(0);
      if (d.length() < 0.3) this.wander.i = (this.wander.i + 1) % this.wander.pts.length;
      else {
        d.normalize();
        root.position.addScaledVector(d, dt * 1.1);
        this.turnTowards(Math.atan2(d.x, d.z), dt);
        if (this.character.anim !== 'walk') this.character.play('walk', 0.3);
      }
      this.syncBody();
    } else if (this.wander && dist <= 2.2) {
      // s'arrête et se tourne vers le joueur qui approche
      const d = playerPos.clone().sub(wp);
      this.turnTowards(Math.atan2(d.x, d.z), dt);
      if (this.character.anim === 'walk') this.character.play('idle', 0.3);
    } else if (dist < 4 && this.baseAnim !== 'sit' && this.baseAnim !== 'dominoes' && this.baseAnim !== 'repair') {
      // regarde le joueur quand il est proche
      const d = playerPos.clone().sub(wp);
      this.turnTowards(Math.atan2(d.x, d.z), dt * 0.6);
    } else {
      this.turnTowards(this.baseYaw, dt * 0.5);
    }
    this.label.visible = !this.talking && dist < 7;
    if (dist < 40) this.character.update(dt);
  }

  private turnTowards(yaw: number, dt: number): void {
    const r = this.character.root;
    // en intérieur, le groupe de la pièce n'est pas tourné : le lacet local = lacet monde
    let diff = yaw - r.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    r.rotation.y += diff * Math.min(1, dt * 6);
  }
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

export class NpcManager {
  npcs: Npc[] = [];
  byId = new Map<string, Npc>();

  constructor(scene: THREE.Scene, interiors: Interiors) {
    for (const sheet of NPCS) {
      const n = new Npc(sheet, scene, interiors);
      this.npcs.push(n);
      this.byId.set(sheet.id, n);
    }
    bus.on('time:hour', () => this.npcs.forEach((n) => n.applySchedule()));
  }

  update(dt: number, playerPos: THREE.Vector3, interior: string | null): void {
    for (const n of this.npcs) n.update(dt, playerPos, interior);
  }

  /** PNJ le plus proche avec qui parler (même espace, < 2.8 m, devant ou à côté). */
  nearest(playerPos: THREE.Vector3, interior: string | null, maxDist = 2.8): Npc | null {
    let best: Npc | null = null;
    let bd = maxDist;
    const p = new THREE.Vector3();
    for (const n of this.npcs) {
      if (!n.present || n.interior !== interior) continue;
      const d = n.worldPosition(p).distanceTo(playerPos);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  /** Lieu (nom localisé) où trouver un PNJ, pour le journal et le GPS. */
  whereIs(id: string): { locationId: string; label: string } | null {
    const n = this.byId.get(id);
    if (!n) return null;
    const loc = n.interior ?? n.sheet.locationId;
    return { locationId: loc, label: getPack().locations[loc]?.fr ?? loc };
  }
}
