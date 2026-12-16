/**
 * Règles de progression : XP, niveau, argent, inventaire, amitié,
 * compétences linguistiques, série de jours, combos et SRS (boîtes de Leitner).
 */
import { bus } from '../core/EventBus';
import { getState, setState, XP_PER_LEVEL, type SrsCard, type Cefr, type DayActivity } from './store';
import { getPack, vocabById } from '../language/registry';
import { ITEM_BY_ID } from '../data/items';
import { phraseOfDay } from '../language/phrases';
import { scorePronunciation } from '../speech/Pronunciation';

/** Intervalles SRS en minutes de jeu par boîte (≈ 1 journée de jeu = 24 min réelles). */
const SRS_INTERVALS = [0, 60, 240, 720, 1440, 4320];

/** Date locale du jour réel (AAAA-MM-JJ). */
export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Ajoute à l'activité du jour réel (tableau de progrès) ; on garde 90 jours. */
export function trackActivity(delta: Partial<DayActivity>): void {
  const key = todayKey();
  setState((s) => {
    const cur = s.activity[key] ?? { xp: 0, reviews: 0, talk: 0 };
    const next = { ...s.activity, [key]: { xp: cur.xp + (delta.xp ?? 0), reviews: cur.reviews + (delta.reviews ?? 0), talk: cur.talk + (delta.talk ?? 0) } };
    const keys = Object.keys(next).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - 90))) delete next[k];
    return { activity: next };
  });
}

export function addXp(amount: number, reason?: string): void {
  if (amount <= 0) return;
  trackActivity({ xp: amount });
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

export type Grade = 'again' | 'hard' | 'good';

/**
 * Révision notée (cartes-mémoire, quiz) : « oublié » renvoie en boîte 1 et revient
 * très vite, « hésité » garde la boîte avec un intervalle réduit, « je savais » avance.
 * Un mot jamais vu est ajouté au carnet.
 */
export function reviewWord(wordId: string, grade: Grade): void {
  trackActivity({ reviews: 1 });
  const s = getState();
  const prev = s.vocab[wordId];
  if (!prev) { learnWord(wordId, grade !== 'again', true); return; }
  const now = s.clock;
  let card: SrsCard;
  if (grade === 'good') card = { ...prev, box: Math.min(5, prev.box + 1), due: now + SRS_INTERVALS[Math.min(5, prev.box + 1)], seen: prev.seen + 1, correct: prev.correct + 1 };
  else if (grade === 'hard') { const box = Math.max(1, prev.box); card = { ...prev, box, due: now + Math.max(20, SRS_INTERVALS[box] / 2), seen: prev.seen + 1 }; }
  else card = { ...prev, box: 1, due: now + 10, seen: prev.seen + 1 };
  setState({ vocab: { ...s.vocab, [wordId]: card } });
  if (grade !== 'again') addSkill('vocabulary', 0.3);
}

/** Mots pas encore appris, dans l'ordre du niveau (A1 d'abord) : pour la découverte. */
export function newWords(limit = 5): string[] {
  const { vocab } = getState();
  const order = ['A1', 'A2', 'B1', 'B2', 'C1'];
  return getPack().vocab.filter((v) => !(v.id in vocab)).sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level)).slice(0, limit).map((v) => v.id);
}

/** Révision du matin : mots dus + quelques nouveaux mots (plus si le carnet est presque vide). */
export function dailyQueue(): { due: string[]; fresh: string[] } {
  const due = dueWords(10);
  const known = Object.keys(getState().vocab).length;
  const fresh = newWords(due.length >= 8 ? 2 : known < 20 ? 5 : 3);
  return { due, fresh };
}

/** Termine la révision du jour : bonus d'XP une fois par jour de jeu. */
export function completeDaily(day: number, right: number, total: number): boolean {
  const st = getState().study;
  const first = st.lastDay !== day;
  setState({ study: { ...st, lastDay: day, sessions: st.sessions + (first ? 1 : 0) } });
  if (first) {
    addXp(15 + right * 2, 'Révision du jour');
    if (total && right === total) addSkill('vocabulary', 2);
    if (st.sessions + 1 >= 5) awardBadge('study5', 'Élève assidu·e');
  }
  return first;
}

export function recordQuiz(ok: boolean): void {
  setState((s) => ({ study: { ...s.study, quizRight: s.study.quizRight + (ok ? 1 : 0), quizTotal: s.study.quizTotal + 1 } }));
  addSkill('listening', ok ? 0.4 : 0);
}

