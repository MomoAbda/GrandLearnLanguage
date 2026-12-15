/**
 * Minimap circulaire orientée selon la caméra, avec horloge de jeu.
 */
import { h } from './dom';
import { drawCityMap } from './MapRender';
import { formatClock, getState } from '../state/store';

export class Minimap {
  root: HTMLElement;
  private canvas = h('canvas', { width: 372, height: 372 });
  private clock = h('div', { class: 'clock' });
  private acc = 0;

  constructor(parent: HTMLElement) {
    this.root = h('div', { class: 'minimap' }, this.canvas, this.clock);
    parent.append(this.root);
  }

  setVisible(v: boolean): void { this.root.style.display = v ? '' : 'none'; }

  update(dt: number, cameraYaw: number, path: { x: number; z: number }[] | null, target: { x: number; z: number } | null): void {
    this.acc += dt;
    if (this.acc < 1 / 15) return;
    this.acc = 0;
    const s = getState();
    const p = s.position;
    const c = this.canvas.getContext('2d')!;
    // carte tournée : le haut de la minimap = direction de la caméra
    drawCityMap(c, 372, 372, { cx: p.x, cz: p.z, scale: 2.2, rotate: cameraYaw + Math.PI }, { x: p.x, z: p.z, yaw: p.yaw }, path, target);
    const ic = s.position.interior;
    this.clock.textContent = `${formatClock()}${ic ? ' · intérieur' : ''}`;
  }
}
