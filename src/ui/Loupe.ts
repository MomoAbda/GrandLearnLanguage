/**
 * Loupe (L) : vise une enseigne, un panneau, un menu ou un graffiti pour en
 * afficher la lecture et la traduction. Les mots du glossaire lus sont ajoutés au carnet.
 */
import * as THREE from 'three';
import { h, clear } from './dom';
import { getPack } from '../language/registry';
import { learnWord, wordsInText, addXp } from '../state/progression';
import { arDisplay } from '../language/display';

export class Loupe {
  active = false;
  private tip = h('div', { class: 'loupe-tip hidden' });
  private cross = h('div', { class: 'crosshair hidden' });
  private ray = new THREE.Raycaster();
  private seen = new Set<string>();
  private acc = 0;

  constructor(parent: HTMLElement, private getTargets: () => { mesh: THREE.Mesh; key: string }[]) {
    parent.append(this.tip, this.cross);
    this.ray.far = 30;
  }

  toggle(): void {
    this.active = !this.active;
    this.cross.classList.toggle('hidden', !this.active);
    if (!this.active) this.tip.classList.add('hidden');
  }

  update(dt: number, camera: THREE.Camera): void {
    if (!this.active) return;
    this.acc += dt;
    if (this.acc < 0.1) return;
    this.acc = 0;
    const targets = this.getTargets().filter((t) => t.mesh.visible && t.mesh.parent?.visible !== false);
    this.ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hits = this.ray.intersectObjects(targets.map((t) => t.mesh), false);
    if (!hits.length) { this.tip.classList.add('hidden'); return; }
    const t = targets.find((x) => x.mesh === hits[0].object);
    const text = t ? getPack().signs[t.key] : undefined;
    if (!t || !text) { this.tip.classList.add('hidden'); return; }
    clear(this.tip, h('div', { class: 'ar' }, arDisplay(text)), h('div', { class: 'tr' }, text.tr), h('div', { class: 'fr' }, text.fr));
    this.tip.style.left = '50%';
    this.tip.style.top = '46%';
    this.tip.classList.remove('hidden');
    if (!this.seen.has(t.key)) {
      this.seen.add(t.key);
      for (const w of wordsInText(text.ar)) learnWord(w, true);
      addXp(3, 'Lecture d\'un panneau');
    }
  }
}
