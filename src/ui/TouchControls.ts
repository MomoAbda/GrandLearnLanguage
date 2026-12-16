/**
 * Contrôles tactiles (téléphone / tablette, navigateur web) :
 * - joystick flottant : il apparaît là où le pouce gauche touche l'écran ; poussé à fond = courir ;
 * - glisser ailleurs = orienter la caméra, pincer = zoomer ;
 * - gros bouton d'action contextuel (« Parler — Khalti Fatiha », « Entrer… ») ;
 * - colonne de menus : carte, quêtes, sac, téléphone, réviser, loupe, plein écran.
 */
import { h } from './dom';
import type { Input, Action } from '../core/Input';

export function isTouchDevice(): boolean {
  return matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 || 'ontouchstart' in window;
}

const canFullscreen = () => 'requestFullscreen' in document.documentElement;

/** Plein écran + verrouillage à l'horizontale quand le navigateur le permet (Android). */
export async function goFullscreen(): Promise<void> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.('landscape').catch(() => undefined);
  } catch { /* refusé ou non supporté (iPhone) : on reste en page normale */ }
}

export class TouchControls {
  root: HTMLElement;
  private act = h('button', { class: 'touch-act hidden' });
  private studyBadge = h('b', { class: 'tbadge hidden' });
  private phoneBadge = h('b', { class: 'tbadge hidden' });

  constructor(parent: HTMLElement, input: Input) {
    document.body.classList.add('is-touch');

    // ---------------------------------------------------------------- joystick flottant
    const knob = h('i');
    const base = h('div', { class: 'joy hidden' }, knob);
    const zone = h('div', { class: 'joy-zone' }, base);
    let jid: number | null = null;
    let cx = 0, cy = 0;
    const R = 56;
    zone.addEventListener('pointerdown', (e) => {
      if (jid !== null) return;
      e.preventDefault();
      jid = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      const zr = zone.getBoundingClientRect();
      cx = e.clientX; cy = e.clientY;
      base.style.left = `${cx - zr.left}px`;
      base.style.top = `${cy - zr.top}px`;
      base.classList.remove('hidden');
      knob.style.transform = 'translate(0,0)';
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== jid) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const len = Math.hypot(dx, dy);
      // le joystick suit le pouce s'il dépasse beaucoup le bord (pas besoin de revenir)
      if (len > R * 1.6) { cx += (dx / len) * (len - R * 1.6); cy += (dy / len) * (len - R * 1.6); const zr = zone.getBoundingClientRect(); base.style.left = `${cx - zr.left}px`; base.style.top = `${cy - zr.top}px`; dx = e.clientX - cx; dy = e.clientY - cy; }
      const l2 = Math.hypot(dx, dy);
      const k = l2 > R ? R / l2 : 1;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      input.virtualMove = { x: (dx * k) / R, y: (-dy * k) / R };
      input.virtualRun = l2 > R * 0.95;
      knob.classList.toggle('run', input.virtualRun);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== jid) return;
      jid = null;
      base.classList.add('hidden');
      input.virtualMove = { x: 0, y: 0 };
      input.virtualRun = false;
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    // ---------------------------------------------------------------- boutons
    const tap = (el: HTMLElement, fn: () => void) => {
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); fn(); });
      const up = () => el.classList.remove('down');
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      return el;
    };
    tap(this.act, () => input.trigger('interact'));
    const menu = (icon: string, label: string, a: Action | (() => void), badge?: HTMLElement) =>
      tap(h('button', { class: 'tmenu', 'aria-label': label }, h('span', {}, icon), h('small', {}, label), badge ?? null), typeof a === 'function' ? a : () => input.trigger(a));
    const side = h('div', { class: 'touch-menu' },
      menu('🗺', 'Carte', 'map'),
      menu('🎯', 'Quêtes', 'journal'),
      menu('🎒', 'Sac', 'inventory'),
      menu('📱', 'Tél.', 'phone', this.phoneBadge),
      menu('🃏', 'Réviser', 'study', this.studyBadge),
      menu('🔍', 'Loupe', 'loupe'),
      canFullscreen() ? menu('⛶', 'Plein écran', () => { if (document.fullscreenElement) void document.exitFullscreen(); else void goFullscreen(); }) : null);

    this.root = h('div', { class: 'touch' }, zone, side, this.act);
    parent.append(this.root);

    // ---------------------------------------------------------------- caméra : glisser / pincer sur la scène
    const canvas = document.getElementById('game-canvas')!;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    canvas.addEventListener('pointermove', (e) => {
      const last = pts.get(e.pointerId);
      if (!last) return;
      if (pts.size >= 2) {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        input.wheel += (pinch - d) / 40;
        pinch = d;
        return;
      }
      input.mouseDX += (e.clientX - last.x) * 1.4;
      input.mouseDY += (e.clientY - last.y) * 1.4;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    const lift = (e: PointerEvent) => { pts.delete(e.pointerId); };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
  }

  /** Bouton d'action : visible seulement quand il y a quelque chose à faire. */
  private actHtml = '';
  setAction(html: string | null): void {
    if (!html) { this.act.classList.add('hidden'); this.actHtml = ''; return; }
    if (this.actHtml !== html) { this.actHtml = html; this.act.innerHTML = `<span class="ico">👆</span><span class="lbl">${html}</span>`; }
    this.act.classList.remove('hidden');
  }

  setBadges(study: number, unread: number): void {
    this.studyBadge.textContent = String(study);
    this.studyBadge.classList.toggle('hidden', !study);
    this.phoneBadge.textContent = String(unread);
    this.phoneBadge.classList.toggle('hidden', !unread);
  }

  setVisible(v: boolean): void { this.root.style.display = v ? '' : 'none'; }
}
