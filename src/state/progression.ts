/**
 * Règles de progression : XP, niveau, argent, inventaire, amitié,
 * compétences linguistiques, série de jours, combos et SRS (boîtes de Leitner).
 */
import { bus } from '../core/EventBus';
import { getState, setState, XP_PER_LEVEL, type SrsCard, type Cefr } from './store';
import { getPack, vocabById } from '../language/registry';
import { ITEM_BY_ID } from '../data/items';

/** Intervalles SRS en minutes de jeu par boîte (≈ 1 journée de jeu = 24 min réelles). */
const SRS_INTERVALS = [0, 60, 240, 720, 1440, 4320];

export function addXp(amount: number, reason?: string): void {
  if (amount <= 0) return;
  const s = getState();
  let xp = s.xp + amount;
  let level = s.level;
  while (xp >= XP_PER_LEVEL(level)) { xp -= XP_PER_LEVEL(level); level++; }
  setState({ xp, level });
  bus.emit('notify', { text: `+${amount} XP`, kind: 'xp', sub: reason });
  bus.emit('sfx', { name: 'xp' });
  if (level > s.level) {
    bus.emit('notify', { text: `Niveau ${level} !`, kind: 'quest', sub: 'Nouvelles situations débloquées' });
    bus.emit('sfx', { name: 'quest' });
    updateCefr();
  }
}

function updateCefr(): void {
  const { level } = getState();
  const cefr: Cefr = level >= 16 ? 'C1' : level >= 11 ? 'B2' : level >= 7 ? 'B1' : level >= 4 ? 'A2' : 'A1';
  if (cefr !== getState().cefr) {
    setState({ cefr });
    bus.emit('notify', { text: `Niveau de langue : ${cefr}`, kind: 'quest', sub: 'Les PNJ parlent un peu plus vite et plus riche' });
  }
}

export function addMoney(amount: number): void {
  setState((s) => ({ money: s.money + amount }));
  if (amount !== 0) {
    bus.emit('notify', { text: `${amount > 0 ? '+' : ''}${amount} DA`, kind: 'money' });
    bus.emit('sfx', { name: 'coin' });
  }
}

export function canAfford(amount: number): boolean { return getState().money >= amount; }

export function addItem(item: string, qty = 1): void {
  setState((s) => ({ inventory: { ...s.inventory, [item]: (s.inventory[item] ?? 0) + qty } }));
  const def = ITEM_BY_ID[item];
  const name = getPack().items[item]?.fr ?? item;
  bus.emit('notify', { text: `${def?.icon ?? '📦'} ${name} ×${qty}`, kind: 'info', sub: 'Ajouté à l\'inventaire' });
}

export function removeItem(item: string, qty = 1): boolean {
  const have = getState().inventory[item] ?? 0;
  if (have < qty) return false;
  setState((s) => {
    const inv = { ...s.inventory, [item]: have - qty };
    if (inv[item] <= 0) delete inv[item];
    return { inventory: inv };
  });
  return true;
}

export function hasItem(item: string, qty = 1): boolean { return (getState().inventory[item] ?? 0) >= qty; }

/** Consommer un objet (manger, boire, se soigner). */
export function consume(item: string): boolean {
  const def = ITEM_BY_ID[item];
  if (!def || (!def.hunger && !def.energy)) return false;
  if (!removeItem(item, 1)) return false;
  setState((s) => ({ needs: { hunger: Math.min(100, s.needs.hunger + (def.hunger ?? 0)), energy: Math.min(100, s.needs.energy + (def.energy ?? 0)) } }));
  bus.emit('notify', { text: `${def.icon} Miam !`, kind: 'info', sub: 'Faim et énergie restaurées' });
  return true;
}

export function adjustFriendship(npcId: string, delta: number): void {
  setState((s) => ({ friendship: { ...s.friendship, [npcId]: Math.max(-20, Math.min(100, (s.friendship[npcId] ?? 0) + delta)) } }));
}

