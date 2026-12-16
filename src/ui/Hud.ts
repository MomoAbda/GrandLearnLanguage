/**
 * HUD : argent, XP/niveau, CECRL, série, besoins (faim/énergie), objectif suivi,
 * combo, invite d'interaction contextuelle, notifications empilées, bulles de
 * conversations de rue (sous-titrées), barre de raccourcis.
 */
import * as THREE from 'three';
import { h, clear } from './dom';
import { bus } from '../core/EventBus';
import { getState, store, XP_PER_LEVEL } from '../state/store';
import type { Triple } from '../data/schemas';
import { arDisplay } from '../language/display';

export class Hud {
  root = h('div', { id: 'hud' });
  private money = h('b');
  private level = h('b');
  private cefr = h('b');
  private streak = h('b');
  private xpFill = h('i');
  private hunger = h('i');
  private energy = h('i');
  private objective = h('div', { class: 'objective hidden' });
  private comboEl = h('div', { class: 'combo' });
  private promptEl = h('div', { class: 'prompt hidden' });
  private toasts = h('div', { class: 'toasts' });
  private chatters: { el: HTMLElement; pos: THREE.Vector3; t: number }[] = [];
  private comboTimer = 0;
  private hintBar = h('div', { class: 'hint-bar' });
  private studyChip = h('button', { class: 'study-chip hidden', title: 'Réviser (R)' });
  onStudy: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    const stat = (label: string, el: HTMLElement) => h('div', { class: 'hud-stat' }, el, h('small', {}, label));
    this.root.append(
      h('div', { class: 'hud-top' },
        h('div', { class: 'hud-card' },
          stat('dinars', this.money), stat('niveau', this.level), stat('CECRL', this.cefr), stat('série', this.streak),
          h('div', { style: 'display:flex;flex-direction:column;gap:5px' },
            h('div', { class: 'xpbar', title: 'Expérience' }, this.xpFill),
            h('div', { class: 'needs' },
              h('div', { class: 'need', title: 'Faim (mange : Tab)' }, this.hunger),
              h('div', { class: 'need', title: 'Énergie (café, thé)' }, this.energy)))),
        this.studyChip),
      this.objective, this.comboEl, this.promptEl, this.toasts, this.hintBar,
    );
    this.hintBar.innerHTML = '<span class="key">E</span> parler/entrer · <span class="key">Espace</span> micro · <span class="key">M</span> carte · <span class="key">J</span> journal · <span class="key">Tab</span> sac · <span class="key">P</span> téléphone · <span class="key">L</span> loupe · <span class="key">R</span> réviser · <span class="key">Échap</span> menu';
    this.studyChip.addEventListener('click', () => this.onStudy?.());
    parent.append(this.root);
    store.subscribe(() => this.refresh());
    this.refresh();
    bus.on('notify', (n) => this.toast(n.text, n.kind ?? 'info', n.sub));
    bus.on('chatter', ({ text, x, z }) => this.chatter(text, new THREE.Vector3(x, 2.3, z)));
  }

  private refresh(): void {
    const s = getState();
    this.money.textContent = s.money.toLocaleString('fr-FR');
    this.level.textContent = String(s.level);
    this.cefr.textContent = s.cefr;
    this.streak.textContent = `🔥${s.streak.count}`;
    this.xpFill.style.width = `${Math.min(100, (s.xp / XP_PER_LEVEL(s.level)) * 100)}%`;
    this.hunger.style.width = `${s.needs.hunger}%`;
    this.hunger.style.background = s.needs.hunger < 25 ? 'var(--red)' : 'var(--ok)';
    this.energy.style.width = `${s.needs.energy}%`;
    this.energy.style.background = s.needs.energy < 25 ? 'var(--red)' : 'var(--gold)';
    if (s.combo >= 2) {
      this.comboEl.textContent = `Combo ×${s.combo}`;
      this.comboEl.classList.add('show');
      this.comboTimer = 2.5;
    }
  }

  setObjective(title: string | null, objective?: string, distance?: number): void {
    if (!title) { this.objective.classList.add('hidden'); return; }
    clear(this.objective, 
      h('div', { class: 'q' }, title),
      h('div', { class: 'o' }, objective ?? ''),
      distance !== undefined && distance > 6 ? h('div', { style: 'font-size:.78em;opacity:.7' }, `📍 ${Math.round(distance)} m`) : null,
    );
    this.objective.classList.remove('hidden');
  }

  setPrompt(html: string | null): void {
    if (!html) { this.promptEl.classList.add('hidden'); return; }
    if (this.promptEl.innerHTML !== html) this.promptEl.innerHTML = html;
    this.promptEl.classList.remove('hidden');
  }

  setVisible(v: boolean): void { this.root.style.display = v ? '' : 'none'; }

  /** Pastille « 🃏 N à réviser » (cliquable) ; masquée quand tout est à jour. */
  setStudy(n: number): void {
    const t = `🃏 ${n} à réviser`;
    if (this.studyChip.textContent !== t) this.studyChip.textContent = t;
    this.studyChip.classList.toggle('hidden', n === 0);
  }

  toast(text: string, kind: string, sub?: string): void {
    const el = h('div', { class: `toast ${kind}` }, h('b', {}, text), sub ? h('small', { class: /[؀-ۿ]/.test(sub) ? 'ar' : '' }, sub) : null);
    this.toasts.prepend(el);
    while (this.toasts.children.length > 6) this.toasts.lastElementChild?.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, kind === 'quest' ? 5200 : 3200);
  }

  private chatter(text: Triple, pos: THREE.Vector3): void {
    const s = getState().settings;
    const el = h('div', { class: 'chatter' }, h('div', { class: 'ar' }, arDisplay(text)), s.showTranslit ? h('div', { style: 'font-size:.8em;color:#7a5a2a' }, text.tr) : null, s.helpLevel === 'full' ? h('div', { style: 'font-size:.75em;color:#555' }, text.fr) : null);
    this.root.append(el);
    this.chatters.push({ el, pos, t: 5 });
  }

  update(dt: number, camera: THREE.Camera): void {
    if (this.comboTimer > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) this.comboEl.classList.remove('show'); }
    const v = new THREE.Vector3();
    for (let i = this.chatters.length - 1; i >= 0; i--) {
      const c = this.chatters[i];
      c.t -= dt;
      v.copy(c.pos).project(camera);
      const visible = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      c.el.style.display = visible ? '' : 'none';
      c.el.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
      c.el.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
      c.el.style.opacity = String(Math.min(1, c.t));
      if (c.t <= 0) { c.el.remove(); this.chatters.splice(i, 1); }
    }
  }
}
