/**
 * Moteur de quêtes data-driven : c'est le MOTEUR (et non le LLM) qui décide de la
 * progression, à partir des événements de jeu (intention comprise, achat,
 * livraison, lieu atteint, animal trouvé, trajet, marchandage).
 * Gère déblocages, quêtes quotidiennes à fenêtre horaire, défi « sans aide »,
 * récompenses, répliques de réussite, marqueurs de PNJ et cible GPS.
 */
import { QUESTS, QUEST_BY_ID } from '../data/quests';
import type { Intent, Quest, QuestStep } from '../data/schemas';
import { bus } from '../core/EventBus';
import { getState, setState, gameDay, gameHour } from '../state/store';
import { addItem, addMoney, addXp, adjustFriendship, awardBadge, hasItem, learnWord, removeItem, pushPhoneMessage } from '../state/progression';
import { getPack } from '../language/registry';

/** Équivalences tolérantes : une étape « yes » est aussi validée par « ana jdid » (présentation). */
const EQUIV: Partial<Record<Intent, Intent[]>> = {
  yes: ['yes', 'introduce_self'],
  introduce_self: ['introduce_self'],
  ask_direction: ['ask_direction', 'ask_new'],
  car_problem: ['car_problem'],
  open_account: ['open_account'],
  symptoms: ['symptoms'],
};

export const PHONE_ON_START: Record<string, [string, string]> = {
  premier_matin: ['welcome', 'Khalti Fatiha'],
  le_marche: ['market', 'Khalti Fatiha'],
  puce_telephone: ['sim', 'Khalti Fatiha'],
  inscription_ecole: ['school', 'École Ennour'],
  chat_mimi: ['cat', 'Khalti Fatiha'],
  taxi_front_de_mer: ['friend', 'Kader'],
};

export class QuestEngine {
  /** Quête suivie (GPS + objectif affiché). */
  tracked: string | null = null;

  constructor() {
    bus.on('dialogue:intent', ({ npcId, intent }) => this.check((c) => c.event === 'intent' && c.npc === npcId && (EQUIV[c.intent] ?? [c.intent]).includes(intent)));
    bus.on('dialogue:open', ({ npcId }) => this.check((c) => c.event === 'talk' && c.npc === npcId));
    bus.on('item:bought', ({ npcId, item, noHelp }) => this.check((c, q) => c.event === 'buy' && c.npc === npcId && c.item === item && hasItem(item, c.qty) && (q.type !== 'challenge' || !!noHelp)));
    bus.on('item:given', ({ npcId, item }) => this.check((c) => c.event === 'deliver' && c.npc === npcId && c.item === item));
    bus.on('location:enter', ({ locationId }) => this.check((c) => c.event === 'location' && c.location === locationId));
    bus.on('find', ({ target }) => this.check((c) => c.event === 'find' && c.target === target));
    bus.on('ride', ({ target }) => this.check((c) => c.event === 'ride' && c.target === target));
    bus.on('haggle:success', ({ npcId }) => this.check((c) => c.event === 'haggle' && c.npc === npcId));
    bus.on('time:hour', () => this.refreshDailies());
  }

  /** Démarrage d'une nouvelle partie. */
  init(): void {
    const s = getState();
    if (!s.quests.completed.length && !Object.keys(s.quests.active).length) this.start('premier_matin');
    this.tracked = Object.keys(getState().quests.active).find((id) => getState().quests.flags[`tracked:${id}`]) ?? this.defaultTracked();
    this.refreshDailies();
    bus.emit('waypoint:changed', {});
  }

  private defaultTracked(): string | null {
    const active = Object.keys(getState().quests.active);
    const order = QUESTS.map((q) => q.id);
    return active.sort((a, b) => order.indexOf(a) - order.indexOf(b))[0] ?? null;
  }

  track(id: string): void {
    if (!(id in getState().quests.active)) return;
    const flags = { ...getState().quests.flags };
    for (const k of Object.keys(flags)) if (k.startsWith('tracked:')) delete flags[k];
    flags[`tracked:${id}`] = true;
    setState((s) => ({ quests: { ...s.quests, flags } }));
    this.tracked = id;
    bus.emit('waypoint:changed', {});
  }

