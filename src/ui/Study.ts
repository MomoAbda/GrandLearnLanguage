/**
 * Réviser (R / bouton 🃏) : tout l'apprentissage hors conversation, pensé pour des
 * séances de 2 minutes, au clavier, à la souris ou au doigt.
 * - Révision du jour : mots dus (répétition espacée) + quelques nouveaux mots,
 *   en alternant cartes et quiz, avec un bonus d'XP une fois par jour de jeu.
 * - Cartes-mémoire : écouter, retourner, noter « oublié / hésité / je savais ».
 * - Quiz : écouter (ou lire) un mot et choisir la bonne traduction parmi 4, ou l'inverse.
 * - Dictée et répétition orale (voir Practice.ts), phrase du jour.
 * - Alphabet : les 28 lettres, leurs formes, leur son, les voyelles, et un quiz des lettres.
 */
import { Modal } from './Modal';
import { h, clear } from './dom';
import { getState, gameDay } from '../state/store';
import { getPack } from '../language/registry';
import type { VocabEntry } from '../language/types';
import { dueWords, reviewWord, dailyQueue, completeDaily, recordQuiz, masterLetter, learnWord, type Grade } from '../state/progression';
import { tts } from '../speech/Tts';
import { arDisplay } from '../language/display';
import { LETTERS, EXTRA_LETTERS, HARAKAT, LONG_VOWELS, letterForms, type Letter } from '../language/alphabet';
import { bus } from '../core/EventBus';
import { Practice } from './Practice';
import { Grammar } from './Grammar';
import { Compare } from './Compare';
import { renderDashboard } from './Dashboard';
import { phraseOfDay } from '../language/phrases';

type Tab = 'jour' | 'cartes' | 'quiz' | 'dictee' | 'oral' | 'grammaire' | 'comparer' | 'alphabet' | 'progres';

type QuizMode = 'listen' | 'read' | 'reverse';
interface Question { word: VocabEntry; mode: QuizMode; choices: VocabEntry[]; answered: number | null }

interface SessionItem { id: string; kind: 'new' | 'card' | 'quiz' }
interface Session { items: SessionItem[]; i: number; right: number; revealed: boolean; quiz: Question | null; done: boolean; day: number }

const shuffle = <T>(a: T[]): T[] => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
/** Texte prononcé : les variantes « a / b » sont lues l'une après l'autre. */
const spoken = (v: VocabEntry) => v.ar.replace(/\s*\/\s*/g, '، ');
const arOf = (v: VocabEntry) => arDisplay({ ar: v.arVoc ?? v.ar, tr: v.tr });

export class Study {
  modal: Modal;
  private tab: Tab = 'jour';
  private card: { id: string; revealed: boolean } | null = null;
  private quiz: Question | null = null;
  private quizStreak = 0;
  private session: Session | null = null;
  private letter: Letter | null = null;
  private letterQuiz: { target: Letter; choices: Letter[]; answered: number | null; right: number; n: number } | null = null;

  private practice = new Practice(() => this.render());
  private grammar = new Grammar(() => this.render());
  private compare = new Compare(() => this.render());

  constructor(parent: HTMLElement) {
    this.modal = new Modal(parent, 'Réviser', 'مراجعة');
    this.modal.onClose = () => { this.practice.stop(); };
    // micro de la répétition orale au clavier (Espace maintenu)
    window.addEventListener('keydown', (e) => { if (this.modal.isOpen && this.tab === 'oral') this.practice.keyDown?.(e); });
    window.addEventListener('keyup', (e) => { if (this.modal.isOpen && this.tab === 'oral') this.practice.keyUp?.(e); });
  }

  /** Ouvre la répétition orale sur la phrase du jour. */
  repeatPhraseOfDay(): void {
    const p = phraseOfDay(gameDay());
    if (p) this.practice.setOralPhrase(p);
    this.open('oral');
  }

