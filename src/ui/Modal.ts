/**
 * Fenêtre modale générique (carte, journal, téléphone, inventaire, pause).
 */
import { h, clear } from './dom';
import { bus } from '../core/EventBus';

export class Modal {
  bg: HTMLElement;
  box: HTMLElement;
  body: HTMLElement;
  tabsEl: HTMLElement;
  private titleEl = h('h2');
  private arEl = h('span', { class: 'ar' });
  isOpen = false;
  onClose: (() => void) | null = null;

  constructor(parent: HTMLElement, title: string, titleAr = '') {
    this.body = h('div', { class: 'modal-body' });
    this.tabsEl = h('div', { class: 'tabs' });
    this.titleEl.textContent = title;
    this.arEl.textContent = titleAr;
    this.box = h('div', { class: 'modal panel zellige-border' },
      h('div', { class: 'modal-head' }, this.titleEl, this.arEl, h('button', { class: 'btn small ghost x', onclick: () => this.close() }, 'Fermer ✕')),
      this.tabsEl, this.body);
    this.bg = h('div', { class: 'modal-bg hidden' }, this.box);
    this.bg.addEventListener('mousedown', (e) => { if (e.target === this.bg) this.close(); });
    parent.append(this.bg);
  }

  setTabs(tabs: { id: string; label: string }[], current: string, onPick: (id: string) => void): void {
    clear(this.tabsEl, ...tabs.map((t) => h('button', { class: `tab${t.id === current ? ' on' : ''}`, onclick: () => onPick(t.id) }, t.label)));
  }

  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.bg.classList.remove('hidden');
    bus.emit('ui:modal', { open: true });
    bus.emit('sfx', { name: 'open' });
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.bg.classList.add('hidden');
    bus.emit('ui:modal', { open: false });
    bus.emit('sfx', { name: 'close' });
    this.onClose?.();
  }

  toggle(): void { if (this.isOpen) this.close(); else this.open(); }
}