export function addSkill(skill: keyof ReturnType<typeof getState>['skills'], delta: number): void {
  setState((s) => ({ skills: { ...s.skills, [skill]: Math.max(0, Math.min(100, s.skills[skill] + delta)) } }));
}

/** Apprentissage / révision d'un mot (SRS). `correct` = réutilisé avec succès. */
export function learnWord(wordId: string, correct = true, silent = false): void {
  const entry = vocabById(wordId);
  if (!entry) return;
  const s = getState();
  const now = s.clock;
  const prev: SrsCard | undefined = s.vocab[wordId];
  let card: SrsCard;
  if (!prev) {
    card = { box: 1, due: now + SRS_INTERVALS[1], seen: 1, correct: correct ? 1 : 0, learnedAt: now };
    if (!silent) {
      bus.emit('notify', { text: `Nouveau mot : ${entry.ar} (${entry.tr})`, kind: 'word', sub: entry.fr });
      bus.emit('sfx', { name: 'word' });
      bus.emit('word:learned', { wordId });
    }
    addSkill('vocabulary', 1);
  } else {
    const box = correct ? Math.min(5, prev.box + 1) : 1;
    card = { ...prev, box, due: now + SRS_INTERVALS[box], seen: prev.seen + 1, correct: prev.correct + (correct ? 1 : 0) };
  }
  setState({ vocab: { ...s.vocab, [wordId]: card } });
}

/** Mots dont la révision est due (le moteur les fait réutiliser par les PNJ et les panneaux). */
export function dueWords(limit = 10): string[] {
  const { vocab, clock } = getState();
  return Object.entries(vocab).filter(([, c]) => c.due <= clock).sort((a, b) => a[1].due - b[1].due).slice(0, limit).map(([id]) => id);
}

/** Détecte les mots du glossaire présents dans un texte (pour l'auto-alimentation du carnet). */
export function wordsInText(text: string): string[] {
  const pack = getPack();
  const found: string[] = [];
  const plain = text.replace(/[ً-ٰٟ]/g, '');
  for (const v of pack.vocab) {
    const forms = v.ar.split('/').map((f) => f.trim()).filter((f) => f.length >= 2);
    if (forms.some((f) => plain.includes(f))) found.push(v.id);
  }
  return found;
}

export function registerCombo(success: boolean): number {
  const s = getState();
  const combo = success ? s.combo + 1 : 0;
  setState({ combo, bestCombo: Math.max(s.bestCombo, combo) });
  if (success && combo >= 3 && combo % 3 === 0) {
    bus.emit('notify', { text: `Combo ×${combo} !`, kind: 'xp', sub: 'Réponses parfaites enchaînées' });
    bus.emit('sfx', { name: 'combo' });
    addXp(5 * (combo / 3), 'Combo');
  }
  return combo;
}

export function awardBadge(id: string, label: string): void {
  const s = getState();
  if (s.badges.includes(id)) return;
  setState({ badges: [...s.badges, id] });
  bus.emit('notify', { text: `🏅 Badge : ${label}`, kind: 'quest' });
  bus.emit('sfx', { name: 'quest' });
}

/** Série de jours réels joués (streak). Appelé au lancement. */
export function touchStreak(): void {
  const today = new Date().toISOString().slice(0, 10);
  const { streak } = getState();
  if (streak.lastDate === today) return;
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const count = streak.lastDate === yesterday ? streak.count + 1 : 1;
  setState({ streak: { lastDate: today, count } });
  if (count > 1) bus.emit('notify', { text: `🔥 Série : ${count} jours`, kind: 'quest', sub: 'Reviens demain pour la prolonger !' });
  if (count >= 7) awardBadge('streak7', 'Une semaine en ville');
}

export function pushPhoneMessage(key: string, from: string): void {
  const msg = getPack().phone[key];
  if (!msg) return;
  const s = getState();
  if (s.messages.some((m) => m.id === key)) return;
  setState({ messages: [{ id: key, from, ...msg, read: false, t: s.clock }, ...s.messages] });
  bus.emit('notify', { text: `📱 Message de ${from}`, kind: 'info', sub: msg.ar });
  bus.emit('sfx', { name: 'notify' });
}