  /** Nombre d'éléments proposés par la révision du matin (0 si déjà faite aujourd'hui). */
  pending(): number {
    if (getState().study.lastDay === gameDay()) return dueWords(50).length;
    const q = dailyQueue();
    return q.due.length + q.fresh.length;
  }

  open(tab?: Tab): void {
    if (tab) this.tab = tab;
    this.render();
    this.modal.open();
  }

  private render(): void {
    const due = dueWords(50).length;
    this.modal.setTabs([
      { id: 'jour', label: `☀️ Révision du jour${getState().study.lastDay === gameDay() ? ' ✓' : ''}` },
      { id: 'cartes', label: `🃏 Cartes${due ? ` (${due})` : ''}` },
      { id: 'quiz', label: '🎧 Quiz' },
      { id: 'dictee', label: '✍️ Dictée' },
      { id: 'oral', label: '🎙 Répéter' },
      { id: 'grammaire', label: '📘 Grammaire' },
      { id: 'comparer', label: '⚖️ Comparer' },
      { id: 'alphabet', label: 'أ ب ت Alphabet' },
      { id: 'progres', label: '📈 Progrès' },
    ], this.tab, (id) => { this.tab = id as Tab; this.card = null; this.letter = null; this.letterQuiz = null; this.grammar.reset(); this.compare.reset(); this.practice.stop(); this.render(); });
    const b = this.modal.body;
    switch (this.tab) {
      case 'jour': this.daily(b); break;
      case 'cartes': this.cards(b); break;
      case 'quiz': this.quizTab(b); break;
      case 'dictee': this.practice.dictation(b); break;
      case 'oral': this.practice.oralTab(b); break;
      case 'grammaire': this.grammar.render(b); break;
      case 'comparer': this.compare.render(b); break;
      case 'progres': clear(b, renderDashboard()); break;
      case 'alphabet': this.alphabet(b); break;
    }
  }

  private vocab(id: string): VocabEntry | undefined { return getPack().vocab.find((v) => v.id === id); }

  private listenBtn(v: VocabEntry, label = '🔊 Écouter', slow = false): HTMLElement {
    return h('button', { class: 'btn small ghost', onclick: () => void tts.speak(spoken(v), { rate: slow ? 0.7 : 1 }) }, label);
  }

  /** Bloc mot : arabe vocalisé, translittération, traduction (selon réglages). */
  private wordBlock(v: VocabEntry, showFr = true): HTMLElement {
    const s = getState().settings;
    return h('div', { class: 'study-word' },
      h('div', { class: 'ar big' }, arOf(v)),
      s.showTranslit ? h('div', { class: 'tr' }, v.tr) : null,
      showFr ? h('div', { class: 'fr' }, v.fr) : null,
      showFr && v.note ? h('small', { class: 'note' }, v.note) : null);
  }

  // ------------------------------------------------------------------ révision du jour
  private startSession(): void {
    const q = dailyQueue();
    const items: SessionItem[] = [
      ...q.fresh.map((id) => ({ id, kind: 'new' as const })),
      ...shuffle(q.due).map((id, i) => ({ id, kind: (i % 2 ? 'quiz' : 'card') as SessionItem['kind'] })),
    ];
    // les nouveaux mots reviennent en quiz à la fin de la séance pour les fixer
    for (const id of q.fresh) items.push({ id, kind: 'quiz' });
    this.session = { items, i: 0, right: 0, revealed: false, quiz: null, done: false, day: gameDay() };
    this.render();
  }

