/**
 * Cerveau scripté (hors-ligne) : produit EXACTEMENT le même format NpcReply que le
 * LLM, à partir des répliques du pack de langue et de la fiche du PNJ.
 * Gère : salutations, présentations, prix, commandes, offre en attente,
 * marchandage, paiement, trajets taxi/bus, heure, directions, foot, symptômes,
 * hors-domaine (redirection en personnage), incompréhension et simplification.
 */
import type { Intent, NpcReply, NpcSheet, QuestStep, Triple, GameAction, Emotion, Topic } from '../data/schemas';
import type { LanguagePack, GenericKey } from '../language/types';
import { fill, pick } from '../language/util';
import type { Parsed } from './IntentMatcher';
import { LOCATIONS, LOCATION_BY_ID } from '../data/locations';
import { gameHour, getState } from '../state/store';
import { wordsInText } from '../state/progression';

export interface Offer { kind: 'buy' | 'ride'; item: string; qty: number; unit: number; target?: string }

/** État d'une conversation (vit dans DialogueManager). */
export interface Session {
  npc: NpcSheet;
  turns: number;
  failures: number;
  offer: Offer | null;
  lastItem: string | null;
  haggled: Record<string, number>;
  lastReply: NpcReply | null;
  history: { who: 'player' | 'npc'; text: string }[];
  firstMeeting: boolean;
}

export interface BrainContext {
  pack: LanguagePack;
  session: Session;
  playerName: string;
  /** Étape de quête en cours qui concerne ce PNJ (pour l'aide contextuelle). */
  step: { questId: string; step: QuestStep } | null;
}

/** Objet associé aux intentions « métier ». */
const INTENT_ITEM: Partial<Record<Intent, string[]>> = {
  buy_sim: ['sim_card', 'phone_credit'], register: ['registration'], open_account: ['account'], send_letter: ['stamp', 'envelope'],
  car_problem: ['tire_repair'], destination: ['taxi_ride', 'bus_ticket'],
};

