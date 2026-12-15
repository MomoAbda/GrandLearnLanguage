/**
 * Visibilité par chunks : chaque bloc de ville est un groupe dont on masque
 * le contenu au-delà de la distance d'affichage (et tout l'extérieur quand on est
 * dans un intérieur). Mise à jour espacée (4 Hz) pour rester gratuite.
 */
import * as THREE from 'three';

export class Chunks {
  private acc = 0;
  private center = new THREE.Vector3();
  constructor(private chunks: THREE.Group[], private outdoorRoot: THREE.Object3D) {
    for (const c of chunks) {
      if (!c.userData.center) {
        const box = new THREE.Box3().setFromObject(c);
        c.userData.center = box.getCenter(new THREE.Vector3());
      }
    }
  }

  update(dt: number, focus: THREE.Vector3, drawDistance: number, indoors: boolean): void {
    this.outdoorRoot.visible = !indoors;
    if (indoors) return;
    this.acc += dt;
    if (this.acc < 0.25) return;
    this.acc = 0;
    const d2 = (drawDistance * 0.85) ** 2;
    for (const c of this.chunks) {
      const cc = c.userData.center as THREE.Vector3;
      this.center.set(cc.x, 0, cc.z);
      c.visible = this.center.distanceToSquared(new THREE.Vector3(focus.x, 0, focus.z)) < d2;
    }
  }
}
