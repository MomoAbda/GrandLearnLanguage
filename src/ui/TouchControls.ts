/**
 * Contrôles tactiles (mobile / tablette) : joystick virtuel, glisser pour la
 * caméra, boutons Interagir / Micro / Carte / Téléphone.
 */
import { h } from './dom';
import type { Input } from '../core/Input';

export function isTouchDevice(): boolean { return matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window; }

export class TouchControls {
  root: HTMLElement;

  constructor(parent: HTMLElement, input: Input) {
    const knob = h('i');
    const joy = h('div', { class: 'joy' }, knob);
    let jid: number | null = null;
    const setKnob = (dx: number, dy: number) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
    joy.addEventListener('pointerdown', (e) => { jid = e.pointerId; joy.setPointerCapture(e.pointerId); });
    joy.addEventListener('pointermove', (e) => {
      if (e.pointerId !== jid) return;
      const r = joy.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy), max = r.width / 2 - 20;
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      setKnob(dx, dy);
      input.virtualMove = { x: dx / max, y: -dy / max };
    });
    const end = () => { jid = null; setKnob(0, 0); input.virtualMove = { x: 0, y: 0 }; };
    joy.addEventListener('pointerup', end);
    joy.addEventListener('pointercancel', end);

    const mic = h('button', {}, '🎙');
    mic.addEventListener('pointerdown', (e) => { e.preventDefault(); input.virtualTalk = true; input.trigger('talk'); });
    const micUp = () => { if (input.virtualTalk) { input.virtualTalk = false; input.release('talk'); } };
    mic.addEventListener('pointerup', micUp);
    mic.addEventListener('pointercancel', micUp);
    const btn = (label: string, fn: () => void) => h('button', { onclick: fn }, label);
    this.root = h('div', { class: 'touch' }, joy, h('div', { class: 'touch-btns' },
      btn('🗺', () => input.trigger('map')), btn('📱', () => input.trigger('phone')), mic, btn('E', () => input.trigger('interact'))));
    parent.append(this.root);

    // glisser sur le canvas = orienter la caméra
    let last: { x: number; y: number; id: number } | null = null;
    const canvas = document.getElementById('game-canvas')!;
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') last = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    canvas.addEventListener('pointermove', (e) => {
      if (!last || e.pointerId !== last.id) return;
      input.mouseDX += (e.clientX - last.x) * 1.5;
      input.mouseDY += (e.clientY - last.y) * 1.5;
      last = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    canvas.addEventListener('pointerup', () => { last = null; });
  }

  setVisible(v: boolean): void { this.root.style.display = v ? '' : 'none'; }
}
