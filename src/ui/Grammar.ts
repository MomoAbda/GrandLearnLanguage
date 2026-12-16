/**
 * Fiches de grammaire (onglet « Grammaire » de Réviser) : liste des fiches,
 * puis pour chacune un tableau à écouter ligne par ligne, des astuces, des
 * exemples tirés de la vie du quartier et un petit test « complète la phrase ».
 */
import { h, clear } from './dom';
import { getState } from '../state/store';
import { getPack } from '../language/registry';
import type { GrammarSheet } from '../language/types';
import type { Triple } from '../data/schemas';
import { tts } from '../speech/Tts';
import { arDisplay } from '../language/display';
import { passGrammar } from '../state/progression';
import { bus } from '../core/EventBus';

const shuffle = <T>(a: T[]): T[] => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
/** À l'oral, le blanc « … » devient la bonne réponse. */
const fill = (q: Triple, ar: string) => q.ar.replace('…', ar);

interface TestState { i: number; right: number; order: number[][]; answered: number | null; done: boolean }

export class Grammar {
  private sheet: GrammarSheet | null = null;
  private test: TestState | null = null;

  constructor(private rerender: () => void) {}

  reset(): void { this.sheet = null; this.test = null; }

  render(b: HTMLElement): void {
    const pack = getPack();
    const sheet = this.sheet && pack.grammar.find((g) => g.id === this.sheet!.id);
    if (!sheet) { this.list(b); return; }
    if (this.test) { this.quiz(b, sheet); return; }
    this.detail(b, sheet);
  }

  private list(b: HTMLElement): void {
    const pack = getPack();
    const passed = new Set(getState().study.grammar);
    clear(b,
      h('p', { class: 'fr', style: 'margin-top:0' }, `Des fiches courtes pour comprendre comment se construisent les phrases que tu entends en ville. Lis, écoute, puis fais le petit test. ${passed.size} / ${pack.grammar.length} réussies.`),
      h('div', { class: 'gram-list' }, ...pack.grammar.map((g, i) => h('button', { class: `gram-card${passed.has(g.id) ? ' ok' : ''}`, onclick: () => { this.sheet = g; this.test = null; this.rerender(); } },
        h('span', { class: 'num' }, passed.has(g.id) ? '✓' : String(i + 1)),
        h('span', { class: 'body' }, h('b', {}, g.title), h('small', {}, g.intro.length > 90 ? `${g.intro.slice(0, 88)}…` : g.intro)),
        h('span', { class: 'chip' }, g.level)))));
  }

  private detail(b: HTMLElement, g: GrammarSheet): void {
    const s = getState().settings;
    const pack = getPack();
    const idx = pack.grammar.indexOf(g);
    const go = (d: number) => { this.sheet = pack.grammar[(idx + d + pack.grammar.length) % pack.grammar.length]; this.rerender(); b.scrollTop = 0; };
    const playAll = async () => { for (const row of g.table) { await tts.speak(row.ar); await new Promise((r) => setTimeout(r, 250)); if (!b.isConnected) break; } };
    clear(b,
      h('div', { class: 'row-between' },
        h('button', { class: 'btn small ghost', onclick: () => { this.sheet = null; this.rerender(); } }, '← Toutes les fiches'),
        h('div', { style: 'display:flex;gap:6px' }, h('button', { class: 'btn small', onclick: () => go(-1) }, '‹'), h('button', { class: 'btn small', onclick: () => go(1) }, '›'))),
      h('h3', { class: 'study-h', style: 'margin-top:4px' }, g.title),
      h('p', { class: 'gram-intro' }, g.intro),
      h('div', { class: 'gram-table' },
        ...g.table.map((row) => h('button', { class: 'gram-row', onclick: () => void tts.speak(row.ar) },
          h('span', { class: 'lbl' }, row.label),
          h('span', { class: 'ar' }, arDisplay(row)),
          s.showTranslit ? h('span', { class: 'tr' }, row.tr) : null,
          h('span', { class: 'spk' }, '🔊')))),
      h('div', { class: 'row-center' }, h('button', { class: 'btn small ghost', onclick: () => void playAll() }, '▶ Écouter tout le tableau')),
      g.tips.length ? h('div', { class: 'gram-tips' }, ...g.tips.map((tip) => h('p', {}, '💡 ', tip))) : null,
      h('h3', { class: 'study-h' }, 'En ville'),
      ...g.examples.map((e) => h('div', { class: 'gram-ex' },
        h('button', { class: 'btn small ghost', onclick: () => void tts.speak(e.ar) }, '🔊'),
        h('div', {}, h('div', { class: 'ar' }, arDisplay(e)), s.showTranslit ? h('div', { class: 'tr' }, e.tr) : null, h('div', { class: 'fr' }, e.fr)))),
      g.quiz.length ? h('div', { class: 'row-center', style: 'margin-top:14px' },
        h('button', { class: 'btn gold big-btn', onclick: () => { this.test = { i: 0, right: 0, order: g.quiz.map((q) => shuffle(q.choices.map((_, k) => k))), answered: null, done: false }; this.rerender(); } },
          getState().study.grammar.includes(g.id) ? '🔁 Refaire le test' : `🎯 Teste-toi (${g.quiz.length} questions)`)) : null);
  }