  isAvailable(q: Quest): boolean {
    const s = getState().quests;
    if (q.id in s.active) return false;
    if (q.type === 'daily') {
      if (s.flags[`daily:${q.id}:${gameDay()}`]) return false;
    } else if (s.completed.includes(q.id)) return false;
    return q.requires.every((r) => s.completed.includes(r));
  }

  start(id: string): void {
    const q = QUEST_BY_ID[id];
    if (!q || !this.isAvailable(q)) return;
    if (q.type === 'daily' && q.timeWindow) {
      const h = gameHour();
      if (h < q.timeWindow[0] || h >= q.timeWindow[1]) return;
    }
    setState((s) => ({ quests: { ...s.quests, active: { ...s.quests.active, [id]: 0 } } }));
    bus.emit('quest:started', { questId: id });
    bus.emit('notify', { text: `Nouvelle quête : ${q.titleFr}`, kind: 'quest', sub: q.summaryFr });
    bus.emit('sfx', { name: 'quest' });
    const ph = PHONE_ON_START[id];
    if (ph) pushPhoneMessage(ph[0], ph[1]);
    if (!this.tracked || QUEST_BY_ID[this.tracked]?.type !== 'main' && q.type === 'main') this.track(id);
    else bus.emit('waypoint:changed', {});
  }

  /** Étape courante d'une quête active. */
  currentStep(id: string): QuestStep | null {
    const idx = getState().quests.active[id];
    const q = QUEST_BY_ID[id];
    return idx === undefined || !q ? null : q.steps[idx] ?? null;
  }

  /** Étapes actives qui concernent ce PNJ (pour l'aide contextuelle du dialogue). */
  stepsForNpc(npcId: string): { questId: string; step: QuestStep }[] {
    const out: { questId: string; step: QuestStep }[] = [];
    for (const id of Object.keys(getState().quests.active)) {
      const st = this.currentStep(id);
      if (st && 'npc' in st.completion && st.completion.npc === npcId) out.push({ questId: id, step: st });
    }
    // la quête suivie d'abord
    return out.sort((a, b) => (a.questId === this.tracked ? -1 : b.questId === this.tracked ? 1 : 0));
  }

  /** Livraison attendue par ce PNJ, si le joueur a de quoi la faire. */
  pendingDelivery(npcId: string): { questId: string; item: string; qty: number } | null {
    for (const { questId, step } of this.stepsForNpc(npcId)) {
      const c = step.completion;
      if (c.event === 'deliver' && hasItem(c.item, c.qty)) return { questId, item: c.item, qty: c.qty };
    }
    return null;
  }

  /** Remet les objets au PNJ et valide l'étape. */
  deliver(npcId: string): boolean {
    const d = this.pendingDelivery(npcId);
    if (!d) return false;
    removeItem(d.item, d.qty);
    bus.emit('item:given', { npcId, item: d.item, qty: d.qty });
    return true;
  }

  private check(match: (c: QuestStep['completion'], q: Quest) => boolean): void {
    for (const id of Object.keys(getState().quests.active)) {
      const q = QUEST_BY_ID[id];
      const step = this.currentStep(id);
      if (q && step && match(step.completion, q)) this.advance(id);
    }
  }

  private advance(id: string): void {
    const q = QUEST_BY_ID[id];
    const idx = getState().quests.active[id];
    const step = q.steps[idx];
    const npc = 'npc' in step.completion ? step.completion.npc : null;
    if (step.successLine) bus.emit('quest:line', { questId: id, npcId: npc, key: `${id}.${step.successLine}` });
    bus.emit('quest:step', { questId: id, stepIndex: idx });
    if (idx + 1 >= q.steps.length) { this.complete(id); return; }
    setState((s) => ({ quests: { ...s.quests, active: { ...s.quests.active, [id]: idx + 1 } } }));
    bus.emit('notify', { text: '✔ Objectif atteint', kind: 'quest', sub: q.steps[idx + 1].objectiveFr });
    bus.emit('sfx', { name: 'success' });
    addXp(15, q.titleFr);
    bus.emit('waypoint:changed', {});
  }