export class ScriptedBrain {
  reply(parsed: Parsed, ctx: BrainContext): NpcReply {
    const { pack, session } = ctx;
    const npc = session.npc;
    const lines = pack.npcs[npc.id];
    const seed = session.turns * 7 + npc.id.length;
    const gen = (k: GenericKey, vars: Record<string, Triple | string | number | undefined> = {}) => fill(pick(pack.generic[k], seed) ?? { ar: '…', tr: '…', fr: '…' }, vars);
    const itemName = (id: string, qty = 1): Triple => {
      const it = pack.items[id];
      if (!it) return { ar: id, tr: id, fr: id };
      return qty > 1 && it.plural ? it.plural : it;
    };
    const priceOf = (id: string) => session.haggled[id] ?? npc.inventory.find((i) => i.item === id)?.price;
    const sells = (id: string) => npc.inventory.some((i) => i.item === id);

    const out: Triple[] = [];
    const actions: GameAction[] = [];
    let emotion: Emotion = 'neutral';
    let understood = true;
    const intent = parsed.primary;
    const inDomain = (i: Intent) => npc.domain.intents.includes(i);

    // ------------------------------------------------ hors domaine
    const offTopic = parsed.topics.find((tp) => !npc.domain.topics.includes(tp) && tp !== 'smalltalk' && tp !== 'weather');
    const businessIntent = ['ask_price', 'order', 'buy_sim', 'symptoms', 'car_problem', 'register', 'send_letter', 'open_account', 'destination', 'haggle'].includes(intent);
    const offItem = parsed.items.find((i) => !sells(i.id));
    if ((businessIntent && !inDomain(intent)) || (businessIntent && offItem && !parsed.items.some((i) => sells(i.id)) && npc.inventory.length > 0) || (intent === 'unknown' && offTopic)) {
      const topic: Topic | undefined = offTopic ?? this.topicForItem(offItem?.id) ?? this.topicForIntent(intent);
      const loc = topic ? LOCATIONS.find((l) => l.topics.includes(topic) && l.id !== npc.locationId) : undefined;
      const place = loc ? pack.locations[loc.id] : pack.locations.market;
      const role = (topic && pack.roleLabels[topic]) || { ar: '…', tr: '…', fr: '…' };
      out.push(fill(pick(lines.offDomain, seed)!, { role, place }));
      if (loc) actions.push({ type: 'redirect_to', target: loc.id });
      emotion = 'laugh';
      return this.finish(out, emotion, true, parsed, intent, actions, ctx);
    }

    switch (intent) {
      case 'greet': {
        const l = session.firstMeeting && session.turns === 0 ? lines.greet : lines.greetAgain.length && getState().friendship[npc.id] ? lines.greetAgain : lines.greet;
        out.push(fill(pick(l, seed)!, { name: ctx.playerName }));
        if (parsed.intents.includes('how_are_you')) out.push(fill(pick(lines.howAreYou, seed)!, { name: ctx.playerName }));
        emotion = 'happy';
        break;
      }
      case 'how_are_you':
        out.push(fill(pick(lines.howAreYou, seed)!, { name: ctx.playerName }));
        emotion = 'happy';
        break;
      case 'introduce_self': {
        const name = parsed.name ?? ctx.playerName;
        out.push(gen('introReply', { name }));
        emotion = 'happy';
        actions.push({ type: 'friendship', amount: 3 });
        break;
      }
      case 'ask_new':
        out.push(pick(lines.smalltalk, seed) ?? gen('askNew'));
        emotion = 'laugh';
        break;
      case 'ask_price': {
        const id = parsed.items.find((i) => sells(i.id))?.id ?? session.lastItem ?? null;
        if (id && sells(id)) {
          const unit = priceOf(id)!;
          const qty = parsed.items.find((i) => i.id === id)?.qty ?? 1;
          out.push(gen('price', { item: itemName(id), price: pack.price(unit) }));
          session.offer = { kind: 'buy', item: id, qty, unit };
          session.lastItem = id;
        } else {
          out.push(gen('priceUnknown', { item: this.listItems(npc, pack) }));
          emotion = 'thinking';
        }
        break;
      }
      case 'order': case 'buy_sim': case 'register': case 'open_account': case 'send_letter': case 'car_problem': {
        const special = pick(lines.special?.[intent], seed);
        let id = parsed.items.find((i) => sells(i.id))?.id ?? (INTENT_ITEM[intent] ?? []).find(sells) ?? null;
        if (!id && intent === 'order' && session.lastItem && sells(session.lastItem)) id = session.lastItem;
        if (!id) { out.push(gen('priceUnknown', { item: this.listItems(npc, pack) })); emotion = 'thinking'; break; }
        const qty = parsed.items.find((i) => i.id === id)?.qty ?? (intent === 'order' && parsed.numbers[0] && parsed.numbers[0] <= 20 ? parsed.numbers[0] : 1);
        const unit = priceOf(id)!;
        session.lastItem = id;
        if (special && intent !== 'order') {
          // ligne métier qui annonce le prix : on attend la confirmation / le paiement
          out.push(special);
          session.offer = { kind: 'buy', item: id, qty, unit };
          emotion = 'happy';
          break;
        }
        this.purchase(out, actions, { kind: 'buy', item: id, qty, unit }, gen, itemName, pack);
        emotion = actions.length ? 'happy' : 'sad';
        session.offer = null;
        break;
      }
      case 'destination': {
        const id = (INTENT_ITEM.destination ?? []).find(sells);
        if (!id) { out.push(pick(lines.smalltalk, seed)!); break; }
        const target = parsed.location && parsed.location !== npc.locationId ? parsed.location : 'park';
        const unit = priceOf(id)!;
        out.push(pick(lines.special?.destination, seed) ?? gen('rideOk', { price: pack.price(unit) }));
        session.offer = { kind: 'ride', item: id, qty: 1, unit, target };
        emotion = 'happy';
        break;
      }
      case 'yes': case 'pay': {
        if (session.offer) {
          const offer = session.offer;
          session.offer = null;
          if (offer.kind === 'ride') {
            if (getState().money < offer.unit) { out.push(gen('notEnoughMoney')); emotion = 'sad'; break; }
            out.push(gen('rideOk', { price: pack.price(offer.unit) }));
            actions.push({ type: 'charge', amount: offer.unit, item: offer.item, qty: 1 }, { type: 'ride', target: offer.target ?? 'park' });
            emotion = 'happy';
          } else {
            this.purchase(out, actions, offer, gen, itemName, pack);
            emotion = actions.length ? 'happy' : 'sad';
          }
          break;
        }
        out.push(intent === 'pay' ? gen('thanksReply') : gen('yesReply'));
        emotion = 'happy';
        break;
      }
      case 'no':
        session.offer = null;
        out.push(gen('noReply'));
        break;
      case 'haggle': {
        const id = parsed.items.find((i) => sells(i.id))?.id ?? session.offer?.item ?? session.lastItem;
        if (!npc.canHaggle || !id || !sells(id)) { out.push(gen('haggleNo', { price: id ? pack.price(priceOf(id) ?? 0) : '' })); emotion = 'annoyed'; break; }
        if (session.haggled[id] !== undefined) { out.push(gen('haggleNo', { price: pack.price(session.haggled[id]) })); emotion = 'annoyed'; break; }
        const base = npc.inventory.find((i) => i.item === id)!.price;
        const unit = Math.max(10, Math.floor((base * 0.82) / 10) * 10);
        session.haggled[id] = unit;
        session.offer = { kind: 'buy', item: id, qty: session.offer?.qty ?? 1, unit };
        session.lastItem = id;
        out.push(gen('haggleOk', { price: pack.price(unit) }));
        actions.push({ type: 'set_flag', target: `haggled:${id}:${unit}` });
        emotion = 'laugh';
        break;
      }
      case 'thanks':
        out.push(gen('thanksReply'));
        emotion = 'happy';
        actions.push({ type: 'friendship', amount: 1 });
        break;
      case 'goodbye':
        out.push(fill(pick(lines.farewell, seed)!, { name: ctx.playerName }));
        actions.push({ type: 'end_conversation' });
        emotion = 'happy';
        break;
      case 'ask_time': {
        const h = Math.floor(gameHour());
        const m = Math.floor((gameHour() - h) * 60);
        out.push(gen('timeReply', { time: pack.time(h, m) }));
        break;
      }
      case 'ask_direction': {
        const loc = parsed.location && LOCATION_BY_ID[parsed.location] ? parsed.location : null;
        if (loc) { out.push(gen('directionReply', { place: pack.locations[loc] })); actions.push({ type: 'redirect_to', target: loc }); }
        else out.push(pick(lines.special?.ask_direction, seed) ?? gen('notUnderstood'));
        emotion = 'thinking';
        break;
      }
      case 'football':
        out.push(pick(lines.special?.football, seed) ?? gen('footballReply'));
        emotion = 'laugh';
        break;
      case 'symptoms':
        out.push(pick(lines.special?.symptoms, seed) ?? pick(lines.smalltalk, seed)!);
        if (sells('paracetamol')) { session.offer = { kind: 'buy', item: 'paracetamol', qty: 1, unit: priceOf('paracetamol')! }; session.lastItem = 'paracetamol'; }
        emotion = 'thinking';
        break;
      case 'stop_here':
        out.push(gen('stopHere'));
        actions.push({ type: 'end_conversation' });
        break;
      case 'smalltalk':
        out.push(pick(lines.smalltalk, seed)!);
        emotion = 'happy';
        break;
      case 'repeat':
        if (session.lastReply) {
          return { ...session.lastReply, detected_intent: 'repeat', game_actions: [], player_understood: true, comprehension_score: 1 };
        }
        out.push(gen('whatElse'));
        break;
      default: {
        understood = false;
        session.failures++;
        if (session.failures >= 2) {
          const hint = this.hint(ctx);
          out.push(gen('simplify', { hint: hint.ar }));
          emotion = 'thinking';
        } else {
          out.push(gen('notUnderstood'));
          emotion = 'confused';
        }
      }
    }
    if (understood) session.failures = 0;
    return this.finish(out, emotion, understood, parsed, intent, actions, ctx);
  }

