/**
 * Réécoute des conversations (Journal → Conversations).
 * - Liste des dernières conversations : qui, où, quand, comment ça s'est passé.
 * - Réécoute : chaque réplique avec la voix de son personnage (et ta propre voix si
 *   tu as parlé au micro pendant cette partie), surlignée pendant la lecture ;
 *   texte masquable pour un pur exercice d'écoute, traduction, vitesse lente.
 * - « Rejouer mon rôle » : les habitants redisent leurs répliques, et à chaque tour
 *   c'est à toi de redire la tienne (ou la phrase modèle), notée mot par mot.
 */
import { h, clear } from './dom';
import { getState, formatClock, type DialogueLogEntry, type LogLine } from '../state/store';
import { NPC_BY_ID } from '../data/npcs';
import { tts } from '../speech/Tts';
import { stt } from '../speech/Stt';
import { voiceClips } from '../speech/VoiceClips';
import { scorePronunciation, type PronunciationResult } from '../speech/Pronunciation';
import { arDisplayFor } from '../language/display';
import { isArabicScript } from '../language/util';
import { recordOral } from '../state/progression';
import { bus } from '../core/EventBus';
import type { LangId, Triple } from '../data/schemas';

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const keyOf = (e: DialogueLogEntry) => e.id ?? `${e.t}:${e.npcId}`;
const pct = (x: number) => `${Math.round(x * 100)} %`;

interface RoleResult { score: number; heard: string; result: PronunciationResult | null; skipped?: boolean }

export class Replay {
  private key: string | null = null;
  private showText = true;
  private showFr = true;
  private slow = false;
  /** Lecture en cours : jeton (annule les lectures précédentes) et réplique jouée. */
  private token = 0;
  private cur: number | null = null;
  private mode: 'all' | 'role' | null = null;
  /** Réplique du joueur attendue en mode rôle. */
  private waiting: number | null = null;
  private role: Record<number, RoleResult> = {};
  private revealed = new Set<number>();
  private recording = false;
  private error = '';
  private stopClip: (() => void) | null = null;
  private body: HTMLElement | null = null;
  keyDown?: (e: KeyboardEvent) => void;
  keyUp?: (e: KeyboardEvent) => void;

  constructor(private rerender: () => void) {}

  /** Arrête toute lecture (fermeture du journal, changement d'onglet). */
  stop(): void {
    this.token++;
    this.cur = null;
    this.mode = null;
    this.waiting = null;
    tts.stop();
    this.stopClip?.();
    this.stopClip = null;
    if (this.recording) { this.recording = false; stt.cancel(); bus.emit('speech:end', {}); }
  }

  reset(): void { this.stop(); this.key = null; this.role = {}; this.revealed.clear(); }

  /** Ouvre directement une conversation (ex. la dernière). */
  select(key: string | null): void { this.reset(); this.key = key; }

  private entry(): DialogueLogEntry | null {
    return this.key ? getState().dialogueLog.find((e) => keyOf(e) === this.key) ?? null : null;
  }

  render(b: HTMLElement): void {
    this.body = b;
    const e = this.entry();
    if (!e) { this.key = null; this.list(b); return; }
    this.detail(b, e);
  }

  // ------------------------------------------------------------------ liste
  private list(b: HTMLElement): void {
    const log = getState().dialogueLog;
    if (!log.length) {
      clear(b, h('p', { class: 'fr' }, 'Tes conversations apparaîtront ici : parle à un habitant ou à un passant, puis reviens pour la réécouter, la relire avec la traduction et rejouer ton rôle.'));
      return;
    }
    clear(b,
      h('p', { class: 'fr rp-intro' }, 'Réécoute tes dernières conversations, relis-les avec la traduction, puis rejoue ton rôle pour t\'entraîner. Ta propre voix est gardée tant que le jeu reste ouvert.'),
      h('div', { class: 'rp-list' }, ...log.map((e) => this.card(e))));
  }

