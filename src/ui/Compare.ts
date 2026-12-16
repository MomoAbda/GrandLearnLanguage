/**
 * Comparateur darija ↔ arabe standard (onglet « ⚖️ Comparer » de Réviser).
 * - Les grandes différences, expliquées en français avec des exemples à écouter.
 * - Mots, phrases et formes de grammaire côte à côte, avec les mots communs surlignés,
 *   une recherche (français, arabizi ou arabe) et un filtre identique / proche / différent.
 * - Un quiz : retrouver l'équivalent dans l'autre variété, ou reconnaître la variété.
 */
import { h, clear } from './dom';
import { getState } from '../state/store';
import { tts } from '../speech/Tts';
import { arDisplayFor } from '../language/display';
import { allPairs, matches, spokenSide, KEY_DIFFS, DZ, MSA, type Pair, type PairKind, type Side, type Verdict } from '../language/compare';
import { recordCompare } from '../state/progression';
import { bus } from '../core/EventBus';

type Mode = 'diff' | PairKind | 'quiz';
type Lang = typeof DZ | typeof MSA;

const THEMES: Record<string, string> = {
  greetings: 'Salutations', numbers: 'Nombres', food: 'Nourriture', directions: 'Directions', time: 'Temps', family: 'Famille',
  health: 'Santé', admin: 'Administration', work: 'Travail', transport: 'Transports', opinions: 'Opinions', politeness: 'Politesse',
  shopping: 'Achats', places: 'Lieux',
};
const VERDICT: Record<Verdict, { label: string; cls: string; hint: string }> = {
  same: { label: '= pareil', cls: 'same', hint: 'Même mot dans les deux variétés (seules les voyelles de fin changent).' },
  close: { label: '≈ proche', cls: 'close', hint: 'Beaucoup de mots en commun.' },
  diff: { label: '≠ différent', cls: 'diff', hint: 'Une autre façon de le dire.' },
};
const LANG_NAME: Record<Lang, string> = { [DZ]: 'Darija', [MSA]: 'Arabe standard' };
const PAGE = 30;

const shuffle = <T>(a: T[]): T[] => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

interface QuizQ {
  type: 'equiv' | 'which';
  pair: Pair;
  /** Variété montrée (equiv) ou à reconnaître (which). */
  from: Lang;
  choices: Pair[];
  answered: number | null;
}

export class Compare {
  private mode: Mode = 'diff';
  private query = '';
  private filter: Verdict | 'all' = 'all';
  private limit = PAGE;
  private openDiff: string | null = 'questions';
  private q: QuizQ | null = null;
  private streak = 0;
  private listEl: HTMLElement | null = null;

  constructor(private rerender: () => void) {}

  reset(): void { this.q = null; this.limit = PAGE; }

  private get home(): Lang { return getState().lang === MSA ? MSA : DZ; }

  render(b: HTMLElement): void {
    const modes: [Mode, string][] = [['diff', '💡 Les différences'], ['mot', '🔤 Mots'], ['phrase', '💬 Phrases'], ['grammaire', '📘 Grammaire'], ['quiz', '🎯 Quiz']];
    clear(b,
      this.mode !== 'diff' ? null : h('p', { class: 'fr cmp-intro', style: 'margin-top:0' }, 'La darija est l\'arabe parlé tous les jours en Algérie ; l\'arabe standard (fos7a) est celui des journaux, des panneaux officiels et de tout le monde arabe. Compare-les pour passer de l\'un à l\'autre.'),
      h('div', { class: 'cmp-modes', role: 'tablist' }, ...modes.map(([id, label]) => h('button', {
        class: `chip-btn${this.mode === id ? ' on' : ''}`, role: 'tab', 'aria-selected': String(this.mode === id),
        onclick: () => { this.mode = id; this.limit = PAGE; this.q = null; this.rerender(); },
      }, label))),
      this.mode === 'diff' ? this.diffs() : this.mode === 'quiz' ? this.quiz() : this.browser(this.mode));
  }