  /** Vente : vérifie l'argent, donne l'objet, encaisse. */
  private purchase(out: Triple[], actions: GameAction[], o: Offer, gen: (k: GenericKey, v?: Record<string, Triple | string | number | undefined>) => Triple, itemName: (id: string, q?: number) => Triple, pack: LanguagePack): void {
    const total = o.unit * o.qty;
    if (getState().money < total) { out.push(gen('notEnoughMoney')); return; }
    out.push(gen('orderOk', { qty: pack.number(o.qty), item: itemName(o.item, o.qty) }));
    out.push(gen('total', { price: pack.price(total) }));
    actions.push({ type: 'give_item', item: o.item, qty: o.qty }, { type: 'charge', amount: total, item: o.item, qty: o.qty });
  }

  private listItems(npc: NpcSheet, pack: LanguagePack): Triple {
    const its = npc.inventory.slice(0, 4).map((i) => pack.items[i.item]).filter(Boolean);
    return { ar: its.map((i) => i.ar).join('، '), tr: its.map((i) => i.tr).join(', '), fr: its.map((i) => i.fr).join(', ') };
  }

  private topicForItem(id?: string): Topic | undefined {
    if (!id) return undefined;
    const map: Record<string, Topic> = {
      baguette: 'bread', khobz_eddar: 'bread', msemen: 'bread', croissant: 'bread', milk: 'groceries', sugar: 'groceries', coffee_pack: 'groceries', eggs: 'groceries', oil: 'groceries', water: 'groceries',
      sim_card: 'phone', phone_credit: 'phone', tomatoes: 'vegetables', potatoes: 'vegetables', onions: 'vegetables', oranges: 'vegetables', dates: 'vegetables', mint: 'vegetables', sardines: 'vegetables',
      coffee_cup: 'coffee', tea_cup: 'coffee', juice: 'coffee', chorba: 'food', loubia: 'food', garantita: 'food', couscous: 'food', paracetamol: 'health', syrup: 'health', stamp: 'post', envelope: 'post',
      bus_ticket: 'transport', taxi_ride: 'transport', registration: 'school', notebook: 'school', tire_repair: 'tires', account: 'bank',
    };
    return map[id];
  }
  private topicForIntent(i: Intent): Topic | undefined {
    const map: Partial<Record<Intent, Topic>> = { buy_sim: 'phone', symptoms: 'health', car_problem: 'tires', register: 'school', send_letter: 'post', open_account: 'bank', destination: 'transport' };
    return map[i];
  }