  private card(e: DialogueLogEntry): HTMLElement {
    const mine = e.lines.filter((l) => l.who === 'player');
    const theirs = e.lines.length - mine.length;
    const scored = mine.filter((l) => typeof l.score === 'number') as (LogLine & { score: number })[];
    const avg = scored.length ? scored.reduce((a, l) => a + l.score, 0) / scored.length : null;
    const understood = mine.filter((l) => l.understood).length;
    const voices = mine.filter((l) => voiceClips.get(l.clip)).length;
    const open = () => { this.select(keyOf(e)); this.rerender(); this.body?.scrollTo?.(0, 0); };
    return h('div', { class: 'rp-card', role: 'button', tabindex: '0', onclick: open, onkeydown: (ev: Event) => { if ((ev as KeyboardEvent).key === 'Enter') open(); } },
      h('div', { class: 'rp-who' }, h('span', { class: 'rp-av' }, e.npcId.startsWith('passant:') ? '🚶' : '🧑'),
        h('div', {}, h('b', {}, this.nameOf(e)), e.nameAr ? h('span', { class: 'ar rp-nar' }, e.nameAr) : null,
          h('small', {}, [e.role, `Jour ${Math.floor(e.t / 1440) + 1} · ${formatClock(e.t)}`].filter(Boolean).join(' · ')))),
      h('div', { class: 'rp-stats' },
        h('span', { class: 'chip' }, `💬 ${theirs} · toi ${mine.length}`),
        mine.some((l) => l.understood !== undefined) ? h('span', { class: 'chip' }, `✓ ${understood}/${mine.length} compris`) : null,
        avg !== null ? h('span', { class: 'chip' }, `🎙 ${pct(avg)}`) : null,
        voices ? h('span', { class: 'chip' }, '🔊 ta voix') : null,
        h('span', { class: 'rp-go' }, '▶')));
  }

  private nameOf(e: DialogueLogEntry): string {
    return e.name ?? NPC_BY_ID[e.npcId]?.name ?? e.npcId.replace(/^passant:/, '');
  }

  // ------------------------------------------------------------------ détail
  private lang(e: DialogueLogEntry): LangId { return e.lang ?? getState().lang; }

  private detail(b: HTMLElement, e: DialogueLogEntry): void {
    const s = getState().settings;
    const lines = e.lines;
    const playing = this.mode !== null;
    const toggle = (label: string, on: boolean, set: () => void, title: string) =>
      h('button', { class: `chip-btn small${on ? ' on' : ''}`, 'aria-pressed': String(on), title, onclick: () => { set(); this.rerender(); } }, label);
    const roleDone = Object.keys(this.role).length;
    const playerCount = lines.filter((l) => l.who === 'player').length;
    clear(b,
      h('div', { class: 'row-between rp-top' },
        h('button', { class: 'btn small ghost', onclick: () => { this.reset(); this.rerender(); } }, '← Conversations'),
        h('div', { class: 'rp-title' }, h('b', {}, this.nameOf(e)), h('small', {}, `Jour ${Math.floor(e.t / 1440) + 1} · ${formatClock(e.t)}`))),
      h('div', { class: 'rp-controls' },
        playing
          ? h('button', { class: 'btn small', onclick: () => { this.stop(); this.rerender(); } }, '⏹ Arrêter')
          : h('button', { class: 'btn small gold', onclick: () => void this.playFrom(e, 0, 'all') }, '▶ Tout réécouter'),
        playerCount && !playing ? h('button', { class: 'btn small teal', onclick: () => { this.role = {}; this.revealed.clear(); void this.playFrom(e, 0, 'role'); } }, '🎭 Rejouer mon rôle') : null,
        h('span', { class: 'rp-toggles' },
          toggle('Texte', this.showText, () => { this.showText = !this.showText; }, 'Masquer le texte pour t\'entraîner à comprendre à l\'oreille'),
          toggle('Traduction', this.showFr, () => { this.showFr = !this.showFr; }, 'Afficher la traduction française'),
          toggle('🐢 Lent', this.slow, () => { this.slow = !this.slow; }, 'Réécouter plus lentement'))),
      this.mode === 'role' ? h('p', { class: 'rp-hint' }, `🎭 Les habitants redisent leurs répliques ; à chaque fois que c'est ton tour, redis la tienne. ${roleDone}/${playerCount}`) : null,
      !this.showText ? h('p', { class: 'rp-hint' }, '👂 Mode écoute : le texte est caché. Touche « Voir » sur une réplique pour vérifier ce que tu as compris.') : null,
      h('div', { class: 'rp-lines' }, ...lines.map((l, i) => this.line(e, l, i, s.showTranslit))),
      this.mode === null && roleDone && roleDone >= playerCount ? this.roleSummary() : null);
    this.highlight();
  }

