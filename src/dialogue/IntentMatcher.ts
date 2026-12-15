/**
 * Analyse d'intention hors-ligne (indépendante de la langue : tout vient du pack).
 * Tolère l'écriture arabe, l'arabizi et le français mélangés, les fautes de frappe
 * légères (similarité) et extrait objets, quantités, nombres, prénom, lieu.
 */
import type { Intent, Topic } from '../data/schemas';
import type { LanguagePack } from '../language/types';
import { normalize, similarity } from '../language/util';

export interface Parsed {
  primary: Intent;
  intents: Intent[];
  items: { id: string; qty: number }[];
  numbers: number[];
  topics: Topic[];
  location: string | null;
  name: string | null;
  normalized: string;
  /** 0..1 : à quel point la phrase a été « comprise ». */
  confidence: number;
}

/** Priorité : les intentions métier l'emportent sur les formules générales. */
const PRIORITY: Intent[] = [
  'buy_sim', 'symptoms', 'car_problem', 'register', 'open_account', 'send_letter', 'destination', 'stop_here',
  'haggle', 'ask_price', 'order', 'pay', 'ask_time', 'ask_direction', 'introduce_self', 'football', 'repeat',
  'how_are_you', 'ask_new', 'thanks', 'goodbye', 'greet', 'yes', 'no', 'smalltalk',
];

const cache = new WeakMap<LanguagePack, { intents: [Intent, string[]][]; topics: [Topic, string[]][]; items: [string, string[]][]; locs: [string, string[]][]; nums: [string, number][] }>();

function compiled(pack: LanguagePack) {
  let c = cache.get(pack);
  if (c) return c;
  const n = (arr: string[]) => arr.map((p) => normalize(p).trim()).filter(Boolean);
  c = {
    intents: Object.entries(pack.intents).map(([k, v]) => [k as Intent, n(v ?? [])]),
    topics: Object.entries(pack.topics).map(([k, v]) => [k as Topic, n(v ?? [])]),
    items: Object.entries(pack.itemPatterns).map(([k, v]) => [k, n([...v, pack.items[k]?.ar ?? '', pack.items[k]?.tr ?? ''])]),
    locs: Object.entries(pack.locations).map(([k, v]) => [k, n([v.ar, v.tr, v.fr, k])]),
    nums: Object.entries(pack.numberWords).map(([k, v]) => [normalize(k).trim(), v]),
  };
  cache.set(pack, c);
  return c;
}

/** Le motif apparaît-il dans le texte ? (mot entier pour les motifs courts, sous-chaîne sinon). */
function hit(text: string, pattern: string): number {
  if (!pattern) return 0;
  if (pattern.length <= 3) return text.includes(` ${pattern} `) ? pattern.length : 0;
  if (text.includes(pattern)) return pattern.length;
  // tolérance aux fautes pour les mots latins assez longs
  if (pattern.length >= 5 && !pattern.includes(' ')) {
    for (const w of text.trim().split(' ')) if (w.length >= 4 && similarity(w, pattern) >= 0.8) return pattern.length * 0.8;
  }
  return 0;
}

export function parse(text: string, pack: LanguagePack, opts: { playerName?: string } = {}): Parsed {
  const c = compiled(pack);
  const norm = normalize(text);
  const scores = new Map<Intent, number>();
  for (const [intent, pats] of c.intents) {
    let best = 0;
    for (const p of pats) best = Math.max(best, hit(norm, p));
    if (best > 0) scores.set(intent, best);
  }
  const topics: Topic[] = [];
  for (const [topic, pats] of c.topics) if (pats.some((p) => hit(norm, p) > 0)) topics.push(topic);

  // nombres : chiffres + mots
  const numbers: number[] = [];
  for (const m of norm.matchAll(/(?<![a-z])(\d+)(?![a-z])/g)) numbers.push(parseInt(m[1], 10));
  for (const [w, v] of c.nums) if (w && norm.includes(` ${w} `)) numbers.push(v);

  // objets (le motif le plus long gagne, sans doublons)
  let items: { id: string; qty: number }[] = [];
  for (const [id, pats] of c.items) {
    let best = 0;
    for (const p of pats) best = Math.max(best, hit(norm, p));
    if (best > 0) items.push({ id, qty: 1 });
  }
  // « khobz eddar » contient « khobz » : on retire l'objet générique si un plus précis est présent
  if (items.some((i) => i.id === 'khobz_eddar')) items = items.filter((i) => i.id !== 'baguette');
  const qty = numbers.find((n) => n > 0 && n <= 20);
  if (qty && items.length) items[0].qty = qty;

  let location: string | null = null;
  for (const [id, pats] of c.locs) if (pats.some((p) => hit(norm, p) > 0)) { location = id; break; }

  // prénom : après « ismi / اسمي / je m'appelle / smiti », ou le prénom du joueur cité
  let name: string | null = null;
  const m = text.match(/(?:اسمي|إسمي|سميتي|ismi|esmi|smiti|je m'appelle|je m appelle|ana)\s+([\p{L}]+)/iu);
  if (m && m[1].length > 1 && !/^(jdid|جديد|جديدة|jdida|mli7|labas)$/i.test(m[1])) name = m[1];
  if (opts.playerName && normalize(text).includes(normalize(opts.playerName).trim())) {
    name = opts.playerName;
    scores.set('introduce_self', Math.max(scores.get('introduce_self') ?? 0, 4));
  }

  // un objet seul, sans verbe, vaut une commande (« zouj khobzat ! »)
  if (items.length && !scores.has('ask_price') && !scores.has('order') && !scores.has('haggle')) scores.set('order', 2);
  // « wesh » seul n'est pas une question de nouvelles
  const intents = PRIORITY.filter((i) => scores.has(i));
  const primary: Intent = intents[0] ?? 'unknown';
  const words = norm.trim().split(' ').filter(Boolean).length;
  const covered = [...scores.values()].reduce((a, b) => a + b, 0) + items.length * 3 + numbers.length * 2;
  const confidence = primary === 'unknown' ? 0 : Math.min(1, 0.45 + covered / Math.max(6, norm.trim().length) * 0.9 + (words <= 3 ? 0.15 : 0));
  return { primary, intents: intents.length ? intents : ['unknown'], items, numbers, topics, location, name, normalized: norm, confidence };
}