  private daily(b: HTMLElement): void {
    const st = getState().study;
    const today = gameDay();
    const s = this.session && this.session.day === today ? this.session : null;
    if (!s) {
      const q = dailyQueue();
      const doneToday = st.lastDay === today;
      const pd = st.phraseDay === today ? phraseOfDay(today) : null;
      clear(b,
        pd ? this.practice.phraseCard(pd, st.phraseUsedDay === today, () => this.repeatPhraseOfDay()) : null,
        h('div', { class: 'flash' },
        h('h3', {}, doneToday ? '✅ Révision du jour terminée' : '☀️ Révision du matin'),
        h('p', { class: 'fr' }, doneToday
          ? 'Bravo ! Tu peux refaire une séance pour le plaisir (sans bonus) ou réviser les cartes restantes.'
          : '2 minutes pour garder les mots en tête : les mots à revoir aujourd\'hui, plus quelques nouveaux mots utiles en ville.'),
        h('div', { class: 'study-chips' },
          h('span', { class: 'chip' }, `🔁 ${q.due.length} à revoir`),
          h('span', { class: 'chip' }, `✨ ${q.fresh.length} nouveaux`),
          h('span', { class: 'chip' }, `🔥 ${getState().streak.count} jour(s) de suite`)),
        q.due.length + q.fresh.length
          ? h('button', { class: 'btn gold big-btn', onclick: () => this.startSession() }, doneToday ? 'Refaire une séance' : '▶ Commencer')
          : h('p', { class: 'fr' }, 'Tout est à jour, et tu connais déjà tout le glossaire. Impressionnant !'),
        !doneToday ? h('small', { class: 'fr', style: 'display:block;margin-top:10px' }, `Bonus : +${15} XP et plus, une fois par jour de jeu.`) : null));
      return;
    }
    if (s.done) {
      const total = s.items.filter((x) => x.kind !== 'new').length;
      const first = completeDaily(s.day, s.right, total);
      this.session = null;
      clear(b, h('div', { class: 'flash' },
        h('h3', {}, '🎉 Séance terminée !'),
        h('p', { style: 'font-size:1.3em' }, `${s.right} / ${total} bonnes réponses`),
        h('p', { class: 'fr' }, first ? 'Bonus du jour gagné. Les mots oubliés reviendront plus tôt, les autres s\'espacent.' : 'Les mots oubliés reviendront plus tôt, les autres s\'espacent.'),
        h('button', { class: 'btn teal', onclick: () => this.modal.close() }, 'Retour en ville')));
      bus.emit('sfx', { name: 'quest' });
      return;
    }
    const item = s.items[s.i];
    const v = this.vocab(item.id);
    const next = () => { s.i++; s.revealed = false; s.quiz = null; if (s.i >= s.items.length) s.done = true; this.render(); };
    if (!v) { next(); return; }
    const progress = h('div', { class: 'study-progress' }, h('i', { style: `width:${(s.i / s.items.length) * 100}%` }));
    const counter = h('div', { class: 'fr', style: 'margin-bottom:8px' }, `${s.i + 1} / ${s.items.length}`);

    if (item.kind === 'new') {
      clear(b, progress, h('div', { class: 'flash' }, counter,
        h('div', { class: 'chip new' }, '✨ Nouveau mot'),
        this.wordBlock(v),
        h('div', { class: 'row-center' }, this.listenBtn(v), this.listenBtn(v, '🐢 Lentement', true),
          h('button', { class: 'btn gold', onclick: () => { learnWord(v.id, true, true); next(); } }, 'Je le retiens →'))));
      void tts.speak(spoken(v));
      return;
    }
    if (item.kind === 'card') {
      clear(b, progress, this.flashcard(v, s.revealed, () => { s.revealed = true; this.render(); }, (g) => { if (g === 'good') s.right++; reviewWord(v.id, g); next(); }, counter));
      if (!s.revealed) void tts.speak(spoken(v));
      return;
    }
    if (!s.quiz) s.quiz = this.makeQuestion(v);
    clear(b, progress, this.question(s.quiz, (ok) => { if (ok) s.right++; }, next, counter));
  }