  private line(e: DialogueLogEntry, l: LogLine, i: number, showTr: boolean): HTMLElement {
    const lang = this.lang(e);
    const npc = l.who === 'npc';
    const hidden = !this.showText && !this.revealed.has(i);
    const cls = `rp-line ${npc ? 'npc' : 'me'}${this.cur === i ? ' playing' : ''}${this.waiting === i ? ' waiting' : ''}`;
    if (!npc && this.mode === 'role' && this.waiting === i) return h('div', { class: cls, 'data-i': String(i) }, this.roleTurn(e, l, i));
    const arabic = isArabicScript(l.ar);
    const text = npc || arabic ? h('div', { class: 'ar rp-ar', dir: 'rtl', lang: 'ar' }, npc ? arDisplayFor({ ar: l.ar, tr: l.tr }, lang) : l.ar) : h('div', { class: 'rp-azi' }, l.ar);
    const clip = voiceClips.get(l.clip);
    const r = this.role[i];
    const action = npc
      ? h('button', { class: 'icon-btn', 'aria-label': 'Réécouter cette réplique', onclick: () => void this.playOne(e, i) }, '🔊')
      : clip ? h('button', { class: 'chip-btn small', onclick: () => void this.playOne(e, i) }, '▶ ma voix')
        : arabic ? h('button', { class: 'icon-btn', 'aria-label': 'Écouter ta phrase', onclick: () => void this.playOne(e, i) }, '🔊') : null;
    return h('div', { class: cls, 'data-i': String(i) },
      h('div', { class: 'rp-who-small' }, npc ? this.nameOf(e) : 'Toi',
        !npc && l.typed ? h('span', { class: 'rp-tag' }, '⌨️ écrit') : null,
        !npc && typeof l.score === 'number' ? h('span', { class: `rp-tag ${l.score >= 0.7 ? 'ok' : 'ko'}` }, `🎙 ${pct(l.score)}`) : null,
        !npc && l.understood !== undefined ? h('span', { class: `rp-tag ${l.understood ? 'ok' : 'ko'}` }, l.understood ? '✓ compris' : '↻ pas compris') : null,
        action ? h('span', { class: 'rp-act' }, action) : null),
      hidden
        ? h('div', { class: 'rp-hidden' }, '🔊 · · · · · ·', h('button', { class: 'chip-btn small', onclick: (ev: Event) => { ev.stopPropagation(); this.revealed.add(i); this.rerender(); } }, 'Voir'))
        : h('div', { class: 'rp-body' }, text,
          npc && showTr && l.tr ? h('div', { class: 'tr' }, l.tr) : null,
          npc && this.showFr && l.fr ? h('div', { class: 'fr' }, l.fr) : null),
      !npc && l.better && !hidden && this.showBetter(l) ? this.betterLine(e, l.better) : null,
      r ? this.roleResult(r) : null);
  }

  /** La phrase modèle est utile si la réplique était écrite, mal comprise ou mal prononcée. */
  private showBetter(l: LogLine): boolean {
    if (!l.better || l.better.ar === l.ar) return false;
    return !!l.typed || l.understood === false || (typeof l.score === 'number' && l.score < 0.85) || !isArabicScript(l.ar);
  }

  private betterLine(e: DialogueLogEntry, b: { ar: string; tr: string; fr: string }): HTMLElement {
    const lang = this.lang(e);
    return h('div', { class: 'rp-better' },
      h('span', { class: 'lbl' }, '💡 Phrase modèle : '),
      h('bdi', { class: 'ar', dir: 'rtl', lang: 'ar' }, arDisplayFor(b, lang)),
      b.tr ? h('span', { class: 'tr' }, ` ${b.tr}`) : null,
      h('button', { class: 'icon-btn', 'aria-label': 'Écouter la phrase modèle', onclick: () => void tts.speak(b.ar, { lang, rate: this.slow ? 0.7 : 1 }) }, '🔊'));
  }

  // ------------------------------------------------------------------ lecture
  private rate(): number { return this.slow ? 0.7 : 1; }