export function recordDictation(score: number): void {
  trackActivity({ reviews: 1 });
  const ok = score >= 0.75;
  setState((s) => ({ study: { ...s.study, dictRight: s.study.dictRight + (ok ? 1 : 0), dictTotal: s.study.dictTotal + 1 } }));
  addSkill('listening', ok ? 0.8 : 0.2);
  if (ok) addXp(score >= 0.95 ? 6 : 4, 'Dictée');
}

export function recordOral(score: number): void {
  trackActivity({ reviews: 1 });
  setState((s) => ({ study: { ...s.study, oralCount: s.study.oralCount + 1, oralBest: Math.max(s.study.oralBest, score) } }));
  addSkill('pronunciation', score * 1.2);
  addSkill('speaking', score * 0.6);
  if (score >= 0.7) addXp(score >= 0.9 ? 6 : 4, 'Prononciation');
  if (score >= 0.9) awardBadge('oral90', 'Accent du quartier');
}

/** Voisins qui envoient la phrase du jour, à tour de rôle. */
const PHRASE_SENDERS = ['Khalti Fatiha', 'Ustadha Amina', 'Rachid', 'Yacine', 'Nadia', 'El Hadj Moussa', 'Sofiane'];

/** Envoie la phrase du jour (message + notification). Une fois par jour de jeu. */
export function deliverPhraseOfDay(day: number): boolean {
  const st = getState().study;
  if (st.phraseDay === day) return false;
  const p = phraseOfDay(day);
  if (!p) return false;
  const from = PHRASE_SENDERS[day % PHRASE_SENDERS.length];
  setState((s) => ({
    study: { ...s.study, phraseDay: day },
    messages: [{ id: `phrase:${day}`, from: `${from} · phrase du jour`, ar: p.line.ar, tr: p.line.tr, fr: `${p.line.fr} (${p.context})`, read: false, t: s.clock }, ...s.messages].slice(0, 60),
  }));
  bus.emit('notify', { text: '💬 Phrase du jour', kind: 'word', sub: `${p.line.ar} — ${p.line.fr.replace(/[.!…]+$/, "")}. Dis-la à quelqu'un aujourd'hui : bonus d'XP !` });
  bus.emit('sfx', { name: 'notify' });
  return true;
}

/** Le joueur a-t-il réutilisé la phrase du jour dans une vraie conversation ? (bonus une fois par jour) */
export function checkPhraseReuse(text: string, day: number): boolean {
  const st = getState().study;
  if (st.phraseDay !== day || st.phraseUsedDay === day) return false;
  const p = phraseOfDay(day);
  if (!p || scorePronunciation(p.line, text, 0.8).score < 0.6) return false;
  setState((s) => ({ study: { ...s.study, phraseUsedDay: day } }));
  addXp(25, 'Phrase du jour réutilisée');
  addSkill('speaking', 2);
  bus.emit('fx:celebrate', { big: false });
  return true;
}

/** Quiz du comparateur darija ↔ arabe standard. */
export function recordCompare(ok: boolean): void {
  trackActivity({ reviews: 1 });
  setState((s) => ({ study: { ...s.study, cmpRight: s.study.cmpRight + (ok ? 1 : 0), cmpTotal: s.study.cmpTotal + 1 } }));
  addSkill('vocabulary', ok ? 0.5 : 0.1);
  if (ok) addXp(3, 'Comparateur');
  if (getState().study.cmpRight >= 30) awardBadge('bilingue', 'Bilingue : 30 équivalences trouvées');
}

/** Petit test d'une fiche de grammaire réussi : XP la première fois, badge quand tout est fait. */
export function passGrammar(id: string, total: number): boolean {
  const st = getState().study;
  if (st.grammar.includes(id)) return false;
  setState({ study: { ...st, grammar: [...st.grammar, id] } });
  addXp(20, 'Fiche de grammaire');
  addSkill('speaking', 1);
  if (st.grammar.length + 1 >= total) awardBadge('grammar', 'Grammairien·ne du quartier');
  return true;
}

export function masterLetter(ch: string): void {
  const st = getState().study;
  if (st.letters.includes(ch)) return;
  setState({ study: { ...st, letters: [...st.letters, ch] } });
  if (st.letters.length + 1 >= 28) awardBadge('alphabet', 'Alphabet maîtrisé');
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