  // ------------------------------------------------------------------ cartes-mémoire
  private flashcard(v: VocabEntry, revealed: boolean, reveal: () => void, grade: (g: Grade) => void, header?: HTMLElement): HTMLElement {
    const s = getState().settings;
    return h('div', { class: 'flash' },
      header ?? null,
      h('div', { class: 'ar big' }, arOf(v)),
      h('div', { class: 'row-center' }, this.listenBtn(v), this.listenBtn(v, '🐢', true)),
      revealed
        ? h('div', {},
          s.showTranslit ? h('div', { class: 'tr', style: 'font-size:1.3em' }, v.tr) : null,
          h('div', { class: 'fr', style: 'font-size:1.2em;margin:6px 0 4px' }, v.fr),
          v.note ? h('small', { class: 'note' }, v.note) : null,
          h('div', { class: 'grade-row' },
            h('button', { class: 'btn terra', onclick: () => grade('again') }, '😵 Oublié'),
            h('button', { class: 'btn', onclick: () => grade('hard') }, '🤔 Hésité'),
            h('button', { class: 'btn gold', onclick: () => grade('good') }, '✅ Je savais')))
        : h('button', { class: 'btn teal big-btn', style: 'margin-top:12px', onclick: reveal }, 'Retourner la carte'));
  }

  private cards(b: HTMLElement): void {
    const due = dueWords(50);
    if (!this.card && due.length) this.card = { id: due[0], revealed: false };
    if (!this.card) {
      const known = Object.keys(getState().vocab).length;
      clear(b, h('div', { class: 'flash' },
        h('h3', {}, '✨ Aucune carte à revoir'),
        h('p', { class: 'fr' }, known
          ? `Tes ${known} mots reviendront selon la répétition espacée. Les habitants les réutiliseront aussi dans leurs phrases.`
          : 'Ton carnet est vide : parle aux habitants, lis les panneaux à la loupe, ou fais la révision du jour pour découvrir des mots.'),
        h('div', { class: 'row-center' },
          h('button', { class: 'btn gold', onclick: () => { this.tab = 'jour'; this.render(); } }, '☀️ Révision du jour'),
          h('button', { class: 'btn', onclick: () => { this.tab = 'quiz'; this.render(); } }, '🎧 Quiz'))));
      return;
    }
    const v = this.vocab(this.card.id);
    if (!v) { this.card = null; this.cards(b); return; }
    const c = this.card;
    clear(b, this.flashcard(v, c.revealed, () => { c.revealed = true; this.render(); }, (g) => { reviewWord(v.id, g); this.card = null; this.render(); },
      h('div', { class: 'fr', style: 'margin-bottom:10px' }, `${due.length} carte(s) à revoir`)));
    if (!c.revealed) void tts.speak(spoken(v));
  }

  // ------------------------------------------------------------------ quiz
  /** Mots du quiz : ceux du carnet, complétés par les premiers mots A1 si le carnet est maigre. */
  private pool(): VocabEntry[] {
    const pack = getPack();
    const vocab = getState().vocab;
    const known = pack.vocab.filter((v) => v.id in vocab);
    if (known.length >= 8) return known;
    return [...known, ...pack.vocab.filter((v) => !(v.id in vocab) && v.level === 'A1').slice(0, 12 - known.length)];
  }

  private makeQuestion(word: VocabEntry): Question {
    const pack = getPack();
    const box = getState().vocab[word.id]?.box ?? 0;
    // débutant : lire avec l'écrit ; plus tard : à l'oreille seulement, ou dans l'autre sens
    const modes: QuizMode[] = box <= 1 ? ['read', 'listen'] : ['listen', 'reverse', 'read'];
    const mode = modes[Math.floor(Math.random() * modes.length)];
    const sameTheme = shuffle(pack.vocab.filter((v) => v.id !== word.id && v.theme === word.theme && v.fr !== word.fr));
    const others = shuffle(pack.vocab.filter((v) => v.id !== word.id && v.theme !== word.theme && v.fr !== word.fr));
    const distractors: VocabEntry[] = [];
    for (const v of [...sameTheme, ...others]) {
      if (distractors.length >= 3) break;
      if (!distractors.some((d) => d.fr === v.fr || d.ar === v.ar)) distractors.push(v);
    }
    return { word, mode, choices: shuffle([word, ...distractors]), answered: null };
  }

