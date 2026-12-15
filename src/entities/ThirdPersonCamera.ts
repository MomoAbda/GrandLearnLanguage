/**
 * Caméra 3e personne orbitale : souris (pointer lock) / stick droit, molette pour
 * le zoom, collision avec le décor par raycast Rapier (la caméra se rapproche au
 * lieu de traverser les murs). Mode « dialogue » : cadrage cinématique par-dessus
 * l'épaule entre le joueur et le PNJ.
 */
import * as THREE from 'three';
import { physics } from '../core/Physics';
import type { Input } from '../core/Input';
import type RAPIER from '@dimforge/rapier3d-compat';
import { getState } from '../state/store';

export class ThirdPersonCamera {
  yaw = Math.PI;
  pitch = 0.28;
  distance = 4.6;
  private current = new THREE.Vector3();
  private look = new THREE.Vector3();
  private dialogue: { a: THREE.Vector3; b: THREE.Vector3 } | null = null;
  private photo = false;
  /** Secousse (klaxon, confettis). */
  private shake = 0;

  constructor(private camera: THREE.PerspectiveCamera, private exclude?: RAPIER.Collider) {}

  setExclude(c: RAPIER.Collider): void { this.exclude = c; }

  /** Cadrage dialogue : a = joueur, b = PNJ (positions des pieds). */
  setDialogue(a: THREE.Vector3 | null, b?: THREE.Vector3): void {
    this.dialogue = a && b ? { a: a.clone(), b: b.clone() } : null;
  }
  setPhotoMode(on: boolean): void { this.photo = on; }
  addShake(v: number): void { this.shake = Math.min(1, this.shake + v); }

  snapBehind(yaw: number): void { this.yaw = yaw + Math.PI; }

  update(dt: number, input: Input, target: THREE.Vector3): void {
    const s = getState().settings;
    const sens = 0.0024 * s.mouseSensitivity;
    if (!this.dialogue) {
      this.yaw -= input.mouseDX * sens;
      this.pitch += input.mouseDY * sens * (s.invertY ? -1 : 1);
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.35, 1.2);
      this.distance = THREE.MathUtils.clamp(this.distance + input.wheel * 0.5, 2.2, this.photo ? 14 : 9);
    }

    let desired: THREE.Vector3;
    let lookAt: THREE.Vector3;
    if (this.dialogue) {
      // par-dessus l'épaule du joueur, PNJ cadré au tiers
      const { a, b } = this.dialogue;
      const ab = b.clone().sub(a).setY(0);
      const len = Math.max(0.5, ab.length());
      ab.normalize();
      const side = new THREE.Vector3(ab.z, 0, -ab.x);
      desired = a.clone().addScaledVector(ab, -1.6).addScaledVector(side, 0.9).setY(a.y + 1.85);
      lookAt = a.clone().addScaledVector(ab, len * 0.75).setY(b.y + 1.45);
    } else {
      const head = target.clone().setY(target.y + 1.55);
      const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
      // collision : on recule la caméra jusqu'au premier obstacle
      let dist = this.distance;
      if (physics.ready) {
        const hit = physics.rayDistance(head, dir, this.distance + 0.3, this.exclude);
        dist = Math.min(this.distance, Math.max(0.6, hit - 0.3));
      }
      desired = head.clone().addScaledVector(dir, dist);
      // épaule droite (léger décalage) pour dégager la vue
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      desired.addScaledVector(right, -0.35 * (dist / this.distance));
      lookAt = head.clone().addScaledVector(right, -0.35);
      desired.y = Math.max(desired.y, 0.4);
    }

    const k = 1 - Math.exp(-dt * (this.dialogue ? 4 : 14));
    if (this.current.lengthSq() === 0) { this.current.copy(desired); this.look.copy(lookAt); }
    this.current.lerp(desired, k);
    this.look.lerp(lookAt, k);
    this.camera.position.copy(this.current);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2);
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.15;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.15;
    }
    this.camera.lookAt(this.look);
  }

  /** Lacet utilisé pour orienter le déplacement du joueur (caméra -> avant). */
  get moveYaw(): number { return this.yaw; }
}