  private quiz(b: HTMLElement, g: GrammarSheet): void {
    const t = this.test!;
    const s = getState().settings;
    if (t.done) {
      const all = t.right === g.quiz.length;
      const first = all && passGrammar(g.id, getPack().grammar.length);
      clear(b, h('div', { class: 'flash' },
        h('h3', {}, all ? '🎉 Fiche réussie !' : '👍 Presque !'),
        h('p', { style: 'font-size:1.3em' }, `${t.right} / ${g.quiz.length}`),
        h('p', { class: 'fr' }, all ? (first ? '+20 XP. Essaie maintenant ces phrases avec les habitants !' : 'Toujours parfait !') : 'Relis le tableau, puis recommence : il faut tout juste pour valider la fiche.'),
        h('div', { class: 'row-center' },
          h('button', { class: 'btn', onclick: () => { this.test = null; this.rerender(); } }, '📘 Revoir la fiche'),
          all ? h('button', { class: 'btn teal', onclick: () => { this.test = null; this.sheet = null; this.rerender(); } }, 'Fiche suivante →')
            : h('button', { class: 'btn gold', onclick: () => { this.test = { i: 0, right: 0, order: g.quiz.map((q) => shuffle(q.choices.map((_, k) => k))), answered: null, done: false }; this.rerender(); } }, '🔁 Recommencer'))));
      return;
    }
    const q = g.quiz[t.i];
    const answered = t.answered !== null;
    const ok = answered && t.answered === 0;
    clear(b,
      h('div', { class: 'row-between' },
        h('button', { class: 'btn small ghost', onclick: () => { this.test = null; this.rerender(); } }, '← Fiche'),
        h('span', { class: 'chip' }, `${g.title} · ${t.i + 1} / ${g.quiz.length}`)),
      h('div', { class: 'flash' },
        h('div', { class: 'fr', style: 'font-size:.9em' }, 'Complète la phrase :'),
        h('div', { class: 'quiz-fr', style: 'font-size:1.2em' }, `« ${q.q.fr} »`),
        h('div', { class: 'ar big gram-q' }, answered ? fill(q.q, q.choices[0][0]) : q.q.ar),
        s.showTranslit ? h('div', { class: 'tr' }, answered ? q.q.tr.replace('…', q.choices[0][1]) : q.q.tr) : null,
        h('div', { class: 'quiz-choices' }, ...t.order[t.i].map((k) => {
          const [ar, tr] = q.choices[k];
          const cls = !answered ? '' : k === 0 ? ' right' : k === t.answered ? ' wrong' : ' dim';
          const btn = h('button', { class: `quiz-choice${cls}`, disabled: answered }, h('span', { class: 'ar' }, ar), s.showTranslit ? h('small', { class: 'tr' }, tr) : null);
          btn.addEventListener('click', () => {
            if (t.answered !== null) return;
            t.answered = k;
            if (k === 0) t.right++;
            bus.emit('sfx', { name: k === 0 ? 'success' : 'fail' });
            void tts.speak(fill(q.q, q.choices[0][0]));
            this.rerender();
          });
          return btn;
        })),
        answered ? h('div', { class: `quiz-result ${ok ? 'ok' : 'ko'}` },
          h('b', {}, ok ? '✅ Exact !' : `❌ La bonne réponse : ${q.choices[0][1]}`),
          h('div', {}, h('button', { class: 'btn teal', style: 'margin-top:8px', onclick: () => { t.answered = null; t.i++; if (t.i >= g.quiz.length) t.done = true; this.rerender(); } }, t.i + 1 >= g.quiz.length ? 'Résultat →' : 'Suivante →'))) : null));
  }
}
