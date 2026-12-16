/**
 * Exercices de l'écran Réviser qui font écouter, écrire et parler :
 * - Dictée : le jeu prononce un mot ou une phrase, on l'écrit (arabe ou arabizi),
 *   correction mot par mot (vert = juste, orange = presque, rouge = manquant).
 * - Répétition orale : écouter, maintenir le micro, répéter ; score de
 *   prononciation et mots colorés, sans conséquence (on recommence autant qu'on veut).
 * - Carte « phrase du jour » réutilisable dans les autres onglets.
 */
import { h, clear } from './dom';
import { getState } from '../state/store';
import { getPack } from '../language/registry';
import type { Triple } from '../data/schemas';
import { tts } from '../speech/Tts';
import { stt } from '../speech/Stt';
import { scorePronunciation, type PronunciationResult } from '../speech/Pronunciation';
import { arDisplay } from '../language/display';
import { phrasesFor, type Phrase } from '../language/phrases';
import { recordDictation, recordOral } from '../state/progression';
import { bus } from '../core/EventBus';

const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
/** Première variante d'une entrée « a / b ». */
const first = (s: string) => s.split('/')[0].trim();
const spoken = (t: Triple) => t.ar.replace(/\s*\/\s*/g, '، ');

type DictMode = 'mots' | 'phrases';

export class Practice {
  private dict: { item: Phrase; answer: string; result: PronunciationResult | null; hint: boolean } | null = null;
  private dictMode: DictMode | null = null;
  private oral: { item: Phrase; result: PronunciationResult | null; heard: string; recording: boolean; error: string } | null = null;
  private lastDict = '';
  private lastOral = '';

  constructor(private rerender: () => void) {}

  /** Force la prochaine phrase de répétition (ex. « Répéter la phrase du jour »). */
  setOralPhrase(p: Phrase): void { this.oral = { item: p, result: null, heard: '', recording: false, error: '' }; }

  stop(): void {
    tts.stop();
    if (this.oral?.recording) { this.oral.recording = false; void stt.stop(); }
  }

  /** Mots du carnet (ou premiers mots A1) présentés comme des phrases d'une ligne. */
  private wordItems(): Phrase[] {
    const pack = getPack();
    const known = pack.vocab.filter((v) => v.id in getState().vocab);
    const src = known.length >= 6 ? known : pack.vocab.filter((v) => v.level === 'A1').slice(0, 20);
    return src.map((v) => ({ line: { ar: first(v.ar), tr: first(v.tr).replace(/[?!…]/g, '').trim(), fr: v.fr }, context: 'Mot du carnet', level: 'A1' as const }));
  }

  private next<T extends { line: Triple }>(list: T[], last: string): T {
    const others = list.filter((p) => p.line.ar !== last);
    return pick(others.length ? others : list);
  }

  /** Bloc coloré mot par mot (dictée et oral). */
  private scored(r: PronunciationResult, model: Triple): HTMLElement {
    const showHarakat = getState().settings.showHarakat;
    const vocal = arDisplay(model).split(/\s+/);
    return h('div', { class: 'scored ar' }, ...r.words.map((w, i) => {
      const text = showHarakat && vocal.length === r.words.length ? vocal[i] : w.word;
      return h('span', { class: w.status, title: w.translit }, text, ' ');
    }));
  }

  private scoreBadge(score: number): HTMLElement {
    const pct = Math.round(score * 100);
    return h('div', { class: `score-big ${pct >= 75 ? 'good' : pct >= 45 ? 'mid' : 'low'}` }, `${pct}%`);
  }