  /** Phrase modèle la plus utile maintenant (étape de quête > domaine du PNJ). */
  hint(ctx: BrainContext): Triple {
    const want = ctx.step?.step.practice[0] ?? (ctx.session.offer ? 'pay' : ctx.session.npc.inventory.length ? 'order' : 'greet');
    const tpl = pick(ctx.pack.help[want], 0) ?? pick(ctx.pack.help.greet, 0)!;
    const it = ctx.session.npc.inventory[0]?.item;
    return fill(tpl, { item: it ? ctx.pack.items[it] : '', name: ctx.playerName, place: ctx.pack.locations.market });
  }

  /** Suggestions de répliques (3 max) adaptées au contexte. */
  suggestions(ctx: BrainContext): Triple[] {
    const s = ctx.session;
    let intents: Intent[];
    if (ctx.step && ctx.step.step.practice.length) intents = [...ctx.step.step.practice];
    else if (s.offer) intents = s.npc.canHaggle ? ['pay', 'haggle', 'no'] : ['pay', 'no', 'thanks'];
    else if (s.turns === 0) intents = ['greet', 'how_are_you', 'introduce_self'];
    else if (s.npc.inventory.length) intents = ['ask_price', 'order', 'goodbye'];
    else intents = ['how_are_you', 'smalltalk', 'goodbye'];
    const it = s.lastItem ?? s.npc.inventory[0]?.item;
    const out: Triple[] = [];
    for (const i of intents) {
      const tpl = pick(ctx.pack.help[i], s.turns);
      if (tpl) out.push(fill(tpl, { item: it ? ctx.pack.items[it] : '', name: ctx.playerName, place: ctx.pack.locations.market }));
      if (out.length >= 3) break;
    }
    return out;
  }

  private finish(out: Triple[], emotion: Emotion, understood: boolean, parsed: Parsed, intent: Intent, actions: GameAction[], ctx: BrainContext): NpcReply {
    const line: Triple = {
      ar: out.map((l) => l.ar).join(' '),
      tr: out.map((l) => l.tr).join(' '),
      fr: out.map((l) => l.fr).join(' '),
    };
    const words = wordsInText(line.ar);
    if (words[0]) actions.push({ type: 'teach_word', target: words[0] });
    const reply: NpcReply = {
      npc_reply_target: line.ar,
      npc_reply_translit: line.tr,
      npc_reply_fr: line.fr,
      emotion,
      player_understood: understood,
      comprehension_score: understood ? Math.max(0.5, parsed.confidence) : parsed.confidence * 0.5,
      detected_intent: intent,
      game_actions: actions,
      language_feedback: { errors: [], correction: understood ? '' : this.hint(ctx).ar, word_to_remember: words[0] ?? '' },
      suggested_replies: [],
    };
    ctx.session.lastReply = reply;
    reply.suggested_replies = this.suggestions(ctx);
    return reply;
  }
}

/** Réplique simple d'une ligne (ouverture, quête) au format NpcReply. */
export function lineReply(line: Triple, emotion: Emotion = 'happy', actions: GameAction[] = []): NpcReply {
  return {
    npc_reply_target: line.ar, npc_reply_translit: line.tr, npc_reply_fr: line.fr, emotion, player_understood: true, comprehension_score: 1,
    detected_intent: 'unknown', game_actions: actions, language_feedback: { errors: [], correction: '', word_to_remember: '' }, suggested_replies: [],
  };
}
