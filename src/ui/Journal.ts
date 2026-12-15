/**
 * Journal (J) : quêtes actives (étapes, quête suivie), terminées, et historique
 * des conversations (relisibles avec traduction).
 */
import { Modal } from './Modal';
import { h, clear } from './dom';
import { QUESTS, QUEST_BY_ID } from '../data/quests';
import { NPC_BY_ID } from '../data/npcs';
import { getState } from '../state/store';
import { quests } from '../quests/QuestEngine';
import { arDisplay } from '../language/display';

type Tab = 'active' | 'done' | 'log';

export class Journal {
  modal: Modal;
  private tab: Tab = 'active';

  constructor(parent: HTMLElement) {
    this.modal = new Modal(parent, 'Journal', 'الكرّاس');
  }

  open(): void { this.render(); this.modal.open(); }

  private render(): void {
    this.modal.setTabs([{ id: 'active', label: 'En cours' }, { id: 'done', label: 'Terminées' }, { id: 'log', label: 'Conversations' }], this.tab, (id) => { this.tab = id as Tab; this.render(); });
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
      clear(b, s.dialogueLog.length ? null : h('p', {}, 'Tes conversations apparaîtront ici.'),
        ...s.dialogueLog.map((e) => h('div', { class: 'quest' },
          h('h3', {}, NPC_BY_ID[e.npcId]?.name ?? e.npcId, h('span', { class: 'fr', style: 'font-size:.75em;margin-left:8px' }, `Jour ${Math.floor(e.t / 1440) + 1}`)),
          ...e.lines.map((l) => h('div', { style: `padding:3px 0;${l.who === 'player' ? 'text-align:right;color:#bfe7ff' : ''}` },
            h('div', { class: 'ar', style: 'font-size:1.15em' }, arDisplay(l)),
            l.tr ? h('div', { class: 'tr', style: 'font-size:.85em' }, l.tr) : null,
            l.fr ? h('div', { class: 'fr', style: 'font-size:.85em' }, l.fr) : null)))));
    }
  }
}