  // ------------------------------------------------------------------ affichage d'un côté
  private sideBlock(side: Side, lang: Lang, shared: number[], opts: { big?: boolean; label?: boolean; neutral?: boolean } = {}): HTMLElement {
    const shown = arDisplayFor(side, lang);
    const parts = shown.split(/\s+/);
    const rawCount = side.ar.split(/\s+/).filter(Boolean).length;
    const mark = parts.length === rawCount && shared.length > 0 && shared.length < parts.length;
    const ar = h('div', { class: `ar${opts.big ? ' big' : ''}`, dir: 'rtl', lang: 'ar' },
      ...parts.flatMap((w, i) => [mark && shared.includes(i) ? h('mark', { class: 'cmp-same' }, w) : document.createTextNode(w), i < parts.length - 1 ? ' ' : '']));
    return h('div', { class: `cmp-side ${opts.neutral ? 'neutral' : lang === DZ ? 'dz' : 'msa'}` },
      opts.label === false ? null : h('div', { class: 'cmp-lang' }, LANG_NAME[lang]),
      h('div', { class: 'cmp-text' }, ar,
        h('button', { class: 'icon-btn', 'aria-label': `Écouter en ${LANG_NAME[lang].toLowerCase()}`, onclick: (e: Event) => { e.stopPropagation(); void tts.speak(spokenSide(side), { lang }); } }, '🔊')),
      getState().settings.showTranslit && !opts.neutral ? h('div', { class: 'tr' }, side.tr) : null);
  }

  /** Les deux côtés, darija à gauche si on apprend la darija (sinon l'inverse). */
  private pairRow(dz: Side, msa: Side, sharedDz: number[] = [], sharedMsa: number[] = []): HTMLElement {
    const a = this.sideBlock(dz, DZ, sharedDz), b = this.sideBlock(msa, MSA, sharedMsa);
    return h('div', { class: 'cmp-pair' }, ...(this.home === DZ ? [a, b] : [b, a]));
  }

  // ------------------------------------------------------------------ grandes différences
  private diffs(): HTMLElement {
    return h('div', { class: 'cmp-diffs' },
      h('p', { class: 'cmp-sub' }, `${KEY_DIFFS.length} différences à connaître. Touche un titre pour l'ouvrir, et 🔊 pour écouter chaque variété.`),
      ...KEY_DIFFS.map((d, i) => {
        const open = this.openDiff === d.id;
        return h('section', { class: `cmp-diff${open ? ' open' : ''}` },
          h('button', { class: 'cmp-diff-head', 'aria-expanded': String(open), onclick: () => { this.openDiff = open ? null : d.id; this.rerender(); } },
            h('span', { class: 'num' }, String(i + 1)), h('b', {}, d.title), h('span', { class: 'chev' }, open ? '▾' : '▸')),
          open ? h('div', { class: 'cmp-diff-body' },
            h('p', {}, d.explain),
            ...d.examples.map((ex) => h('div', { class: 'cmp-card' }, h('div', { class: 'cmp-fr' }, `« ${ex.fr} »`), this.pairRow(ex.dz, ex.msa))),
            h('button', { class: 'btn small ghost', onclick: () => void this.playExamples(d.examples) }, '▶ Écouter les exemples')) : null);
      }));
  }