  private async say(e: DialogueLogEntry, l: LogLine): Promise<void> {
    const lang = this.lang(e);
    if (l.who === 'npc') {
      const sheet = NPC_BY_ID[e.npcId];
      const v = e.voice ?? { gender: 'm' as const, pitch: 1 };
      await tts.speak(l.ar, sheet ? { npc: sheet, lang, rate: this.rate() } : { gender: v.gender, pitch: v.pitch, lang, rate: this.rate() });
      return;
    }
    const clip = voiceClips.get(l.clip);
    if (clip) {
      const p = voiceClips.play(clip, this.slow ? 0.8 : 1);
      this.stopClip = p.stop;
      await p.done;
      this.stopClip = null;
      return;
    }
    if (isArabicScript(l.ar)) { await tts.speak(l.ar, { gender: 'f', pitch: 1.05, lang, rate: this.rate() }); return; }
    await pause(Math.min(2500, 400 + l.ar.length * 45));
  }

  private async playOne(e: DialogueLogEntry, i: number): Promise<void> {
    this.stop();
    const token = this.token;
    this.cur = i;
    this.highlight();
    await this.say(e, e.lines[i]);
    if (token === this.token) { this.cur = null; this.highlight(); }
  }

  private async playFrom(e: DialogueLogEntry, start: number, mode: 'all' | 'role'): Promise<void> {
    this.stop();
    const token = this.token;
    this.mode = mode;
    this.rerender();
    for (let i = start; i < e.lines.length; i++) {
      if (token !== this.token) return;
      const l = e.lines[i];
      if (mode === 'role' && l.who === 'player') {
        this.cur = null;
        this.waiting = i;
        this.rerender();
        return; // reprend après la réponse du joueur (ou « Passer »)
      }
      this.cur = i;
      this.highlight();
      await this.say(e, l);
      if (token !== this.token) return;
      await pause(l.who === 'npc' ? 450 : 300);
    }
    if (token !== this.token) return;
    this.cur = null;
    this.mode = null;
    this.waiting = null;
    if (mode === 'role') bus.emit('sfx', { name: 'quest' });
    this.rerender();
  }

