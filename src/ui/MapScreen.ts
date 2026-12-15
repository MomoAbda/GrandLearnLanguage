/**
 * Écran Carte (M) : plan complet du quartier, lieux cliquables pour poser une
 * destination GPS, ou clic n'importe où sur la carte.
 */
import { Modal } from './Modal';
import { h, clear } from './dom';
import { drawCityMap, WORLD_MIN, WORLD_MAX } from './MapRender';
import { HERO_PLACEMENTS } from '../world/CityLayout';
import { getState } from '../state/store';
import { getPack } from '../language/registry';
import { arDisplay } from '../language/display';

export class MapScreen {
  modal: Modal;
  private canvas = h('canvas', { width: 1200, height: 1100 });
  private legend = h('div', { class: 'map-legend' });
  private getPath: () => { x: number; z: number }[] | null = () => null;

  constructor(parent: HTMLElement, private onPick: (x: number, z: number, label: string) => void) {
    this.modal = new Modal(parent, 'Carte du quartier', 'خريطة الحومة');
    this.modal.body.append(h('div', { class: 'map-wrap' }, this.canvas, this.legend));
    this.canvas.addEventListener('click', (e) => {
      const r = this.canvas.getBoundingClientRect();
      const { cx, cz, scale } = this.view();
      const x = ((e.clientX - r.left) / r.width) * this.canvas.width;
      const y = ((e.clientY - r.top) / r.height) * this.canvas.height;
      const wx = (x - this.canvas.width / 2) / scale + cx;
      const wz = (y - this.canvas.height / 2) / scale + cz;
      this.onPick(wx, wz, 'Point choisi');
      this.draw();
    });
  }

  setPathProvider(fn: () => { x: number; z: number }[] | null): void { this.getPath = fn; }

  private view() {
    const span = WORLD_MAX - WORLD_MIN;
    const scale = Math.min(this.canvas.width, this.canvas.height) / span;
    return { cx: (WORLD_MIN + WORLD_MAX) / 2, cz: (WORLD_MIN + WORLD_MAX) / 2 + 10, scale };
  }

  open(): void {
    const pack = getPack();
    clear(this.legend, h('div', { style: 'font-weight:800;margin-bottom:6px;color:var(--gold)' }, 'Lieux (clic = GPS)'),
      ...HERO_PLACEMENTS.map((p) => h('button', { onclick: () => { this.onPick(p.door.x, p.door.z, p.loc.fr); this.draw(); } },
        h('span', {}, p.loc.icon), h('span', {}, p.loc.fr), h('span', { class: 'ar', style: 'margin-left:auto;opacity:.8' }, arDisplay(pack.locations[p.loc.id])))));
    this.modal.open();
    this.draw();
  }

  draw(): void {
    const s = getState();
    const c = this.canvas.getContext('2d')!;
    const wp = s.waypoint;
    drawCityMap(c, this.canvas.width, this.canvas.height, this.view(), { x: s.position.x, z: s.position.z, yaw: s.position.yaw }, this.getPath(), wp ? { x: wp.x, z: wp.z } : null, { labels: true });
  }
}