  private question(q: Question, onAnswer: (ok: boolean) => void, next: () => void, header?: HTMLElement): HTMLElement {
    const s = getState().settings;
    const v = q.word;
    const prompt = q.mode === 'reverse'
      ? h('div', {}, h('div', { class: 'fr', style: 'font-size:.9em' }, 'Comment dit-on…'), h('div', { class: 'quiz-fr' }, `« ${v.fr} »`))
      : q.mode === 'listen'
        ? h('div', {}, h('div', { class: 'fr', style: 'font-size:.9em' }, 'Écoute et choisis la traduction'),
          h('button', { class: 'btn gold quiz-play', onclick: () => void tts.speak(spoken(v)) }, '🔊'),
          h('button', { class: 'btn small ghost', onclick: () => void tts.speak(spoken(v), { rate: 0.7 }) }, '🐢 Lentement'))
        : h('div', {}, h('div', { class: 'fr', style: 'font-size:.9em' }, 'Que veut dire…'), h('div', { class: 'ar big' }, arOf(v)), s.showTranslit ? h('div', { class: 'tr' }, v.tr) : null);
    const answered = q.answered !== null;
    const choices = h('div', { class: 'quiz-choices' }, ...q.choices.map((c, i) => {
      const cls = !answered ? '' : c.id === v.id ? ' right' : i === q.answered ? ' wrong' : ' dim';
      const label = q.mode === 'reverse'
        ? [h('span', { class: 'ar' }, arOf(c)), s.showTranslit ? h('small', { class: 'tr' }, c.tr) : null]
        : [h('span', {}, c.fr)];
      const btn = h('button', { class: `quiz-choice${cls}`, disabled: answered }, ...label);
      btn.addEventListener('click', () => {
        if (q.answered !== null) return;
        q.answered = i;
        const ok = c.id === v.id;
        onAnswer(ok);
        recordQuiz(ok);
        reviewWord(v.id, ok ? 'good' : 'again');
        bus.emit('sfx', { name: ok ? 'success' : 'fail' });
        if (q.mode !== 'listen' || !ok) void tts.speak(spoken(v));
        this.render();
      });
      return btn;
    }));
    const ok = answered && q.choices[q.answered!].id === v.id;
    return h('div', { class: 'flash' },
      header ?? null,
      prompt, choices,
      answered ? h('div', { class: `quiz-result ${ok ? 'ok' : 'ko'}` },
        h('b', {}, ok ? '✅ Bravo !' : '❌ Pas tout à fait'),
        h('div', {}, h('span', { class: 'ar', style: 'font-size:1.3em' }, arOf(v)), ' — ', h('span', { class: 'tr' }, v.tr), ' — ', h('span', { class: 'fr' }, v.fr)),
        h('button', { class: 'btn teal', style: 'margin-top:10px', onclick: next }, 'Suivant →')) : null);
  }

  private quizTab(b: HTMLElement): void {
    const pool = this.pool();
    if (pool.length < 4) { clear(b, h('div', { class: 'flash' }, h('p', {}, 'Pas assez de mots pour un quiz.'))); return; }
    if (!this.quiz) {
      // les mots faibles (petite boîte) sortent plus souvent
      const vocab = getState().vocab;
      const weighted = pool.flatMap((v) => Array(6 - Math.min(5, vocab[v.id]?.box ?? 0)).fill(v) as VocabEntry[]);
      this.quiz = this.makeQuestion(weighted[Math.floor(Math.random() * weighted.length)]);
      if (this.quiz.mode === 'listen') void tts.speak(spoken(this.quiz.word));
    }
    const st = getState().study;
    const header = h('div', { class: 'study-chips' },
      h('span', { class: 'chip' }, `🎯 ${st.quizTotal ? Math.round((st.quizRight / st.quizTotal) * 100) : 0}% de réussite`),
      h('span', { class: 'chip' }, `🔥 ${this.quizStreak} d'affilée`));
    clear(b, this.question(this.quiz, (ok) => { this.quizStreak = ok ? this.quizStreak + 1 : 0; }, () => { this.quiz = null; this.render(); }, header));
  }

