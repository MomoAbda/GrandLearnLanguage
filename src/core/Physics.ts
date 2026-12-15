/**
 * Monde physique Rapier : colliders statiques (bâtiments, props), contrôleur
 * cinématique du joueur, corps cinématiques des véhicules, raycasts caméra.
 */
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export type Rapier = typeof RAPIER;

export class Physics {
  R!: Rapier;
  world!: RAPIER.World;
  ready = false;

  async init(): Promise<void> {
    await RAPIER.init();
    this.R = RAPIER;
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    // sol infini (plan épais)
    const ground = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 0.5, 2000), ground);
    this.ready = true;
  }

  /** Boîte statique (centre, demi-tailles, rotation Y). */
  addBox(center: THREE.Vector3, half: THREE.Vector3, rotY = 0): RAPIER.Collider {
    const body = this.world.createRigidBody(
      this.R.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z)
        .setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY)),
    );
    return this.world.createCollider(this.R.ColliderDesc.cuboid(half.x, half.y, half.z), body);
  }

  addCylinder(center: THREE.Vector3, halfHeight: number, radius: number): RAPIER.Collider {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z));
    return this.world.createCollider(this.R.ColliderDesc.cylinder(halfHeight, radius), body);
  }

  /** Corps cinématique (véhicules, PNJ) piloté par position. */
  addKinematicBox(half: THREE.Vector3): RAPIER.RigidBody {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.kinematicPositionBased());
    this.world.createCollider(this.R.ColliderDesc.cuboid(half.x, half.y, half.z), body);
    return body;
  }

  addKinematicCapsule(halfHeight: number, radius: number): RAPIER.RigidBody {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.kinematicPositionBased());
    this.world.createCollider(this.R.ColliderDesc.capsule(halfHeight, radius), body);
    return body;
  }

  /** Raycast : distance au premier obstacle (ou maxDist). */
  rayDistance(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, exclude?: RAPIER.Collider): number {
    const ray = new this.R.Ray({ x: origin.x, y: origin.y, z: origin.z }, { x: dir.x, y: dir.y, z: dir.z });
    const hit = this.world.castRay(ray, maxDist, true, undefined, undefined, exclude);
    return hit ? hit.timeOfImpact : maxDist;
  }

  step(dt: number): void {
    if (!this.ready) return;
    this.world.timestep = Math.min(dt, 1 / 30);
    this.world.step();
  }
}

export const physics = new Physics();