  // ------------------------------------------------------------------ dictée
  dictation(b: HTMLElement): void {
    const st = getState().study;
    const mode: DictMode = this.dictMode ?? (Object.keys(getState().vocab).length < 15 ? 'mots' : 'phrases');
    if (!this.dict) {
      const list = mode === 'mots' ? this.wordItems() : phrasesFor(1, 5);
      if (!list.length) { clear(b, h('p', {}, 'Pas encore de contenu pour la dictée.')); return; }
      const item = this.next(list, this.lastDict);
      this.lastDict = item.line.ar;
      this.dict = { item, answer: '', result: null, hint: false };
      void tts.speak(spoken(item.line));
    }
    const d = this.dict;
    const line = d.item.line;
    const s = getState().settings;
    const input = h('input', { type: 'text', class: 'dict-input', dir: 'auto', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Écris ce que tu entends (arabe ou arabizi)…' }) as HTMLInputElement;
    input.value = d.answer;
    const check = () => {
      const v = input.value.trim();
      if (!v || d.result) return;
      d.answer = v;
      d.result = scorePronunciation(line, v, 1);
      recordDictation(d.result.score);
      bus.emit('sfx', { name: d.result.score >= 0.75 ? 'success' : 'fail' });
      void tts.speak(spoken(line));
      this.rerender();
    };
    input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); check(); } });
    const modeBtn = (m: DictMode, label: string) => h('button', { class: `btn small${m === mode ? ' teal' : ' ghost'}`, onclick: () => { this.dictMode = m; this.dict = null; this.rerender(); } }, label);
    clear(b,
      h('div', { class: 'row-between' },
        h('div', { style: 'display:flex;gap:6px' }, modeBtn('mots', '🔤 Mots'), modeBtn('phrases', '💬 Phrases')),
        h('span', { class: 'chip' }, `✍️ ${st.dictRight} / ${st.dictTotal} réussies`)),
      h('div', { class: 'flash' },
        h('div', { class: 'fr', style: 'font-size:.9em' }, 'Écoute, puis écris. Arabizi accepté : ',
          ...([['3', 'ع'], ['7', 'ح'], ['9', 'ق'], ['kh', 'خ'], ['gh', 'غ'], ['ch', 'ش']] as const).map(([l, a]) => h('bdi', { class: 'azi' }, `${l} = `, h('span', { class: 'ar' }, a)))),
        h('div', { class: 'row-center' },
          h('button', { class: 'btn gold quiz-play', onclick: () => void tts.speak(spoken(line)) }, '🔊'),
          h('button', { class: 'btn small ghost', onclick: () => void tts.speak(spoken(line), { rate: 0.65 }) }, '🐢 Lentement')),
        d.result ? null : h('div', { class: 'typebox', style: 'margin-top:8px' }, input, h('button', { class: 'btn gold', onclick: check }, 'Vérifier')),
        d.result || d.hint ? null : h('button', { class: 'btn small ghost', style: 'margin-top:8px', onclick: () => { d.hint = true; d.answer = input.value; this.rerender(); } }, '💡 Indice (le sens)'),
        d.hint && !d.result ? h('div', { class: 'fr', style: 'margin-top:8px' }, `Indice : « ${line.fr} »`) : null,
        d.result ? h('div', { class: `quiz-result ${d.result.score >= 0.75 ? 'ok' : 'ko'}` },
          this.scoreBadge(d.result.score),
          h('div', { class: 'fr', style: 'font-size:.85em' }, 'Ta réponse : ', h('span', { dir: 'auto' }, d.answer)),
          h('div', { class: 'fr', style: 'font-size:.85em;margin-top:6px' }, 'Correction :'),
          this.scored(d.result, line),
          s.showTranslit ? h('div', { class: 'tr' }, line.tr) : null,
          h('div', { class: 'fr' }, line.fr),
          h('button', { class: 'btn teal', style: 'margin-top:10px', onclick: () => { this.dict = null; this.rerender(); } }, 'Suivante →')) : null));
    if (!d.result && !document.body.classList.contains('is-touch')) setTimeout(() => input.focus(), 50);
  }

  // ------------------------------------------------------------------ répétition orale
  oralTab(b: HTMLElement): void {
    const st = getState().study;
    if (!this.oral) {
      const list = phrasesFor(1, 6);
      if (!list.length) { clear(b, h('p', {}, 'Pas encore de phrases à répéter.')); return; }
      const item = this.next(list, this.lastOral);
      this.oral = { item, result: null, heard: '', recording: false, error: '' };
    }
    const o = this.oral;
    this.lastOral = o.item.line.ar;
    const line = o.item.line;
    const s = getState().settings;
    const mic = h('button', { class: `mic big-mic${o.recording ? ' rec' : ''}`, title: 'Maintiens pour parler' }, '🎙');
    const down = async (e: Event) => {
      e.preventDefault();
      if (o.recording) return;
      tts.stop();
      o.recording = true; o.error = ''; o.result = null;
      mic.classList.add('rec');
      status.textContent = 'Je t\'écoute… relâche quand tu as fini.';
      bus.emit('sfx', { name: 'mic_on' });
      bus.emit('speech:start', {});
      const ok = await stt.start();
      if (!ok && o.recording) {
        o.recording = false;
        o.error = 'Micro ou reconnaissance vocale indisponible ici (sur téléphone, le site doit être en https). Tu peux t\'entraîner avec la dictée.';
        this.rerender();
      }
    };
    const up = async (e: Event) => {
      e.preventDefault();
      if (!o.recording) return;
      o.recording = false;
      mic.classList.remove('rec');
      status.textContent = 'Analyse…';
      bus.emit('sfx', { name: 'mic_off' });
      bus.emit('speech:end', {});
      const r = await stt.stop();
      if (!r.text) { o.error = 'Je n\'ai rien entendu… Rapproche-toi du micro et réessaie.'; this.rerender(); return; }
      o.heard = r.text;
      o.result = scorePronunciation(line, r.text, r.confidence || 0.7);
      recordOral(o.result.score);
      bus.emit('sfx', { name: o.result.score >= 0.7 ? 'success' : 'fail' });
      this.rerender();
    };
    mic.addEventListener('pointerdown', (e) => void down(e));
    mic.addEventListener('pointerup', (e) => void up(e));
    mic.addEventListener('pointercancel', (e) => void up(e));
    mic.addEventListener('pointerleave', (e) => { if ((e as PointerEvent).buttons) void up(e); });
    mic.addEventListener('contextmenu', (e) => e.preventDefault());
    // au clavier : maintenir Espace
    this.keyDown = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat && (e.target as HTMLElement)?.tagName !== 'INPUT') void down(e); };
    this.keyUp = (e: KeyboardEvent) => { if (e.code === 'Space') void up(e); };
    const status = h('div', { class: 'fr', style: 'min-height:1.3em;font-size:.9em' },
      o.error || (o.result ? '' : document.body.classList.contains('is-touch') ? 'Écoute, puis maintiens le micro et répète.' : 'Écoute, puis maintiens le micro (ou Espace) et répète.'));
    const r = o.result;
    clear(b,
      h('div', { class: 'row-between' },
        h('span', { class: 'chip' }, `📍 ${o.item.context}`),
        h('span', { class: 'chip' }, `🎙 ${st.oralCount} essais · record ${Math.round(st.oralBest * 100)}%`)),
      h('div', { class: 'flash' },
        h('div', { class: 'ar big' }, arDisplay(line)),
        s.showTranslit ? h('div', { class: 'tr' }, line.tr) : null,
        h('div', { class: 'fr' }, line.fr),
        h('div', { class: 'row-center', style: 'margin-top:8px' },
          h('button', { class: 'btn small ghost', onclick: () => void tts.speak(spoken(line)) }, '🔊 Écouter'),
          h('button', { class: 'btn small ghost', onclick: () => void tts.speak(spoken(line), { rate: 0.65 }) }, '🐢 Lentement')),
        h('div', { class: 'oral-mic' }, mic, status),
        r ? h('div', { class: `quiz-result ${r.score >= 0.7 ? 'ok' : 'ko'}` },
          this.scoreBadge(r.score),
          this.scored(r, line),
          h('div', { class: 'fr', style: 'font-size:.85em' }, `Entendu : « ${o.heard} »`),
          h('div', { class: 'fr', style: 'font-size:.85em;margin-top:4px' }, r.score >= 0.9 ? 'Excellent, on dirait quelqu\'un du quartier !' : r.score >= 0.7 ? 'Bien ! Les mots orange peuvent encore s\'améliorer.' : 'Réécoute lentement les mots en rouge et orange, puis réessaie.'),
          h('div', { class: 'row-center', style: 'margin-top:8px' },
            h('button', { class: 'btn', onclick: () => { o.result = null; o.heard = ''; this.rerender(); } }, '🔁 Réessayer'),
            h('button', { class: 'btn teal', onclick: () => { this.oral = null; this.rerender(); } }, 'Phrase suivante →'))) : null,
        r ? null : h('button', { class: 'btn small ghost', style: 'margin-top:10px', onclick: () => { this.oral = null; this.rerender(); } }, 'Autre phrase ›')));
  }

  /** Gestionnaires clavier du micro (posés par Study quand l'onglet oral est affiché). */
  keyDown: ((e: KeyboardEvent) => void) | null = null;
  keyUp: ((e: KeyboardEvent) => void) | null = null;

  /** Carte « phrase du jour » (onglet Révision du jour). */
  phraseCard(p: Phrase, used: boolean, onRepeat: () => void): HTMLElement {
    const s = getState().settings;
    return h('div', { class: 'phrase-day' },
      h('div', { class: 'chip new' }, '💬 Phrase du jour'),
      h('div', { class: 'ar big' }, arDisplay(p.line)),
      s.showTranslit ? h('div', { class: 'tr' }, p.line.tr) : null,
      h('div', { class: 'fr' }, p.line.fr),
      h('small', { class: 'note' }, `Situation : ${p.context}. ${used ? '✅ Déjà utilisée aujourd\'hui, bonus gagné !' : 'Dis-la à un habitant aujourd\'hui : +25 XP.'}`),
      h('div', { class: 'row-center' },
        h('button', { class: 'btn small ghost', onclick: () => void tts.speak(spoken(p.line)) }, '🔊 Écouter'),
        h('button', { class: 'btn small gold', onclick: onRepeat }, '🎙 M\'entraîner à la dire')));
  }
}