  // ------------------------------------------------------------------ alphabet
  private alphabet(b: HTMLElement): void {
    if (this.letterQuiz) { this.lettersQuiz(b); return; }
    if (this.letter) { this.letterDetail(b, this.letter); return; }
    const dz = getState().lang === 'ar-dz';
    const mastered = new Set(getState().study.letters);
    const tile = (l: Letter) => h('button', { class: `letter-tile${mastered.has(l.ch) ? ' ok' : ''}`, onclick: () => { this.letter = l; this.render(); void tts.speak(l.name); } },
      h('span', { class: 'ar' }, l.ch), h('small', {}, l.nameFr), h('small', { class: 'tr' }, l.arabizi));
    clear(b,
      h('div', { class: 'row-between' },
        h('p', { class: 'fr', style: 'margin:0' }, `L'arabe se lit de droite à gauche. Touche une lettre pour l'entendre et voir ses formes. ${mastered.size}/28 maîtrisées.`),
        h('button', { class: 'btn gold', onclick: () => { this.letterQuiz = { ...this.makeLetterQ(), right: 0, n: 0 }; this.render(); } }, '🎯 Quiz des lettres')),
      h('div', { class: 'letter-grid' }, ...LETTERS.map(tile)),
      h('h3', { class: 'study-h' }, 'Signes utiles'),
      h('div', { class: 'letter-grid' }, ...EXTRA_LETTERS.filter((l) => dz || !l.dzOnly).map(tile)),
      h('h3', { class: 'study-h' }, 'Les voyelles (harakat)'),
      h('p', { class: 'fr' }, 'Les voyelles courtes sont de petits signes au-dessus ou au-dessous des lettres. Le jeu les affiche pour toi (Réglages → Harakat).'),
      h('div', { class: 'harakat' }, ...HARAKAT.map((x) => h('div', { class: 'haraka' },
        h('div', { class: 'ar big' }, x.examples[0].ar),
        h('b', {}, `${x.nameFr} `, h('span', { class: 'ar' }, x.name)),
        h('div', { class: 'fr' }, x.sound),
        ...x.examples.slice(1).map((e) => h('button', { class: 'btn small ghost', onclick: () => void tts.speak(e.ar) }, h('span', { class: 'ar' }, e.ar), ` ${e.tr} — ${e.fr} 🔊`))))),
      h('h3', { class: 'study-h' }, 'Voyelles longues'),
      h('div', { class: 'row-center' }, ...LONG_VOWELS.map((e) => h('button', { class: 'btn ghost', onclick: () => void tts.speak(e.ar) }, h('span', { class: 'ar', style: 'font-size:1.5em' }, e.ar), ` ${e.tr} (${e.fr}) 🔊`))));
  }

  private letterDetail(b: HTMLElement, l: Letter): void {
    const list = [...LETTERS, ...EXTRA_LETTERS];
    const idx = list.indexOf(l);
    const go = (d: number) => { const n = list[(idx + d + list.length) % list.length]; this.letter = n; this.render(); void tts.speak(n.name); };
    clear(b,
      h('div', { class: 'row-between' },
        h('button', { class: 'btn small ghost', onclick: () => { this.letter = null; this.render(); } }, '← Toutes les lettres'),
        h('div', { style: 'display:flex;gap:6px' }, h('button', { class: 'btn small', onclick: () => go(-1) }, '‹ Précédente'), h('button', { class: 'btn small', onclick: () => go(1) }, 'Suivante ›'))),
      h('div', { class: 'flash letter-detail' },
        h('div', { class: 'ar huge' }, l.ch),
        h('div', { style: 'font-size:1.3em;font-weight:800' }, l.nameFr, ' ', h('span', { class: 'ar' }, l.name)),
        h('div', { class: 'tr' }, `Translittération : ${l.tr}  ·  arabizi : ${l.arabizi}`),
        h('p', { class: 'fr' }, l.sound),
        h('button', { class: 'btn gold', onclick: () => void tts.speak(l.name) }, '🔊 Nom de la lettre'),
        h('div', { class: 'forms' }, ...letterForms(l).map((f) => h('div', { class: 'form' }, h('span', { class: 'ar' }, f.text), h('small', {}, f.label)))),
        l.noJoin ? h('small', { class: 'fr' }, 'Cette lettre ne s\'attache jamais à la lettre qui suit.') : null,
        h('div', { class: 'example' },
          h('div', { class: 'fr', style: 'font-size:.85em' }, 'Exemple'),
          h('div', { class: 'ar big' }, l.example.ar),
          h('div', {}, h('span', { class: 'tr' }, l.example.tr), ' — ', h('span', { class: 'fr' }, l.example.fr)),
          h('button', { class: 'btn small ghost', onclick: () => void tts.speak(l.example.ar) }, '🔊 Écouter le mot'))));
  }

