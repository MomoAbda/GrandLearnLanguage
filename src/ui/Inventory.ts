/**
 * Sac (Tab) : objets avec nom en langue cible, consommation (faim/énergie).
 */
import { Modal } from './Modal';
import { h, clear } from './dom';
import { getState } from '../state/store';
import { ITEM_BY_ID } from '../data/items';
import { getPack } from '../language/registry';
import { consume } from '../state/progression';
import { arDisplay } from '../language/display';

export class Inventory {
  modal: Modal;
  constructor(parent: HTMLElement) {
    this.modal = new Modal(parent, 'Sac', 'الصاك');
  }
  open(): void { this.render(); this.modal.open(); }

  private render(): void {
    const s = getState();
    const pack = getPack();
    const entries = Object.entries(s.inventory).filter(([, q]) => q > 0);
    clear(this.modal.body,
      h('p', { class: 'fr' }, `Argent : ${s.money.toLocaleString('fr-FR')} DA · Faim ${Math.round(s.needs.hunger)} % · Énergie ${Math.round(s.needs.energy)} %`),
      entries.length ? null : h('p', {}, 'Ton sac est vide. Va faire des courses !'),
      h('div', { class: 'grid' }, ...entries.map(([id, q]) => {
        const def = ITEM_BY_ID[id];
        const name = pack.items[id];
        const edible = !!(def?.hunger || def?.energy);
        return h('div', { class: 'item' },
          h('div', { class: 'ic' }, def?.icon ?? '📦'),
          h('div', { class: 'ar' }, name ? arDisplay(name) : id),
          h('div', { class: 'tr' }, name?.tr ?? ''),
          h('div', { class: 'fr' }, `${name?.fr ?? id} ×${q}`),
          edible ? h('button', { class: 'btn small gold', style: 'margin-top:6px', onclick: () => { consume(id); this.render(); } }, def?.category === 'drink' ? 'Boire' : 'Manger') : null);
      })));
  }
}
