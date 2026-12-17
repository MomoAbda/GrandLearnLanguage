/**
 * Chef d'orchestre des conversations :
 * parole du joueur (micro ou clavier) → analyse d'intention → cerveau (LLM via
 * backend, sinon scripté) → validation des actions → application (argent, objets,
 * trajets, amitié, vocabulaire) → événements de quête → voix du PNJ synchronisée
 * (lunettes, gestes) → sous-titres et retours pédagogiques.
 * Gère aussi les conversations sociales avec les passants (scènes à plusieurs échanges).
 */
import * as THREE from 'three';
import type { NpcReply, Triple, Intent, Emotion } from '../data/schemas';
import type { Npc } from '../entities/Npc';
import { parse } from './IntentMatcher';
import { ScriptedBrain, lineReply, type Session } from './ScriptedBrain';
import { validateReply } from './ResponseValidator';
import { llm } from '../ai/LlmClient';
import type { NpcRequest } from '../ai/PromptBuilder';
import { getPack } from '../language/registry';
import { getState, setState, formatClock, type LogLine, type DialogueLogEntry } from '../state/store';
import { recorder } from '../speech/Recorder';
import { voiceClips } from '../speech/VoiceClips';
import { addItem, addMoney, addXp, addSkill, adjustFriendship, canAfford, learnWord, registerCombo, wordsInText } from '../state/progression';
import { ITEMS } from '../data/items';
import { bus } from '../core/EventBus';
import { quests } from '../quests/QuestEngine';
import { stt } from '../speech/Stt';
import { tts } from '../speech/Tts';
import { scorePronunciation, type WordScore } from '../speech/Pronunciation';
import { skeleton, similarity, fill, pick, normalize } from '../language/util';
import type { Input } from '../core/Input';
import type { SocialScene, SocialStep } from '../language/types';
import type { Talker } from '../ai/Crowd';
import type { Character } from '../entities/CharacterBuilder';
import { awardBadge } from '../state/progression';

export interface DialogueView {
  open(info: { name: string; nameAr: string; role: string; ambient?: boolean }): void;
  close(): void;
  npcLine(line: Triple, opts: { emotion: Emotion; words: string[] }): void;
  playerLine(text: string, words?: WordScore[]): void;
  feedback(fb: { score: number | null; errors: string[]; correction: string; word: Triple | null; understood: boolean }): void;
  suggestions(list: Triple[]): void;
  hint(line: Triple): void;
  thinking(on: boolean): void;
  setRecording(on: boolean): void;
  partial(text: string): void;
  focusKeyboard(message?: string): void;
}

export interface DialogueHooks {
  onOpen(npc: Npc | null, at: THREE.Vector3): void;
  onClose(): void;
  onRide(target: string): void;
  onRedirect(locationId: string): void;
}

/** Conversation sociale en cours avec un passant. */
interface Social {
  scene: SocialScene;
  step: number;
  tries: number;
  pos: THREE.Vector3;
  name: Triple;
  female: boolean;
  character: Character | null;
  /** Nombre d'échanges réussis (pour l'XP et les statistiques). */
  wins: number;
}

