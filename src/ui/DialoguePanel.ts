/**
 * Panneau de dialogue : sous-titres triple (arabe / translittération / français,
 * selon le niveau d'aide et le mode immersion), harakat optionnels, mots survolables
 * (glossaire), bulle du joueur avec mots colorés (vert = bien prononcé, orange = presque),
 * micro push-to-talk avec forme d'onde, aide / répéter / lentement, et saisie clavier
 * de secours (arabe ou arabizi).
 */
import type { Emotion, Triple } from '../data/schemas';
import type { DialogueManager, DialogueView } from '../dialogue/DialogueManager';
import type { WordScore } from '../speech/Pronunciation';
import { h, clear } from './dom';
import { getState } from '../state/store';
import { getPack } from '../language/registry';
import { recorder } from '../speech/Recorder';
import { normalize } from '../language/util';
import { bus } from '../core/EventBus';
import { arDisplay, arDisplayFor } from '../language/display';
import { otherVariety } from '../language/compare';
import { learnWord } from '../state/progression';
import { tts } from '../speech/Tts';
import type { VocabEntry } from '../language/types';

const EMOJI_FREE_EMOTION: Record<Emotion, string> = {
  neutral: '', happy: '♪', laugh: 'ha ha', surprised: '!', confused: '?', annoyed: '#', sad: '…', love: '♥', thinking: '···',
};

export class DialoguePanel implements DialogueView {
  root: HTMLElement;
  private head = h('div', { class: 'dlg-head' });
  private npcBox = h('div', { class: 'dlg-npc panel zellige-border' });
  private playerBox = h('div', { class: 'dlg-player hidden' });
  private fbBox = h('div', { class: 'dlg-feedback panel hidden' });
  private hintBox = h('div', { class: 'dlg-hint hidden' });
  private suggBox = h('div', { class: 'dlg-sugg' });
  private partialBox = h('div', { class: 'partial' });
  private kbdMsg = h('div', { class: 'kbd-msg' });
  private mic = h('button', { class: 'mic', title: 'Maintiens pour parler (Espace / V)' }, '🎙');
  private wave = h('canvas', { class: 'wave', width: 600, height: 112 });
  private input = h('input', { type: 'text', placeholder: 'Ou écris ici (arabe ou arabizi)…', dir: 'auto' });
  private thinkingEl = h('span', { class: 'thinking hidden' }, h('i'), h('i'), h('i'));
  private mgr!: DialogueManager;
  private raf = 0;
  private selected: Triple | null = null;
  /** Fiche d'un mot touché dans une réplique (traduction, écoute, ajout au carnet). */
  private wordPop = h('div', { class: 'word-pop hidden' });