  private async playExamples(list: { dz: Side; msa: Side }[]): Promise<void> {
    for (const ex of list) {
      const first: [Side, Lang] = this.home === DZ ? [ex.dz, DZ] : [ex.msa, MSA];
      const second: [Side, Lang] = this.home === DZ ? [ex.msa, MSA] : [ex.dz, DZ];
      await tts.speak(spokenSide(first[0]), { lang: first[1] });
      await new Promise((r) => setTimeout(r, 300));
      await tts.speak(spokenSide(second[0]), { lang: second[1] });
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  // ------------------------------------------------------------------ mots / phrases / grammaire
  private browser(kind: PairKind): HTMLElement {
    const all = allPairs().filter((p) => p.kind === kind);
    const counts = { same: 0, close: 0, diff: 0 };
    for (const p of all) counts[p.verdict]++;
    const input = h('input', {
      class: 'cmp-search', type: 'search', placeholder: 'Chercher : français, arabizi ou arabe…', value: this.query,
      'aria-label': 'Chercher une expression', autocomplete: 'off', spellcheck: 'false',
    }) as HTMLInputElement;
    input.addEventListener('input', () => { this.query = input.value; this.limit = PAGE; this.fillList(kind); });
    const filters: [Verdict | 'all', string][] = [['all', `Tout (${all.length})`], ['same', `${VERDICT.same.label} (${counts.same})`], ['close', `${VERDICT.close.label} (${counts.close})`], ['diff', `${VERDICT.diff.label} (${counts.diff})`]];
    const pct = Math.round(((counts.same + counts.close) / Math.max(1, all.length)) * 100);
    this.listEl = h('div', { class: 'cmp-list' });
    this.fillList(kind);
    return h('div', {},
      h('p', { class: 'cmp-sub' }, `${pct} % de ces ${kind === 'mot' ? 'mots' : kind === 'phrase' ? 'phrases' : 'formes'} se ressemblent dans les deux variétés. Les mots surlignés existent des deux côtés.`),
      h('div', { class: 'cmp-tools' }, input,
        h('div', { class: 'cmp-filters' }, ...filters.map(([id, label]) => h('button', {
          class: `chip-btn small${this.filter === id ? ' on' : ''} ${id !== 'all' ? `v-${VERDICT[id as Verdict].cls}` : ''}`,
          'aria-pressed': String(this.filter === id),
          onclick: () => { this.filter = id; this.limit = PAGE; this.rerender(); },
        }, label)))),
      this.listEl);
  }

  /** Remplit seulement la liste (la saisie garde le focus pendant la recherche). */
  private fillList(kind: PairKind): void {
    const el = this.listEl;
    if (!el) return;
    const base = allPairs().filter((p) => p.kind === kind && (this.filter === 'all' || p.verdict === this.filter));
    let list = base.filter((p) => matches(p, this.query));
    const approx = !list.length && this.query.trim().length > 0;
    if (approx) list = base.filter((p) => matches(p, this.query, true));
    const shown = list.slice(0, this.limit);
    clear(el,
      approx && list.length ? h('p', { class: 'cmp-sub' }, `Pas de résultat exact pour « ${this.query.trim()} » : voici les plus proches à l'oreille.`) : null,
      list.length === 0 ? h('p', { class: 'cmp-empty' }, 'Rien trouvé. Essaie un mot français (« merci », « pain ») ou de l\'arabizi (« ch7al »).') : null,
      ...shown.map((p) => this.pairCard(p)),
      list.length > shown.length ? h('button', { class: 'btn small ghost cmp-more', onclick: () => { this.limit += PAGE; this.fillList(kind); } }, `Voir plus (${list.length - shown.length})`) : null);
  }

  private pairCard(p: Pair): HTMLElement {
    const v = VERDICT[p.verdict];
    const group = p.kind === 'mot' ? THEMES[p.group ?? ''] ?? p.group : p.group;
    return h('div', { class: 'cmp-card' },
      h('div', { class: 'cmp-head' },
        h('div', { class: 'cmp-fr' }, p.fr, p.frMsa ? h('small', {}, ` · standard : ${p.frMsa}`) : null),
        h('span', { class: `cmp-verdict ${v.cls}`, title: v.hint }, v.label)),
      this.pairRow(p.dz, p.msa, p.sharedDz, p.sharedMsa),
      group || p.note ? h('div', { class: 'cmp-meta' }, group ? h('span', {}, group) : null, p.level ? h('span', {}, p.level) : null, p.note ? h('span', { class: 'note' }, p.note) : null) : null);
  }

  // ------------------------------------------------------------------ quiz
  private nextQuestion(): void {
    const pool = allPairs().filter((p) => p.kind !== 'grammaire' && p.verdict !== 'same');
    const pair = pool[Math.floor(Math.random() * pool.length)];
    // 1 question sur 3 : « darija ou standard ? » ; sinon, trouver l'équivalent
    if (Math.random() < 0.33) {
      this.q = { type: 'which', pair, from: Math.random() < 0.5 ? DZ : MSA, choices: [], answered: null };
    } else {
      const from = this.home;
      const target = (p: Pair) => (from === DZ ? p.msa.ar : p.dz.ar);
      const same = pool.filter((p) => p !== pair && p.kind === pair.kind && target(p) !== target(pair) && p.fr !== pair.fr);
      const near = same.filter((p) => p.group && p.group === pair.group);
      const distract = shuffle(near.length >= 2 ? near : same).slice(0, 2);
      this.q = { type: 'equiv', pair, from, choices: shuffle([pair, ...distract]), answered: null };
    }
    const side = this.q.from === DZ ? pair.dz : pair.msa;
    void tts.speak(spokenSide(side), { lang: this.q.from });
  }

  private answer(i: number, ok: boolean): void {
    if (!this.q || this.q.answered !== null) return;
    this.q.answered = i;
    this.streak = ok ? this.streak + 1 : 0;
    recordCompare(ok);
    bus.emit('sfx', { name: ok ? 'success' : 'fail' });
    if (ok && this.streak > 0 && this.streak % 5 === 0) bus.emit('notify', { text: `🔥 ${this.streak} bonnes réponses d'affilée !`, kind: 'xp' });
    const q = this.q;
    if (q.type === 'equiv') {
      const to: Lang = q.from === DZ ? MSA : DZ;
      void tts.speak(spokenSide(to === DZ ? q.pair.dz : q.pair.msa), { lang: to });
    }
    this.rerender();
  }

  private quiz(): HTMLElement {
    if (!this.q) this.nextQuestion();
    const q = this.q!;
    const st = getState().study;
    const score = h('div', { class: 'cmp-score' },
      h('span', {}, `✓ ${st.cmpRight} / ${st.cmpTotal}`), this.streak >= 2 ? h('span', {}, `🔥 ${this.streak}`) : null);
    const next = q.answered !== null ? h('button', { class: 'btn teal', style: 'margin-top:10px', onclick: () => { this.nextQuestion(); this.rerender(); } }, 'Suivante →') : null;
    const fromSide = q.from === DZ ? q.pair.dz : q.pair.msa;

    if (q.type === 'which') {
      const opts: Lang[] = [DZ, MSA];
      const right = opts.indexOf(q.from);
      return h('div', { class: 'cmp-quiz' }, score,
        h('div', { class: 'flash' },
          h('div', { class: 'fr', style: 'font-size:.9em' }, 'Darija ou arabe standard ?'),
          this.sideBlock(fromSide, q.from, [], { big: true, label: false, neutral: q.answered === null }),
          q.answered === null ? h('div', { class: 'cmp-sub', style: 'margin-top:6px' }, 'Écoute (🔊) et regarde les mots : « wech », « rani », « ma…ch » trahissent la darija ; les voyelles de fin, l\'arabe standard.') : null,
          q.answered !== null ? h('div', { class: 'cmp-fr' }, `« ${q.pair.fr} »`) : null,
          h('div', { class: 'quiz-choices' }, ...opts.map((l, i) => h('button', {
            class: `quiz-choice${q.answered === null ? '' : i === right ? ' right' : i === q.answered ? ' wrong' : ' dim'}`,
            disabled: q.answered !== null, onclick: () => this.answer(i, i === right),
          }, h('b', {}, LANG_NAME[l])))),
          q.answered !== null ? h('div', { class: 'cmp-reveal' }, h('p', {}, 'Les deux versions :'), this.pairRow(q.pair.dz, q.pair.msa, q.pair.sharedDz, q.pair.sharedMsa)) : null,
          next));
    }

    const to: Lang = q.from === DZ ? MSA : DZ;
    const right = q.choices.indexOf(q.pair);
    return h('div', { class: 'cmp-quiz' }, score,
      h('div', { class: 'flash' },
        h('div', { class: 'fr', style: 'font-size:.9em' }, `Comment dit-on en ${LANG_NAME[to].toLowerCase()} :`),
        h('div', { class: 'quiz-fr', style: 'font-size:1.2em' }, `« ${q.pair.fr} »`),
        this.sideBlock(fromSide, q.from, [], { big: true }),
        h('div', { class: 'quiz-choices' }, ...q.choices.map((c, i) => {
          const side = to === DZ ? c.dz : c.msa;
          return h('button', {
            class: `quiz-choice${q.answered === null ? '' : i === right ? ' right' : i === q.answered ? ' wrong' : ' dim'}`,
            disabled: q.answered !== null, onclick: () => this.answer(i, i === right),
          }, h('span', { class: 'ar', dir: 'rtl', lang: 'ar' }, arDisplayFor(side, to)), getState().settings.showTranslit ? h('small', { class: 'tr' }, side.tr) : null);
        })),
        q.answered !== null ? h('div', { class: `quiz-result ${q.answered === right ? 'ok' : 'ko'}` },
          q.answered === right ? '✅ Exact !' : `❌ La bonne réponse : ${(to === DZ ? q.pair.dz : q.pair.msa).tr}`,
          h('small', {}, ` · ${VERDICT[q.pair.verdict].hint}`)) : null,
        next));
  }
}