const newLogId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export class DialogueManager {
  npc: Npc | null = null;
  session: Session | null = null;
  social: Social | null = null;
  private brain = new ScriptedBrain();
  private busy = false;
  /** Phrase dite/écrite pendant que le PNJ parlait encore : traitée dès qu'il a fini (jamais perdue). */
  private pending: { text: string; meta: { typed: boolean; confidence?: number } } | null = null;
  /** Le joueur a coupé la parole : les répliques restantes s'affichent sans être lues. */
  private skipVoice = false;
  private recording = false;
  private model: Triple | null = null;
  private usedHelp = false;
  private queue: Triple[] = [];
  private pendingRide: string | null = null;
  private endAfter = false;
  private log: LogLine[] = [];
  /** Identité de la conversation en cours (journal / réécoute). */
  private logMeta: Pick<DialogueLogEntry, 'id' | 'name' | 'nameAr' | 'role' | 'voice'> = {};

  constructor(private view: DialogueView, private hooks: DialogueHooks) {
    bus.on('quest:line', ({ npcId, key }) => {
      const line = getPack().quests[key];
      if (!line) return;
      if (this.npc && (npcId === null || npcId === this.npc.id)) this.queue.push(line);
      else bus.emit('notify', { text: line.ar, kind: 'quest', sub: line.fr });
    });
  }

  get isOpen(): boolean { return !!this.npc || !!this.social; }

  // ------------------------------------------------------------------ ouverture / fermeture

  open(npc: Npc, playerPos: THREE.Vector3): void {
    if (this.isOpen) return;
    const s = getState();
    this.npc = npc;
    this.usedHelp = false;
    this.model = null;
    this.queue = [];
    this.log = [];
    this.endAfter = false;
    this.session = {
      npc: npc.sheet, turns: 0, failures: 0, offer: null, lastItem: null, haggled: {}, lastReply: null, history: [],
      firstMeeting: !(npc.id in s.friendship),
    };
    if (this.session.firstMeeting) adjustFriendship(npc.id, 1);
    setState((st) => ({ stats: { ...st.stats, conversations: st.stats.conversations + 1 } }));
    npc.beginTalk(playerPos);
    this.hooks.onOpen(npc, npc.worldPosition());
    const pack = getPack();
    const roleFr = pack.roleLabels[npc.sheet.domain.topics[0]]?.fr ?? npc.sheet.roleFr;
    this.logMeta = { id: newLogId(), name: npc.sheet.name, nameAr: npc.sheet.nameAr, role: roleFr };
    this.view.open({ name: npc.sheet.name, nameAr: npc.sheet.nameAr, role: roleFr });
    bus.emit('dialogue:open', { npcId: npc.id, initiatedByNpc: false });
    bus.emit('sfx', { name: 'open' });

    // le PNJ prend l'initiative : quête en attente, première rencontre, ou simple accueil
    const key = quests.openingLine(npc.id);
    const opening = key ? pack.quests[key] : this.session.firstMeeting ? pick(pack.npcs[npc.id]?.greet) : null;
    if (opening) void this.npcSpeaks(lineReply(fill(opening, { name: s.profile.name }), 'happy'));
    this.refreshSuggestions();
  }

  /** Un passant interpelle le joueur : phrase du pack « ambient » transformée en scène d'un échange. */
  openAmbient(index: number, at: THREE.Vector3, talker: Talker | null = null): void {
    const a = getPack().ambient[index];
    if (!a) return;
    const scene: SocialScene = {
      id: `ambient:${index}`, titleFr: 'Interpellation', level: 'A1',
      steps: [{ say: a.prompt, expect: [a.expect], ok: a.reply, model: a.expect === 'ask_time' ? undefined : pick(getPack().help[a.expect]) }],
    };
    this.openSocial(scene, at, talker);
  }

  /** Conversation sociale avec un passant ou un membre de groupe. */
  openSocial(scene: SocialScene, at: THREE.Vector3, talker: Talker | null): void {
    if (this.isOpen || !scene.steps.length) return;
    const fallbackName = { ar: 'واحد من الحومة', tr: 'wa7ed men l7ouma', fr: 'Un passant' };
    this.social = {
      scene, step: 0, tries: 0, pos: at.clone(), wins: 0,
      name: talker?.person.name ?? fallbackName, female: talker?.person.female ?? false, character: talker?.c ?? null,
    };
    this.usedHelp = false;
    this.model = null;
    this.log = [];
    this.hooks.onOpen(null, at);
    const who = talker ? talker.person.name : fallbackName;
    const role = talker?.role ?? (talker?.person.kid ? 'Enfant du quartier' : 'Habitant·e du quartier');
    this.logMeta = { id: newLogId(), name: who.fr, nameAr: who.ar, role: `${role} · ${scene.titleFr}`, voice: { gender: this.social.female ? 'f' : 'm', pitch: this.social.female ? 1.1 : 0.95 } };
    this.view.open({ name: who.fr, nameAr: who.ar, role: `${role} · ${scene.titleFr}`, ambient: true });
    bus.emit('sfx', { name: 'open' });
    void this.socialSay(this.socialStep()!.say, 'happy', true);
  }

  private socialStep(): SocialStep | null {
    return this.social ? this.social.scene.steps[this.social.step] ?? null : null;
  }

  /** Réponse modèle de l'étape sociale (l'heure réelle du jeu pour « quelle heure est-il ? »). */
  private socialModel(st: SocialStep): Triple | null {
    const pack = getPack();
    const name = getState().profile.name || 'Sami';
    if (st.model) return fill(st.model, { name, self: this.social?.name.ar });
    if (st.expect !== 'any' && st.expect.includes('ask_time')) {
      const c = getState().clock % 1440;
      return pack.time(Math.floor(c / 60), Math.floor((c % 60) / 5) * 5);
    }
    const first = st.expect === 'any' ? null : st.expect[0];
    return first ? pick(pack.help[first]) ?? null : null;
  }

  private socialSuggest(): void {
    const st = this.socialStep();
    const help = getState().settings.helpLevel;
    const m = st ? this.socialModel(st) : null;
    this.view.suggestions(help === 'immersion' || !m ? [] : [m]);
  }

  /** Le passant parle (sous-titres, voix genrée, gestes). */
  private async socialSay(line: Triple, emotion: Emotion, suggest = false, rate = 1): Promise<void> {
    const so = this.social;
    if (!so) return;
    const self = so.name;
    const l = fill(line, { name: getState().profile.name || '', self: self.ar });
    // les gabarits {self} en translittération / traduction prennent le prénom latin
    l.tr = l.tr.split(self.ar).join(self.tr);
    l.fr = l.fr.split(self.ar).join(self.fr);
    this.log.push({ who: 'npc', ...l });
    this.view.npcLine(l, { emotion, words: wordsInText(l.ar) });
    if (suggest) this.socialSuggest();
    const c = so.character;
    if (c) { c.setEmotion(emotion); if (emotion === 'happy' || emotion === 'laugh') c.playOnce('nod'); }
    if (this.skipVoice) return;
    await tts.speak(l.ar, { gender: so.female ? 'f' : 'm', pitch: so.female ? 1.1 : 0.95, rate, onAmp: (a) => { if (c) c.voiceAmp = a; } });
  }

  /** Journal des conversations (50 dernières, 40 répliques max) avec de quoi les réécouter. */
  private saveLog(npcId: string): void {
    if (!this.log.length) return;
    const lines = this.log.slice(-40);
    const entry: DialogueLogEntry = { npcId, t: getState().clock, lines, lang: getState().lang, ...this.logMeta };
    setState((s) => ({ dialogueLog: [entry, ...s.dialogueLog].slice(0, 50) }));
    if (lines.some((l) => l.who === 'player')) bus.emit('dialogue:logged', { id: entry.id ?? '' });
  }

  /** Réplique du joueur au journal, avec sa prise de voix si elle a été dite au micro. */
  private logPlayer(text: string, typed: boolean, score: number | null, better: Triple | null): LogLine {
    const line: LogLine = { who: 'player', ar: text, typed, score };
    if (better) line.better = { ar: better.ar, tr: better.tr, fr: better.fr };
    if (!typed) {
      const clip = recorder.takeClip();
      if (clip) { line.clip = `${this.logMeta.id}:${this.log.length}`; voiceClips.add(line.clip, clip); }
    }
    this.log.push(line);
    return line;
  }

  close(): void {
    if (!this.isOpen) return;
    this.pending = null;
    this.skipVoice = false;
    tts.stop();
    if (this.recording) { stt.cancel(); this.recording = false; this.view.setRecording(false); }
    const npc = this.npc;
    if (npc) {
      npc.endTalk();
      // journal des conversations (50 dernières)
      this.saveLog(npc.id);
      bus.emit('dialogue:close', { npcId: npc.id });
    }
    const so = this.social;
    if (so) {
      this.saveLog(`passant:${so.name.fr}`);
      if (so.character) { so.character.voiceAmp = 0; so.character.setEmotion('neutral', false); }
    }
    this.npc = null;
    this.session = null;
    this.social = null;
    this.view.close();
    this.hooks.onClose();
    bus.emit('sfx', { name: 'close' });
    if (this.pendingRide) { const t = this.pendingRide; this.pendingRide = null; this.hooks.onRide(t); }
  }

  // ------------------------------------------------------------------ entrées du joueur

  /** Appelé chaque frame : push-to-talk (Espace / V / bouton manette). */
  update(input: Input): void {
    if (!this.isOpen) return;
    if (input.wasPressed('talk')) void this.micDown();
    if (input.wasReleased('talk')) void this.micUp();
    if (input.wasPressed('pause')) this.close();
    if (input.wasPressed('help')) this.help();
    if (this.recording) this.view.partial(stt.partial);
  }

  async micDown(): Promise<void> {
    if (this.recording) return;
    // parler pendant que le PNJ parle : on lui coupe la parole (la phrase sera traitée ensuite)
    if (this.busy) { this.skipVoice = true; tts.stop(); }
    tts.stop();
    this.recording = true;
    this.view.setRecording(true);
    bus.emit('sfx', { name: 'mic_on' });
    bus.emit('speech:start', {});
    const ok = await stt.start();
    if (!ok && this.recording) {
      this.recording = false;
      this.view.setRecording(false);
      this.view.focusKeyboard('Micro ou reconnaissance vocale indisponible : écris ta réponse (arabe ou arabizi).');
    }
  }

  async micUp(): Promise<void> {
    if (!this.recording) return;
    this.recording = false;
    this.view.setRecording(false);
    bus.emit('sfx', { name: 'mic_off' });
    bus.emit('speech:end', {});
    this.view.thinking(true);
    const r = await stt.stop();
    this.view.thinking(false);
    if (!r.text) {
      this.view.focusKeyboard('Je n\'ai rien entendu… Réessaie (maintiens Espace) ou tape ta réponse.');
      return;
    }
    await this.playerSays(r.text, { typed: false, confidence: r.confidence });
  }

  /** Le joueur choisit une suggestion : elle devient la phrase modèle à prononcer. */
  chooseModel(line: Triple | null): void { this.model = line; }

  /** Aide : phrase modèle de l'étape en cours + suggestions (moins d'XP). */
  help(): void {
    if (!this.isOpen) return;
    this.usedHelp = true;
    setState((s) => ({ stats: { ...s.stats, helpUsed: s.stats.helpUsed + 1 } }));
    if (this.social) {
      const st = this.socialStep();
      const l = st ? this.socialModel(st) : null;
      if (l) { this.model = l; this.view.hint(l); }
      return;
    }
    const ctx = this.brainCtx();
    const k = ctx.step ? quests.helpLine(ctx.step.questId, ctx.step.step.id) : null;
    const line = k ? getPack().quests[k] : this.brain.hint(ctx);
    this.model = line;
    this.view.hint(line);
    this.view.suggestions(this.brain.suggestions(ctx));
  }

  /** Répéter (éventuellement lentement) la dernière réplique du PNJ. */
  repeat(slow: boolean): void {
    const last = this.session?.lastReply;
    if (this.social) {
      const st = this.socialStep();
      if (st) { this.skipVoice = false; void this.socialSay(st.say, 'neutral', false, slow ? 0.7 : 1); }
      addSkill('listening', 0.5);
      return;
    }
    const text = last?.npc_reply_target ?? null;
    if (!text) return;
    if (this.npc) void this.voice(text, slow ? 0.7 : 1);
    addSkill('listening', 0.5);
  }

  async playerSays(text: string, meta: { typed: boolean; confidence?: number }): Promise<void> {
    if (!text.trim()) return;
    if (this.busy) {
      this.pending = { text, meta };
      this.skipVoice = true;
      tts.stop();
      return;
    }
    this.skipVoice = false;
    if (this.social) {
      this.busy = true;
      try { await this.socialAnswer(text, meta); } finally { this.afterTurn(); }
      return;
    }
    if (!this.npc || !this.session) return;
    this.busy = true;
    const pack = getPack();
    const s = getState();
    const session = this.session;
    const npc = this.npc;
    try {
      // prononciation (si oral) : on compare à la phrase modèle ou à la suggestion la plus proche
      let pron: ReturnType<typeof scorePronunciation> | null = null;
      let target: Triple | null = null;
      if (!meta.typed) {
        const candidates = [this.model, ...this.brain.suggestions(this.brainCtx())].filter((x): x is Triple => !!x);
        const heardSk = skeleton(text);
        const best = candidates.map((c) => ({ c, sim: Math.max(similarity(skeleton(c.ar), heardSk), similarity(skeleton(c.tr), heardSk)) })).sort((a, b) => b.sim - a.sim)[0];
        if (best && (best.sim > 0.35 || best.c === this.model)) { pron = scorePronunciation(best.c, text, meta.confidence ?? 0.8); target = best.c; }
      }
      this.view.playerLine(text, pron?.words);
      const logged = this.logPlayer(text, meta.typed, pron ? pron.score : null, target ?? this.model);
      session.history.push({ who: 'player', text });

      const parsed = parse(text, pack, { playerName: s.profile.name });
      const step = quests.stepsForNpc(npc.id)[0] ?? null;
      const ctx = { pack, session, playerName: s.profile.name, step };
      const scripted = this.brain.reply(parsed, ctx);
      let reply: NpcReply = scripted;

      if (s.settings.useLlm && llm.status.llm) {
        this.view.thinking(true);
        const req: NpcRequest = {
          npcId: npc.id, lang: pack.id, playerText: text, sttConfidence: meta.confidence, typed: meta.typed,
          history: session.history.slice(-12, -1),
          context: {
            playerName: s.profile.name || 'Joueur', cefr: s.cefr, helpLevel: s.settings.helpLevel, money: s.money, clock: formatClock(),
            firstMeeting: session.firstMeeting, failures: session.failures,
            questStep: step ? { questId: step.questId, objectiveFr: step.step.objectiveFr, practice: step.step.practice } : null,
            offer: session.offer, haggled: session.haggled,
            scriptedHint: { ar: scripted.npc_reply_target, tr: scripted.npc_reply_translit, fr: scripted.npc_reply_fr },
          },
        };
        const r = await llm.reply(req);
        this.view.thinking(false);
        if (r) {
          // le moteur garde l'intention détectée hors-ligne si le LLM n'en trouve pas
          reply = { ...r, detected_intent: r.detected_intent === 'unknown' && scripted.player_understood ? scripted.detected_intent : r.detected_intent };
          if (r.game_actions.some((a) => a.type === 'charge')) session.offer = null;
          if (!r.suggested_replies.length) reply.suggested_replies = scripted.suggested_replies;
          session.lastReply = reply;
        }
      }
      reply = validateReply(reply, npc.sheet, session.haggled);
      session.turns++;
      session.firstMeeting = false;

      // ---- application des actions
      const noHelp = !this.usedHelp && !meta.typed;
      for (const a of reply.game_actions) {
        switch (a.type) {
          case 'give_item': if (a.item) addItem(a.item, a.qty ?? 1); break;
          case 'charge':
            if (a.amount) addMoney(-a.amount);
            if (a.item && a.item !== 'taxi_ride' && a.item !== 'bus_ticket') bus.emit('item:bought', { npcId: npc.id, item: a.item, qty: a.qty ?? 1, price: a.amount ?? 0, noHelp });
            break;
          case 'ride': if (a.target) { this.pendingRide = a.target; this.endAfter = true; } break;
          case 'redirect_to': if (a.target) this.hooks.onRedirect(a.target); break;
          case 'friendship': adjustFriendship(npc.id, a.amount ?? 1); break;
          case 'teach_word': if (a.target && !(a.target in getState().vocab)) learnWord(a.target, true); break;
          case 'set_flag':
            if (a.target?.startsWith('haggled:')) {
              const [, item, p] = a.target.split(':');
              session.haggled[item] = parseInt(p, 10);
              bus.emit('haggle:success', { npcId: npc.id });
              addXp(10, 'Marchandage réussi');
            }
            break;
          case 'end_conversation': this.endAfter = true; break;
          default: break;
        }
      }
      // ---- événements de progression (le moteur décide)
      const intent: Intent = reply.player_understood ? reply.detected_intent : 'unknown';
      bus.emit('dialogue:intent', { npcId: npc.id, intent, playerText: text, usedHelp: this.usedHelp });
      if (reply.player_understood && quests.pendingDelivery(npc.id)) quests.deliver(npc.id);

      // ---- récompenses pédagogiques
      if (reply.player_understood) {
        const base = meta.typed ? 2 : this.usedHelp ? 3 : 6;
        const pronBonus = pron ? Math.round(pron.score * 6) : 0;
        addXp(base + pronBonus, meta.typed ? 'Réponse écrite' : 'Réponse orale');
        addSkill(meta.typed ? 'vocabulary' : 'speaking', meta.typed ? 0.5 : 1);
        if (pron) addSkill('pronunciation', pron.score);
        const perfect = !meta.typed && !this.usedHelp && (pron ? pron.score > 0.7 : (meta.confidence ?? 0) > 0.6);
        registerCombo(perfect);
        if (perfect) setState((st) => ({ stats: { ...st.stats, perfectReplies: st.stats.perfectReplies + 1, wordsSpoken: st.stats.wordsSpoken + text.split(/\s+/).length } }));
        for (const w of wordsInText(text)) learnWord(w, true, true);
        bus.emit('sfx', { name: 'success' });
      } else {
        registerCombo(false);
        bus.emit('sfx', { name: 'fail' });
      }
      logged.understood = reply.player_understood;
      if (!logged.better && reply.language_feedback.correction) logged.better = { ar: reply.language_feedback.correction, tr: '', fr: '' };
      const word = reply.language_feedback.word_to_remember;
      const wordEntry = word ? pack.vocab.find((v) => v.id === word || v.ar === word) : undefined;
      this.view.feedback({
        score: pron ? pron.score : null,
        errors: reply.language_feedback.errors,
        correction: reply.language_feedback.correction,
        word: wordEntry ? { ar: wordEntry.ar, tr: wordEntry.tr, fr: wordEntry.fr } : null,
        understood: reply.player_understood,
      });
      this.model = null;
      this.usedHelp = false;

      await this.npcSpeaks(reply);
      // répliques de quête déclenchées par cette réponse
      while (this.queue.length && this.npc) {
        const l = this.queue.shift()!;
        await this.npcSpeaks(lineReply(fill(l, { name: getState().profile.name }), 'happy'));
      }
      this.refreshSuggestions(reply.suggested_replies);
      if (this.endAfter) setTimeout(() => this.close(), 900);
    } finally {
      this.afterTurn();
    }
  }

  /** Fin d'un tour : libère et traite une phrase dite pendant que l'interlocuteur parlait. */
  private afterTurn(): void {
    this.busy = false;
    this.view.thinking(false);
    const next = this.pending;
    this.pending = null;
    if (next && this.isOpen) void this.playerSays(next.text, next.meta);
  }

  // ------------------------------------------------------------------ voix et gestes du PNJ

  private async npcSpeaks(reply: NpcReply): Promise<void> {
    const npc = this.npc;
    if (!npc) return;
    const line: Triple = { ar: reply.npc_reply_target, tr: reply.npc_reply_translit, fr: reply.npc_reply_fr };
    this.log.push({ who: 'npc', ...line });
    this.session?.history.push({ who: 'npc', text: line.ar });
    npc.character.setEmotion(reply.emotion);
    this.gesture(reply);
    this.view.npcLine(line, { emotion: reply.emotion, words: wordsInText(line.ar) });
    await this.voice(line.ar, 1);
  }

  private async voice(text: string, rate: number): Promise<void> {
    const npc = this.npc;
    if (!npc || this.skipVoice) return;
    npc.setSpeaking(true);
    await tts.speak(text, { npc: npc.sheet, rate, onAmp: (a) => { npc.character.voiceAmp = a; } });
    if (this.npc === npc) npc.setSpeaking(false);
  }

  private gesture(reply: NpcReply): void {
    const c = this.npc?.character;
    if (!c || c.anim === 'sit' || c.anim === 'dominoes') return;
    const i = reply.detected_intent;
    if (reply.game_actions.some((a) => a.type === 'give_item')) c.playOnce('point');
    else if (reply.game_actions.some((a) => a.type === 'redirect_to')) c.playOnce('point');
    else if (!reply.player_understood) c.playOnce('shrug');
    else if (i === 'greet' || i === 'goodbye') c.playOnce('wave');
    else if (i === 'yes' || i === 'thanks' || i === 'introduce_self') c.playOnce('nod');
    else if (i === 'no' || reply.emotion === 'annoyed') c.playOnce('shake');
    else if (reply.emotion === 'laugh') c.play('laugh', 0.2);
  }

  // ------------------------------------------------------------------ passants

  /** Réponse du joueur dans une conversation sociale : on avance quoi qu'il arrive (jamais de blocage). */
  private async socialAnswer(text: string, meta: { typed: boolean; confidence?: number }): Promise<void> {
    const so = this.social!;
    const st = this.socialStep();
    if (!st) return;
    const pack = getPack();
    const model = this.model ?? this.socialModel(st);
    const pron = !meta.typed && model ? scorePronunciation(model, text, meta.confidence ?? 0.8) : null;
    this.view.playerLine(text, pron?.words);
    const logged = this.logPlayer(text, meta.typed, pron ? pron.score : null, model);
    const parsed = parse(text, pack, { playerName: getState().profile.name });
    const words = normalize(text).split(/\s+/).filter(Boolean);
    let ok: boolean;
    if (st.expect === 'any') ok = words.length >= 2 || (words.length === 1 && words[0].length >= 3);
    else ok = st.expect.some((e) => parsed.intents.includes(e))
      || (st.expect.includes('ask_time') && parsed.numbers.length > 0)
      || (st.expect.includes('ask_direction') && parsed.location !== null)
      || (st.expect.includes('introduce_self') && !!parsed.name);
    bus.emit('dialogue:intent', { npcId: `passant:${so.scene.id}`, intent: parsed.primary, playerText: text, usedHelp: this.usedHelp });
    logged.understood = ok;

    if (!ok && so.tries < 1) {
      so.tries++;
      registerCombo(false);
      const simp = pick(pack.generic.simplify);
      if (model) { this.model = model; this.view.hint(model); }
      this.view.feedback({ score: pron ? pron.score : null, errors: ['Réponse pas encore comprise : essaie la phrase modèle.'], correction: model?.ar ?? '', word: null, understood: false });
      if (simp && model) await this.socialSay(fill(simp, { hint: model.ar }), 'thinking', false, 0.85);
      return;
    }

    // réaction : bonne réponse, réponse « non », ou le passant enchaîne gentiment
    const saidNo = parsed.intents.includes('no') && !parsed.intents.includes('yes');
    const reaction = ok ? (saidNo && st.okNo ? st.okNo : st.ok) : pick(pack.socialSkip) ?? st.ok;
    if (ok) {
      so.wins++;
      const xp = (meta.typed ? 4 : 10) - (this.usedHelp ? 2 : 0) + (pron && pron.score >= 0.8 ? 4 : 0);
      addXp(Math.max(2, xp), 'Conversation avec un passant');
      addSkill(meta.typed ? 'vocabulary' : 'speaking', meta.typed ? 0.5 : 1);
      addSkill('listening', 0.5);
      const combo = registerCombo(!meta.typed && !this.usedHelp);
      if (combo >= 3) bus.emit('fx:celebrate', { big: false });
      bus.emit('sfx', { name: 'success' });
      // un mot nouveau de la phrase modèle rejoint le carnet
      const fresh = model ? wordsInText(model.ar).find((w) => !(w in getState().vocab)) : undefined;
      if (fresh) learnWord(fresh, true);
      if (st.sale) this.socialSale(st.sale);
    }
    this.view.feedback({
      score: pron ? pron.score : null, errors: [], correction: ok ? '' : model?.ar ?? '',
      word: null, understood: ok,
    });
    this.model = null;
    this.usedHelp = false;
    await this.socialSay(reaction, ok ? 'happy' : 'neutral');
    if (this.social !== so) return;

    so.step++;
    so.tries = 0;
    const next = this.socialStep();
    if (next) { await this.socialSay(next.say, 'happy', true); return; }

    // fin de la rencontre
    const bye = pick(pack.socialBye);
    this.view.suggestions([]);
    const n = (getState().stats.encounters ?? 0) + 1;
    setState((s) => ({ stats: { ...s.stats, encounters: n } }));
    if (so.wins === so.scene.steps.length && so.scene.steps.length > 1) addXp(8, 'Rencontre réussie');
    if (n === 5) awardBadge('sociable', 'Sociable : 5 rencontres dans le quartier');
    if (n === 20) awardBadge('papillon', 'Papillon social : 20 rencontres');
    if (bye) await this.socialSay(bye, 'happy');
    so.character?.playOnce('wave');
    setTimeout(() => { if (this.social === so) this.close(); }, 1200);
  }

  /** Achat chez un marchand : on paie le prix de base et l'objet rejoint le sac. */
  private socialSale(itemId: string): void {
    const def = ITEMS.find((i) => i.id === itemId);
    if (!def) return;
    const label = getPack().items[itemId];
    const name = label ? `${label.fr} (${label.ar})` : itemId;
    if (!canAfford(def.basePrice)) {
      // jeu bienveillant : le marchand fait crédit… et le dit
      bus.emit('notify', { text: `Pas assez de dinars : le marchand t'offre ${name} cette fois-ci !`, kind: 'info' });
    } else {
      addMoney(-def.basePrice);
      bus.emit('sfx', { name: 'coin' });
      bus.emit('notify', { text: `${def.icon} ${name} — ${def.basePrice} DA`, kind: 'money' });
    }
    addItem(itemId, 1);
    addSkill('vocabulary', 0.5);
  }

  // ------------------------------------------------------------------ utilitaires

  private brainCtx() {
    const pack = getPack();
    return { pack, session: this.session!, playerName: getState().profile.name, step: this.npc ? quests.stepsForNpc(this.npc.id)[0] ?? null : null };
  }

  private refreshSuggestions(list?: Triple[]): void {
    if (!this.session) return;
    const help = getState().settings.helpLevel;
    if (help === 'immersion') { this.view.suggestions([]); return; }
    const l = list && list.length ? list : this.brain.suggestions(this.brainCtx());
    this.view.suggestions(help === 'partial' ? l.slice(0, 1) : l);
  }

  /** Utilisé par l'UI : le mot est-il connu (motif ou glossaire) ? */
  isKnownWord(w: string): boolean {
    const pack = getPack();
    const n = normalize(w).trim();
    return pack.vocab.some((v) => normalize(v.ar).trim() === n || normalize(v.tr).trim() === n);
  }
}