  constructor(parent: HTMLElement) {
    this.root = h('div', { class: 'dialogue hidden' });
    const send = () => {
      const v = this.input.value.trim();
      if (!v) return;
      this.input.value = '';
      // on rend le focus au jeu : Espace redevient le push-to-talk, Échap ferme
      this.input.blur();
      void this.mgr.playerSays(v, { typed: true });
    };
    this.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } if (e.key === 'Escape') { this.input.blur(); this.mgr.close(); } e.stopPropagation(); });
    const down = (e: Event) => { e.preventDefault(); void this.mgr.micDown(); };
    const up = (e: Event) => { e.preventDefault(); void this.mgr.micUp(); };
    this.mic.addEventListener('pointerdown', down);
    this.mic.addEventListener('pointerup', up);
    this.mic.addEventListener('pointerleave', (e) => { if ((e as PointerEvent).buttons) up(e); });
    this.mic.addEventListener('pointercancel', up);
    this.mic.addEventListener('contextmenu', (e) => e.preventDefault());
    const controls = h('div', { class: 'dlg-controls panel' },
      this.mic,
      h('div', { style: 'flex:1;display:flex;flex-direction:column;gap:6px;min-width:0' },
        this.wave,
        h('div', { class: 'typebox' }, this.input, h('button', { class: 'btn small', onclick: send }, 'Envoyer'))),
      h('div', { style: 'display:flex;flex-direction:column;gap:6px' },
        h('button', { class: 'btn small gold', onclick: () => this.mgr.help(), title: 'H' }, '💡 Aide'),
        h('button', { class: 'btn small', onclick: () => this.mgr.repeat(false) }, '🔁 Répéter'),
        h('button', { class: 'btn small', onclick: () => this.mgr.repeat(true) }, '🐢 Lentement')),
    );
    document.addEventListener('pointerdown', (e) => {
      const t = e.target as HTMLElement;
      if (!this.wordPop.contains(t) && !t.classList?.contains('w')) this.wordPop.classList.add('hidden');
    });
    parent.append(this.wordPop);
    // deux colonnes sur téléphone à l'horizontale (texte à gauche, réponses à droite) ; transparentes ailleurs
    this.root.append(this.head,
      h('div', { class: 'dlg-main' }, this.npcBox, this.partialBox, this.playerBox, this.fbBox, this.hintBox),
      h('div', { class: 'dlg-side' }, this.suggBox, controls, this.kbdMsg));
    parent.append(this.root);
    this.drawWave(false);
  }

  bind(mgr: DialogueManager): void { this.mgr = mgr; }

  open(info: { name: string; nameAr: string; role: string; ambient?: boolean }): void {
    clear(this.head, 
      h('span', { class: 'name' }, info.name),
      h('span', { class: 'ar' }, info.nameAr),
      h('span', { class: 'role' }, info.role),
      this.thinkingEl,
      h('button', { class: 'btn small ghost close', onclick: () => this.mgr.close() }, document.body.classList.contains('is-touch') ? 'Quitter ✕' : 'Quitter (Échap)'),
    );
    clear(this.npcBox, h('div', { class: 'fr' }, info.ambient ? '' : document.body.classList.contains('is-touch') ? 'Parle-lui ! Maintiens le micro 🎙 pour parler, ou touche une suggestion.' : 'Parle-lui ! Maintiens Espace (ou le micro) pour parler.'));
    this.playerBox.classList.add('hidden');
    this.fbBox.classList.add('hidden');
    this.hintBox.classList.add('hidden');
    this.kbdMsg.textContent = '';
    this.partialBox.textContent = '';
    this.selected = null;
    this.root.classList.remove('hidden');
    document.body.classList.add('dlg-open');
  }

  close(): void {
    this.wordPop.classList.add('hidden');
    this.root.classList.add('hidden');
    document.body.classList.remove('dlg-open');
    this.input.blur();
    cancelAnimationFrame(this.raf);
  }

  /**
   * Découpe la phrase arabe en mots du glossaire, surlignés et cliquables :
   * doré = déjà dans le carnet, bleu = nouveau mot. Les expressions de 2-3 mots
   * (« السلام عليكم ») sont reconnues d'un bloc ; و / ال collés sont tolérés.
   */
  private arWords(line: Triple): HTMLElement {
    const pack = getPack();
    const known = getState().vocab;
    const span = h('div', { class: 'ar' });
    const forms = (e: VocabEntry) => e.ar.split('/').map((f) => normalize(f).trim()).filter(Boolean);
    const find = (txt: string) => {
      const n = normalize(txt).trim();
      if (!n) return undefined;
      const cands = [n, n.replace(/^و/, ''), n.replace(/^(و?)ال/, '')];
      return pack.vocab.find((e) => forms(e).some((f) => cands.includes(f) || cands.includes(f.replace(/^ال/, ''))));
    };
    const toks = arDisplay(line).split(/(\s+)/);
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i];
      if (!w.trim()) { span.append(w); continue; }
      let hit: VocabEntry | undefined;
      let used = 1;
      // expressions multi-mots d'abord (jusqu'à 3 mots)
      for (const k of [3, 2]) {
        const piece = toks.slice(i, i + k * 2 - 1);
        if (piece.length < k * 2 - 1) continue;
        const v = find(piece.join(''));
        if (v) { hit = v; used = k * 2 - 1; break; }
      }
      if (!hit) hit = find(w.replace(/[؟?!.,،:]/g, ''));
      const text = toks.slice(i, i + used).join('');
      if (hit) {
        const v = hit;
        const el = h('span', { class: `w${v.id in known ? '' : ' new'}` }, text);
        el.addEventListener('click', (e) => { e.stopPropagation(); this.showWord(v, el); });
        span.append(el);
      } else span.append(text);
      i += used - 1;
    }
    return span;
  }

  /** Équivalent dans l'autre variété (darija ↔ arabe standard), à écouter. */
  private otherLine(v: VocabEntry): HTMLElement | null {
    const lang = getState().lang;
    const o = otherVariety(v.id, lang);
    if (!o || normalize(o.side.ar) === normalize(v.ar)) return null;
    return h('div', { class: 'word-other' },
      h('span', { class: 'lbl' }, `${o.label} : `),
      h('bdi', { class: 'ar', dir: 'rtl', lang: 'ar' }, arDisplayFor(o.side, o.lang)),
      getState().settings.showTranslit ? h('span', { class: 'tr' }, ` (${o.side.tr})`) : null,
      h('button', { class: 'icon-btn', 'aria-label': `Écouter : ${o.label.toLowerCase()}`, onclick: (e: Event) => { e.stopPropagation(); void tts.speak(o.side.ar.replace(/\s*\/\s*/g, '، '), { lang: o.lang }); } }, '🔊'));
  }

  private showWord(v: VocabEntry, anchor: HTMLElement): void {
    const s = getState().settings;
    const inBook = v.id in getState().vocab;
    const addBtn = h('button', { class: `btn small ${inBook ? 'ghost' : 'gold'}`, disabled: inBook }, inBook ? '✓ Dans le carnet' : '＋ Ajouter au carnet');
    addBtn.addEventListener('click', () => {
      learnWord(v.id, true);
      addBtn.textContent = '✓ Dans le carnet';
      addBtn.className = 'btn small ghost';
      (addBtn as HTMLButtonElement).disabled = true;
      anchor.classList.remove('new');
    });
    clear(this.wordPop,
      h('div', { class: 'ar' }, arDisplay({ ar: v.arVoc ?? v.ar, tr: v.tr })),
      s.showTranslit ? h('div', { class: 'tr' }, v.tr) : null,
      h('div', { class: 'fr' }, v.fr),
      v.note ? h('small', {}, v.note) : null,
      this.otherLine(v),
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => void tts.speak(v.ar.replace(/\s*\/\s*/g, '، ')) }, '🔊'), addBtn));
    this.wordPop.classList.remove('hidden');
    const r = anchor.getBoundingClientRect();
    const pw = Math.min(280, window.innerWidth - 16);
    this.wordPop.style.width = `${pw}px`;
    this.wordPop.style.left = `${Math.max(8, Math.min(window.innerWidth - pw - 8, r.left + r.width / 2 - pw / 2))}px`;
    // au-dessus du mot s'il y a la place, sinon en dessous
    const ph = this.wordPop.offsetHeight;
    this.wordPop.style.top = `${r.top - ph - 8 > 8 ? r.top - ph - 8 : Math.min(window.innerHeight - ph - 8, r.bottom + 8)}px`;
    bus.emit('sfx', { name: 'click' });
  }

  npcLine(line: Triple, opts: { emotion: Emotion; words: string[] }): void {
    const s = getState().settings;
    const immersion = s.helpLevel === 'immersion';
    const emo = EMOJI_FREE_EMOTION[opts.emotion];
    clear(this.npcBox, ...[
      this.arWords(line),
      !immersion && s.showTranslit ? h('div', { class: 'tr' }, line.tr) : null,
      !immersion && s.showTranslation && s.helpLevel === 'full' ? h('div', { class: 'fr' }, `${line.fr}${emo ? `  ${emo}` : ''}`) : null,
      immersion || s.helpLevel === 'partial' ? h('button', { class: 'btn small ghost', style: 'margin-top:6px', onclick: (e: Event) => { (e.currentTarget as HTMLElement).replaceWith(h('div', { class: 'fr' }, `${line.tr} — ${line.fr}`)); } }, 'Afficher la traduction') : null,
    ].filter((x): x is HTMLElement => !!x));
    // les mots du glossaire rencontrés alimentent le carnet (passivement)
    if (opts.words.length) bus.emit('sfx', { name: 'click' });
  }

  playerLine(text: string, words?: WordScore[]): void {
    this.partialBox.textContent = '';
    clear(this.playerBox);
    if (words && words.length) {
      const row = h('div', { class: 'ar' });
      words.forEach((w, i) => { row.append(h('span', { class: w.status, title: w.translit }, w.word)); if (i < words.length - 1) row.append(' '); });
      this.playerBox.append(row, h('div', { class: 'tr', style: 'font-size:.8em;opacity:.8' }, `Entendu : « ${text} »`));
    } else this.playerBox.append(h('div', { class: 'ar' }, text));
    this.playerBox.classList.remove('hidden');
    this.hintBox.classList.add('hidden');
    this.selected = null;
    [...this.suggBox.children].forEach((c) => c.classList.remove('selected'));
  }

  feedback(fb: { score: number | null; errors: string[]; correction: string; word: Triple | null; understood: boolean }): void {
    clear(this.fbBox);
    if (fb.score !== null) {
      const pct = Math.round(fb.score * 100);
      this.fbBox.append(h('span', { class: `score ${pct >= 70 ? 'good' : pct >= 45 ? 'mid' : 'low'}` }, `🎯 ${pct}%`));
    }
    this.fbBox.append(h('span', {}, fb.understood ? (fb.score !== null && fb.score >= 0.7 ? 'Parfait, on t\'a compris !' : 'Compris !') : 'Pas compris… essaie la phrase d\'aide.'));
    if (fb.errors.length) this.fbBox.append(h('span', { class: 'fr' }, fb.errors.join(' · ')));
    if (fb.correction && !fb.understood) this.fbBox.append(h('span', { class: 'ar', style: 'font-size:1.15em' }, fb.correction));
    if (fb.word) this.fbBox.append(h('span', { class: 'word' }, '📒 ', h('span', { class: 'ar' }, arDisplay(fb.word)), ` ${fb.word.tr} = ${fb.word.fr}`));
    this.fbBox.classList.remove('hidden');
  }

  suggestions(list: Triple[]): void {
    const s = getState().settings;
    clear(this.suggBox);
    for (const l of list) {
      const b = h('button', { class: 'sugg', title: 'Clique pour la choisir comme modèle, puis dis-la (Espace). Double-clic (ou second toucher) : l\'envoyer telle quelle.' },
        h('span', { class: 'ar' }, arDisplay(l)),
        s.showTranslit ? h('span', { class: 'tr' }, l.tr) : null,
        s.helpLevel === 'full' ? h('span', { class: 'fr' }, l.fr) : null);
      b.addEventListener('click', () => {
        // au doigt (pas de double-clic) : toucher une suggestion déjà choisie l'envoie
        if (this.selected === l && document.body.classList.contains('is-touch')) { void this.mgr.playerSays(l.ar, { typed: true }); return; }
        const on = this.selected === l;
        this.selected = on ? null : l;
        [...this.suggBox.children].forEach((c) => c.classList.remove('selected'));
        if (!on) b.classList.add('selected');
        this.mgr.chooseModel(this.selected);
      });
      b.addEventListener('dblclick', () => { this.mgr.chooseModel(l); void this.mgr.playerSays(l.ar, { typed: true }); });
      this.suggBox.append(b);
    }
  }

  hint(line: Triple): void {
    clear(this.hintBox, 
      h('div', { class: 'fr', style: 'font-size:.8em' }, '💡 Essaie de dire :'),
      h('div', { class: 'ar' }, arDisplay(line)),
      h('div', { class: 'tr' }, line.tr),
      h('div', { class: 'fr' }, line.fr),
    );
    this.hintBox.classList.remove('hidden');
  }

  thinking(on: boolean): void { this.thinkingEl.classList.toggle('hidden', !on); }

  setRecording(on: boolean): void {
    this.mic.classList.toggle('rec', on);
    this.kbdMsg.textContent = '';
    cancelAnimationFrame(this.raf);
    if (on) {
      const loop = () => { this.drawWave(true); this.raf = requestAnimationFrame(loop); };
      loop();
    } else this.drawWave(false);
  }

  partial(text: string): void { this.partialBox.textContent = text; }

  focusKeyboard(message?: string): void {
    this.kbdMsg.textContent = message ?? '';
    this.input.focus();
  }

  private drawWave(live: boolean): void {
    const c = this.wave.getContext('2d')!;
    const W = this.wave.width, H = this.wave.height;
    c.clearRect(0, 0, W, H);
    c.lineWidth = 3;
    const lvl = live ? recorder.level() : 0;
    c.strokeStyle = live ? (lvl > 0.15 ? '#3ccf7a' : '#f2c14e') : 'rgba(255,255,255,.25)';
    c.beginPath();
    if (live) {
      const w = recorder.waveform();
      for (let i = 0; i < w.length; i += 4) {
        const x = (i / w.length) * W;
        const y = H / 2 + ((w[i] - 128) / 128) * H * 0.9;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
    } else { c.moveTo(0, H / 2); c.lineTo(W, H / 2); }
    c.stroke();
    if (!live) {
      c.fillStyle = 'rgba(255,255,255,.45)';
      c.font = '22px Cairo, sans-serif';
      c.textAlign = 'center';
      c.fillText(document.body.classList.contains('is-touch') ? 'Maintiens le micro pour parler' : 'Maintiens Espace ou le micro pour parler', W / 2, H / 2 - 10);
    }
  }
}