  /** Surligne la réplique en cours sans tout redessiner, et la garde visible. */
  private highlight(): void {
    const b = this.body;
    if (!b) return;
    b.querySelectorAll('.rp-line.playing').forEach((el) => el.classList.remove('playing'));
    const target = this.cur !== null ? this.cur : this.waiting;
    if (this.cur !== null) b.querySelector(`.rp-line[data-i="${this.cur}"]`)?.classList.add('playing');
    if (target !== null) b.querySelector(`.rp-line[data-i="${target}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // ------------------------------------------------------------------ mon rôle
  private target(l: LogLine): Triple {
    if (l.better) return { ar: l.better.ar, tr: l.better.tr || l.better.ar, fr: l.better.fr };
    return { ar: l.ar, tr: l.ar, fr: '' };
  }

  private roleTurn(e: DialogueLogEntry, l: LogLine, i: number): HTMLElement {
    const lang = this.lang(e);
    const t = this.target(l);
    const show = this.revealed.has(i);
    const mic = h('button', { class: `mic big-mic${this.recording ? ' rec' : ''}`, title: 'Maintiens pour parler', 'aria-label': 'Maintiens pour parler' }, '🎙');
    const down = async (ev: Event) => {
      ev.preventDefault();
      if (this.recording) return;
      tts.stop();
      this.recording = true; this.error = '';
      mic.classList.add('rec');
      status.textContent = 'Je t\'écoute… relâche quand tu as fini.';
      bus.emit('sfx', { name: 'mic_on' });
      bus.emit('speech:start', {});
      const ok = await stt.start();
      if (!ok && this.recording) {
        this.recording = false;
        bus.emit('speech:end', {});
        this.error = 'Micro indisponible ici : écoute la phrase, puis touche « Passer ».';
        this.rerender();
      }
    };
    const up = async (ev: Event) => {
      ev.preventDefault();
      if (!this.recording) return;
      this.recording = false;
      mic.classList.remove('rec');
      status.textContent = 'Analyse…';
      bus.emit('sfx', { name: 'mic_off' });
      bus.emit('speech:end', {});
      const r = await stt.stop();
      if (this.waiting !== i) return;
      if (!r.text) { this.error = 'Je n\'ai rien entendu… réessaie, ou touche « Passer ».'; this.rerender(); return; }
      const res = scorePronunciation(t, r.text, r.confidence || 0.7);
      this.role[i] = { score: res.score, heard: r.text, result: res };
      recordOral(res.score);
      bus.emit('sfx', { name: res.score >= 0.7 ? 'success' : 'fail' });
      this.next(e, i);
    };
    mic.addEventListener('pointerdown', (ev) => void down(ev));
    mic.addEventListener('pointerup', (ev) => void up(ev));
    mic.addEventListener('pointercancel', (ev) => void up(ev));
    mic.addEventListener('pointerleave', (ev) => { if ((ev as PointerEvent).buttons) void up(ev); });
    mic.addEventListener('contextmenu', (ev) => ev.preventDefault());
    this.keyDown = (ev: KeyboardEvent) => { if (ev.code === 'Space' && !ev.repeat && this.waiting === i) void down(ev); };
    this.keyUp = (ev: KeyboardEvent) => { if (ev.code === 'Space' && this.waiting === i) void up(ev); };
    const status = h('div', { class: 'fr rp-status' }, this.error || (document.body.classList.contains('is-touch') ? 'Maintiens le micro et dis ta réplique.' : 'Maintiens le micro (ou Espace) et dis ta réplique.'));
    return h('div', { class: 'rp-turn' },
      h('div', { class: 'rp-who-small' }, '🎭 À toi !'),
      l.fr || t.fr ? h('div', { class: 'fr' }, `Ce que tu voulais dire : « ${t.fr || l.fr} »`) : null,
      show
        ? h('div', { class: 'rp-body' }, h('div', { class: 'ar rp-ar', dir: 'rtl', lang: 'ar' }, arDisplayFor(t, lang)), t.tr && t.tr !== t.ar ? h('div', { class: 'tr' }, t.tr) : null)
        : h('button', { class: 'chip-btn small', onclick: () => { this.revealed.add(i); this.rerender(); } }, '👁 Voir la phrase'),
      h('div', { class: 'row-center', style: 'gap:6px;margin-top:6px' },
        h('button', { class: 'btn small ghost', onclick: () => void tts.speak(t.ar, { lang, rate: 0.75 }) }, '🔊 Souffle-moi'),
        h('button', { class: 'btn small ghost', onclick: () => { this.role[i] = { score: 0, heard: '', result: null, skipped: true }; this.next(e, i); } }, 'Passer ⏭')),
      h('div', { class: 'oral-mic' }, mic, status));
  }

  private next(e: DialogueLogEntry, i: number): void {
    this.waiting = null;
    this.error = '';
    this.keyDown = undefined;
    this.keyUp = undefined;
    void this.playFrom(e, i + 1, 'role').then(() => undefined);
    // playFrom remet mode à 'role' : on garde le mode actif pendant la suite
  }

  private roleResult(r: RoleResult): HTMLElement {
    if (r.skipped) return h('div', { class: 'rp-result skip' }, '⏭ Passé');
    return h('div', { class: `rp-result ${r.score >= 0.7 ? 'ok' : 'ko'}` },
      h('b', {}, `🎭 ${pct(r.score)}`),
      r.result ? h('span', { class: 'rp-words' }, ...r.result.words.map((w) => h('span', { class: `w-${w.status}` }, w.word))) : null,
      h('small', {}, `Entendu : « ${r.heard} »`));
  }

  private roleSummary(): HTMLElement {
    const done = Object.values(this.role).filter((r) => !r.skipped);
    const avg = done.length ? done.reduce((a, r) => a + r.score, 0) / done.length : 0;
    const msg = !done.length ? 'Tu as passé toutes tes répliques : réessaie en t\'aidant de « Souffle-moi ».'
      : avg >= 0.85 ? 'Superbe ! Tu pourrais refaire cette conversation pour de vrai.'
        : avg >= 0.65 ? 'Bien joué ! Réécoute les mots en orange et en rouge, puis rejoue.'
          : 'Courage : réécoute la conversation lentement, puis rejoue ton rôle.';
    return h('div', { class: `quiz-result ${avg >= 0.7 ? 'ok' : 'ko'} rp-summary` },
      h('b', {}, done.length ? `🎭 Ton rôle : ${pct(avg)} en moyenne (${done.length} réplique${done.length > 1 ? 's' : ''})` : '🎭 Rôle terminé'),
      h('div', { class: 'fr' }, msg),
      h('button', { class: 'btn small teal', style: 'margin-top:8px', onclick: () => { const e = this.entry(); if (e) { this.role = {}; this.revealed.clear(); void this.playFrom(e, 0, 'role'); } } }, '🔁 Rejouer'));
  }
}
