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
import { h, clear, arText } from './dom';
import { getState } from '../state/store';
import { getPack } from '../language/registry';
import { recorder } from '../speech/Recorder';
import { normalize } from '../language/util';
import { bus } from '../core/EventBus';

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
    this.root.append(this.head, this.npcBox, this.partialBox, this.playerBox, this.fbBox, this.hintBox, this.suggBox, controls, this.kbdMsg);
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
      h('button', { class: 'btn small ghost close', onclick: () => this.mgr.close() }, 'Quitter (Échap)'),
    );
    clear(this.npcBox, h('div', { class: 'fr' }, info.ambient ? '' : 'Parle-lui ! Maintiens Espace (ou le micro) pour parler.'));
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
    this.root.classList.add('hidden');
    document.body.classList.remove('dlg-open');
    this.input.blur();
    cancelAnimationFrame(this.raf);
  }

  /** Découpe la phrase arabe en mots survolables (traduction du glossaire). */
  private arWords(text: string): HTMLElement {
    const s = getState().settings;
    const pack = getPack();
    const span = h('div', { class: 'ar' });
    for (const w of text.split(/(\s+)/)) {
      if (!w.trim()) { span.append(w); continue; }
      const n = normalize(w).trim();
      const v = pack.vocab.find((e) => e.ar.split('/').some((f) => normalize(f).trim() === n));
      span.append(v ? h('span', { class: 'w', title: `${v.tr} — ${v.fr}` }, arText(w, s.showHarakat || !pack.hasHarakat)) : arText(w, s.showHarakat || !pack.hasHarakat));
    }
    return span;
  }

  npcLine(line: Triple, opts: { emotion: Emotion; words: string[] }): void {
    const s = getState().settings;
    const immersion = s.helpLevel === 'immersion';
    const emo = EMOJI_FREE_EMOTION[opts.emotion];
    clear(this.npcBox, ...[
      this.arWords(line.ar),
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
    if (fb.word) this.fbBox.append(h('span', { class: 'word' }, '📒 ', h('span', { class: 'ar' }, fb.word.ar), ` ${fb.word.tr} = ${fb.word.fr}`));
    this.fbBox.classList.remove('hidden');
  }

  suggestions(list: Triple[]): void {
    const s = getState().settings;
    clear(this.suggBox);
    for (const l of list) {
      const b = h('button', { class: 'sugg', title: 'Clique pour la choisir comme modèle, puis dis-la (Espace). Double-clic : l\'envoyer telle quelle.' },
        h('span', { class: 'ar' }, arText(l.ar, s.showHarakat)),
        s.showTranslit ? h('span', { class: 'tr' }, l.tr) : null,
        s.helpLevel === 'full' ? h('span', { class: 'fr' }, l.fr) : null);
      b.addEventListener('click', () => {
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
    const s = getState().settings;
    clear(this.hintBox, 
      h('div', { class: 'fr', style: 'font-size:.8em' }, '💡 Essaie de dire :'),
      h('div', { class: 'ar' }, arText(line.ar, s.showHarakat)),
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
      c.fillText('Maintiens Espace ou le micro pour parler', W / 2, H / 2 - 10);
    }
  }
}