  private makeLetterQ(): { target: Letter; choices: Letter[]; answered: number | null } {
    const mastered = new Set(getState().study.letters);
    // on privilégie les lettres pas encore maîtrisées
    const fresh = LETTERS.filter((l) => !mastered.has(l.ch));
    const src = fresh.length && Math.random() < 0.75 ? fresh : LETTERS;
    const target = src[Math.floor(Math.random() * src.length)];
    const others = shuffle(LETTERS.filter((l) => l !== target && l.arabizi !== target.arabizi)).slice(0, 3);
    return { target, choices: shuffle([target, ...others]), answered: null };
  }

  private lettersQuiz(b: HTMLElement): void {
    const q = this.letterQuiz!;
    const t = q.target;
    const answered = q.answered !== null;
    // une fois sur deux : voir la lettre → choisir le son ; sinon entendre le nom → choisir la lettre
    const byEar = (q.n % 2) === 1;
    clear(b,
      h('div', { class: 'row-between' },
        h('button', { class: 'btn small ghost', onclick: () => { this.letterQuiz = null; this.render(); } }, '← Alphabet'),
        h('span', { class: 'chip' }, `${q.right} / ${q.n} justes`)),
      h('div', { class: 'flash' },
        byEar
          ? h('div', {}, h('div', { class: 'fr' }, 'Quelle lettre entends-tu ?'), h('button', { class: 'btn gold quiz-play', onclick: () => void tts.speak(t.name) }, '🔊'))
          : h('div', {}, h('div', { class: 'fr' }, 'Quel est le son de cette lettre ?'), h('div', { class: 'ar huge' }, letterForms(t)[q.n % 4].text)),
        h('div', { class: 'quiz-choices' }, ...q.choices.map((c, i) => {
          const cls = !answered ? '' : c === t ? ' right' : i === q.answered ? ' wrong' : ' dim';
          const btn = h('button', { class: `quiz-choice${cls}`, disabled: answered },
            byEar ? h('span', { class: 'ar', style: 'font-size:1.8em' }, c.ch) : h('span', {}, `${c.nameFr} — « ${c.arabizi} »`));
          btn.addEventListener('click', () => {
            if (q.answered !== null) return;
            q.answered = i;
            const ok = c === t;
            if (ok) { q.right++; masterLetter(t.ch); }
            bus.emit('sfx', { name: ok ? 'success' : 'fail' });
            void tts.speak(t.name);
            this.render();
          });
          return btn;
        })),
        answered ? h('div', { class: `quiz-result ${q.choices[q.answered!] === t ? 'ok' : 'ko'}` },
          h('div', {}, h('span', { class: 'ar', style: 'font-size:1.6em' }, t.ch), ` ${t.nameFr} : ${t.sound}`),
          h('button', { class: 'btn teal', style: 'margin-top:10px', onclick: () => { this.letterQuiz = { ...this.makeLetterQ(), right: q.right, n: q.n + 1 }; this.render(); if ((q.n + 1) % 2 === 1) void tts.speak(this.letterQuiz.target.name); } }, 'Suivante →')) : null));
  }
}
