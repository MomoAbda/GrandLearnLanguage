/**
 * Joueur : personnage sans visage (lunettes choisies au créateur) piloté par le
 * contrôleur cinématique de Rapier (glisse le long des murs, monte les trottoirs).
 * Déplacement relatif à la caméra ; Shift pour courir.
 */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { physics } from '../core/Physics';
import type { Input } from '../core/Input';
import { Character } from './CharacterBuilder';
import type { Appearance } from '../data/schemas';
import { getState, setState } from '../state/store';

const WALK = 2.0;
const RUN = 5.2;
const HALF_H = 0.55;
const RADIUS = 0.3;
const CENTER_Y = HALF_H + RADIUS; // centre de la capsule au-dessus du sol

export class Player {
  character: Character;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  private controller: RAPIER.KinematicCharacterController;
  private vy = 0;
  private yaw = 0;
  speed = 0;
  /** Bloqué (dialogue, menus, transitions). */
  frozen = false;
  /** Position monde des pieds. */
  get position(): THREE.Vector3 { return this.character.root.position; }

  constructor(private scene: THREE.Scene, appearance: Appearance) {
    this.character = new Character(appearance, { shadows: true });
    scene.add(this.character.root);
    const R = physics.R;
    this.body = physics.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, CENTER_Y, 0));
    this.collider = physics.world.createCollider(R.ColliderDesc.capsule(HALF_H, RADIUS), this.body);
    this.controller = physics.world.createCharacterController(0.04);
    this.controller.enableAutostep(0.35, 0.2, true);
    this.controller.enableSnapToGround(0.4);
    this.controller.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.controller.setApplyImpulsesToDynamicBodies(false);
  }

  /** Change l'apparence (créateur de personnage). */
  setAppearance(a: Appearance): void {
    const pos = this.character.root.position.clone();
    const rot = this.character.root.rotation.y;
    this.scene.remove(this.character.root);
    this.character = new Character(a, { shadows: true });
    this.character.root.position.copy(pos);
    this.character.root.rotation.y = rot;
    this.scene.add(this.character.root);
  }

  teleport(p: THREE.Vector3, yaw?: number): void {
    this.body.setTranslation({ x: p.x, y: p.y + CENTER_Y, z: p.z }, true);
    this.body.setNextKinematicTranslation({ x: p.x, y: p.y + CENTER_Y, z: p.z });
    this.character.root.position.copy(p);
    if (yaw !== undefined) { this.yaw = yaw; this.character.root.rotation.y = yaw; }
    this.vy = 0;
  }

  faceTowards(target: THREE.Vector3): void {
    const d = target.clone().sub(this.position);
    this.yaw = Math.atan2(d.x, d.z);
  }

  update(dt: number, input: Input, cameraYaw: number): void {
    const axis = this.frozen ? { x: 0, y: 0 } : input.moveAxis();
    const mag = Math.min(1, Math.hypot(axis.x, axis.y));
    const running = input.isHeld('run') && mag > 0.1;
    const target = mag > 0.05 ? (running ? RUN : WALK + (RUN - WALK) * 0.15 * mag) * mag : 0;
    this.speed = THREE.MathUtils.damp(this.speed, target, 10, dt);

    // direction relative à la caméra (caméra derrière le joueur, regarde vers -z local)
    const fwd = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const dir = fwd.multiplyScalar(axis.y).add(right.multiplyScalar(axis.x));
    if (dir.lengthSq() > 0.0001) {
      dir.normalize();
      const want = Math.atan2(dir.x, dir.z);
      let diff = want - this.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.yaw += diff * Math.min(1, dt * 12);
    }
    const moveDir = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));

    this.vy = this.controller.computedGrounded() ? -1 : this.vy - 20 * dt;
    const desired = { x: moveDir.x * this.speed * dt, y: this.vy * dt, z: moveDir.z * this.speed * dt };
    this.controller.computeColliderMovement(this.collider, desired);
    const m = this.controller.computedMovement();
    const t = this.body.translation();
    const nx = t.x + m.x, ny = Math.max(CENTER_Y - 0.05, t.y + m.y), nz = t.z + m.z;
    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.character.root.position.set(nx, ny - CENTER_Y, nz);
    this.character.root.rotation.y = this.yaw;

    // animation de locomotion (ne remplace pas une animation de geste en cours)
    const c = this.character;
    if (!this.frozen || c.anim === 'walk' || c.anim === 'run') {
      if (this.speed > 3.4) c.play('run', 0.2, this.speed / RUN);
      else if (this.speed > 0.25) c.play('walk', 0.2, Math.max(0.6, this.speed / 1.9));
      else if (c.anim === 'walk' || c.anim === 'run') c.play('idle', 0.3);
    }
    c.update(dt);

    const pos = getState().position;
    if (Math.abs(pos.x - nx) + Math.abs(pos.z - nz) > 0.5 || Math.abs(pos.yaw - this.yaw) > 0.3) {
      setState((s) => ({ position: { ...s.position, x: nx, y: 0, z: nz, yaw: this.yaw } }));
    }
  }
}
