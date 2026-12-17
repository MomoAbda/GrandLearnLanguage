/**
 * Journal (J) : quêtes actives (étapes, quête suivie), terminées, et conversations
 * à réécouter, relire avec la traduction et rejouer (voir Replay.ts).
 */
import { Modal } from './Modal';
import { h, clear } from './dom';
import { QUESTS, QUEST_BY_ID } from '../data/quests';
import { getState } from '../state/store';
import { quests } from '../quests/QuestEngine';
import { Replay } from './Replay';

type Tab = 'active' | 'done' | 'log';

export class Journal {
  modal: Modal;
  private tab: Tab = 'active';

  private replay = new Replay(() => this.render());

  constructor(parent: HTMLElement) {
    this.modal = new Modal(parent, 'Journal', 'الكرّاس');
    this.modal.onClose = () => this.replay.stop();
    // « Rejouer mon rôle » : micro au clavier (Espace maintenu)
    window.addEventListener('keydown', (e) => { if (this.modal.isOpen && this.tab === 'log') this.replay.keyDown?.(e); });
    window.addEventListener('keyup', (e) => { if (this.modal.isOpen && this.tab === 'log') this.replay.keyUp?.(e); });
  }

  open(): void { this.render(); this.modal.open(); }


  private render(): void {
    this.modal.setTabs([{ id: 'active', label: 'En cours' }, { id: 'done', label: 'Terminées' }, { id: 'log', label: '🎧 Conversations' }], this.tab, (id) => { this.tab = id as Tab; this.replay.reset(); this.render(); });
    const s = getState();
    const b = this.modal.body;
    if (this.tab === 'active') {
      const ids = Object.keys(s.quests.active);
      clear(b, ids.length ? null : h('p', {}, 'Aucune quête en cours. Promène-toi et parle aux habitants !'),
        ...ids.map((id) => {
          const q = QUEST_BY_ID[id];
          const cur = s.quests.active[id];
          const tracked = quests.tracked === id;
          return h('div', { class: `quest${tracked ? ' tracked' : ''}` },
            h('h3', {}, q.titleFr, h('span', { class: 'badge' }, q.type === 'main' ? 'Principale' : q.type === 'daily' ? 'Quotidienne' : q.type === 'challenge' ? 'Défi' : 'Secondaire'), h('span', { class: 'badge', style: 'background:var(--teal)' }, q.level)),
            h('div', { class: 'fr', style: 'margin-bottom:6px' }, q.summaryFr),
            ...q.steps.map((st, i) => h('div', { class: `step${i < cur ? ' ok' : i === cur ? ' cur' : ''}` }, `${i < cur ? '✔' : i === cur ? '➤' : '•'} ${st.objectiveFr}`)),
            h('div', { style: 'margin-top:8px;display:flex;gap:8px' },
              tracked ? h('span', { class: 'fr' }, '📍 Suivie par le GPS') : h('button', { class: 'btn small gold', onclick: () => { quests.track(id); this.render(); } }, 'Suivre'),
              h('span', { class: 'fr', style: 'margin-left:auto' }, `Récompense : ${q.rewards.xp} XP${q.rewards.money ? ` · ${q.rewards.money} DA` : ''}${q.rewards.words.length ? ` · ${q.rewards.words.length} mots` : ''}`)));
        }));
    } else if (this.tab === 'done') {
      const done = QUESTS.filter((q) => s.quests.completed.includes(q.id));
      const locked = QUESTS.filter((q) => !s.quests.completed.includes(q.id) && !(q.id in s.quests.active) && q.type !== 'daily');
      clear(b,
        ...done.map((q) => h('div', { class: 'quest done' }, h('h3', {}, '✔ ', q.titleFr), h('div', { class: 'fr' }, q.summaryFr))),
        locked.length ? h('h3', { style: 'opacity:.7' }, 'À débloquer') : null,
        ...locked.map((q) => h('div', { class: 'quest', style: 'opacity:.5' }, h('h3', {}, '🔒 ', q.titleFr), h('div', { class: 'fr' }, `Nécessite : ${q.requires.map((r) => QUEST_BY_ID[r]?.titleFr ?? r).join(', ')}`))));
    } else {
      this.replay.render(b);
    }
  }
}