  private complete(id: string): void {
    const q = QUEST_BY_ID[id];
    setState((s) => {
      const active = { ...s.quests.active };
      delete active[id];
      const flags = { ...s.quests.flags };
      delete flags[`tracked:${id}`];
      if (q.type === 'daily') flags[`daily:${id}:${gameDay()}`] = true;
      const completed = q.type === 'daily' ? s.quests.completed : [...s.quests.completed, id];
      return { quests: { active, completed, flags } };
    });
    bus.emit('quest:completed', { questId: id });
    bus.emit('notify', { text: `🏆 Quête terminée : ${q.titleFr}`, kind: 'quest' });
    bus.emit('sfx', { name: 'quest' });
    bus.emit('fx:celebrate', { big: q.type === 'main' });
    // récompenses
    addXp(q.rewards.xp, q.titleFr);
    if (q.rewards.money) addMoney(q.rewards.money);
    for (const w of q.rewards.words) learnWord(w, true);
    for (const [npc, v] of Object.entries(q.rewards.friendship)) adjustFriendship(npc, v);
    for (const it of q.rewards.items) addItem(it.item, it.qty);
    const done = getState().quests.completed.length;
    if (done === 1) awardBadge('first_quest', 'Premier pas dans la Casbah');
    if (done === 5) awardBadge('five_quests', 'Enfant du quartier');
    if (id === 'commande_sans_aide') awardBadge('no_help', 'Sans les petites roues');
    // déblocages
    if (this.tracked === id) this.tracked = null;
    for (const u of q.unlocks) this.start(u);
    // quêtes débloquées plus tard (prérequis multiples)
    for (const other of QUESTS) if (other.type !== 'daily' && other.requires.includes(id)) this.start(other.id);
    if (!this.tracked) this.tracked = this.defaultTracked();
    bus.emit('waypoint:changed', {});
  }

  /** Démarre / expire les quêtes quotidiennes selon l'heure. */
  private refreshDailies(): void {
    const h = gameHour();
    for (const q of QUESTS) {
      if (q.type !== 'daily' || !q.timeWindow) continue;
      const inWin = h >= q.timeWindow[0] && h < q.timeWindow[1];
      const active = q.id in getState().quests.active;
      if (inWin && !active) this.start(q.id);
      if (!inWin && active) {
        setState((s) => { const a = { ...s.quests.active }; delete a[q.id]; return { quests: { ...s.quests, active: a } }; });
        bus.emit('notify', { text: `⏰ Trop tard pour « ${q.titleFr} »`, kind: 'warn', sub: 'Elle reviendra demain matin.' });
        if (this.tracked === q.id) { this.tracked = this.defaultTracked(); bus.emit('waypoint:changed', {}); }
      }
    }
  }

  /** Cible de l'étape suivie (id de PNJ, de lieu ou d'animal). */
  trackedTarget(): { questId: string; target: string; objective: string } | null {
    if (!this.tracked) return null;
    const st = this.currentStep(this.tracked);
    return st ? { questId: this.tracked, target: st.waypoint, objective: st.objectiveFr } : null;
  }

  /** Marqueurs au-dessus des PNJ : « ! » si le PNJ attend le joueur, « ? » sinon. */
  markerFor(npcId: string): 'quest' | 'progress' | null {
    const steps = this.stepsForNpc(npcId);
    if (!steps.length) return null;
    return steps.some((s) => s.step.npcInitiates || s.step.completion.event === 'deliver') ? 'quest' : 'progress';
  }

  /** Réplique d'ouverture d'un PNJ qui prend l'initiative (étape npcInitiates). */
  openingLine(npcId: string): string | null {
    for (const { questId, step } of this.stepsForNpc(npcId)) {
      if (step.npcInitiates && getPack().quests[`${questId}.offer`]) return `${questId}.offer`;
    }
    return null;
  }

  /** Phrase d'aide de l'étape (pack : « questId.stepId.help »). */
  helpLine(questId: string, stepId: string): string | null {
    const k = `${questId}.${stepId}.help`;
    return getPack().quests[k] ? k : null;
  }
}

export const quests = new QuestEngine();
