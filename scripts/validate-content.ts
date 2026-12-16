/**
 * Validation du contenu (npm run test:content) :
 *  1. schémas Zod de toutes les données (PNJ, lieux, objets, quêtes) ;
 *  2. unicité des identifiants et références croisées (PNJ → lieux, objets, quêtes…) ;
 *  3. couverture de CHAQUE pack de langue : objets, lieux, répliques PNJ,
 *     répliques de quêtes, mots de récompense, messages de téléphone, aides.
 * Sort avec le code 1 à la première erreur pour bloquer une CI.
 */
import { z } from 'zod';
import { NpcSheetSchema, LocationSchema, ItemSchema, QuestSchema, TripleSchema, INTENTS } from '../src/data/schemas';
import { NPCS } from '../src/data/npcs';
import { LOCATIONS, LOCATION_BY_ID } from '../src/data/locations';
import { ITEMS, ITEM_BY_ID } from '../src/data/items';
import { QUESTS, QUEST_BY_ID } from '../src/data/quests';
import { PACKS } from '../src/language/registry';
import { PHONE_ON_START } from '../src/quests/QuestEngine';
import { allPairs, KEY_DIFFS } from '../src/language/compare';

const errors: string[] = [];
const warnings: string[] = [];
const err = (m: string) => errors.push(m);
const warn = (m: string) => warnings.push(m);

function checkSchema<T>(label: string, schema: z.ZodType<T>, list: unknown[], idOf: (x: unknown) => string): void {
  const seen = new Set<string>();
  for (const x of list) {
    const r = schema.safeParse(x);
    const id = idOf(x);
    if (!r.success) err(`${label} « ${id} » : ${r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join(' ; ')}`);
    if (seen.has(id)) err(`${label} : identifiant en double « ${id} »`);
    seen.add(id);
  }
}
const idOf = (x: unknown) => String((x as { id?: string }).id);
checkSchema('PNJ', NpcSheetSchema, NPCS, idOf);
checkSchema('Lieu', LocationSchema, LOCATIONS, idOf);
checkSchema('Objet', ItemSchema, ITEMS, idOf);
checkSchema('Quête', QuestSchema, QUESTS, idOf);

const npcIds = new Set(NPCS.map((n) => n.id));
const isPlace = (id: string) => !!LOCATION_BY_ID[id];

// ---------------------------------------------------------------- références croisées
for (const n of NPCS) {
  if (!isPlace(n.locationId)) err(`PNJ ${n.id} : lieu inconnu « ${n.locationId} »`);
  for (const i of n.inventory) if (!ITEM_BY_ID[i.item]) err(`PNJ ${n.id} : objet inconnu « ${i.item} »`);
  for (const q of n.quests) if (!QUEST_BY_ID[q]) err(`PNJ ${n.id} : quête inconnue « ${q} »`);
  if (!n.schedule.length) err(`PNJ ${n.id} : emploi du temps vide`);
  if (n.inventory.length && !n.allowedActions.includes('charge')) warn(`PNJ ${n.id} vend des objets mais n'a pas l'action « charge »`);
}
if (NPCS.length < 15) err(`Il faut au moins 15 PNJ uniques (actuellement ${NPCS.length})`);

for (const q of QUESTS) {
  if (!npcIds.has(q.giver)) err(`Quête ${q.id} : donneur inconnu « ${q.giver} »`);
  for (const r of [...q.requires, ...q.unlocks]) if (!QUEST_BY_ID[r]) err(`Quête ${q.id} : quête liée inconnue « ${r} »`);
  for (const r of q.rewards.items) if (!ITEM_BY_ID[r.item]) err(`Quête ${q.id} : objet de récompense inconnu « ${r.item} »`);
  for (const f of Object.keys(q.rewards.friendship)) if (!npcIds.has(f)) err(`Quête ${q.id} : amitié avec PNJ inconnu « ${f} »`);
  for (const s of q.steps) {
    const c = s.completion;
    const where = `Quête ${q.id}/${s.id}`;
    if ('npc' in c && !npcIds.has(c.npc)) err(`${where} : PNJ inconnu « ${c.npc} »`);
    if ('item' in c && !ITEM_BY_ID[c.item]) err(`${where} : objet inconnu « ${c.item} »`);
    if (c.event === 'location' && !isPlace(c.location)) err(`${where} : lieu inconnu « ${c.location} »`);
    if (c.event === 'ride' && !isPlace(c.target)) err(`${where} : destination inconnue « ${c.target} »`);
    if (c.event === 'buy') {
      const seller = NPCS.find((n) => n.id === c.npc);
      if (seller && !seller.inventory.some((i) => i.item === c.item)) err(`${where} : ${c.npc} ne vend pas « ${c.item} »`);
    }
    if (!npcIds.has(s.waypoint) && !isPlace(s.waypoint) && s.waypoint !== 'mimi') err(`${where} : waypoint inconnu « ${s.waypoint} »`);
  }
}

// ---------------------------------------------------------------- packs de langue
const tripleOk = (t: unknown) => TripleSchema.safeParse(t).success && !!(t as { ar: string }).ar.trim();
for (const pack of PACKS) {
  const L = `[${pack.id}]`;
  const vocabIds = new Set(pack.vocab.map((v) => v.id));
  if (vocabIds.size !== pack.vocab.length) err(`${L} vocabulaire : identifiants en double`);
  for (const i of ITEMS) if (!pack.items[i.id] || !tripleOk(pack.items[i.id])) err(`${L} objet sans traduction : ${i.id}`);
  for (const l of LOCATIONS) if (!pack.locations[l.id] || !tripleOk(pack.locations[l.id])) err(`${L} lieu sans traduction : ${l.id}`);
  for (const n of NPCS) {
    const lines = pack.npcs[n.id];
    if (!lines) { err(`${L} PNJ sans répliques : ${n.id}`); continue; }
    for (const k of ['greet', 'greetAgain', 'howAreYou', 'smalltalk', 'offDomain', 'farewell'] as const) {
      if (!lines[k]?.length) err(`${L} PNJ ${n.id} : aucune réplique « ${k} »`);
      else for (const t of lines[k]) if (!tripleOk(t)) err(`${L} PNJ ${n.id} : réplique « ${k} » invalide`);
    }
  }
  for (const q of QUESTS) {
    for (const s of q.steps) {
      if (s.successLine && !pack.quests[`${q.id}.${s.successLine}`]) err(`${L} réplique de quête manquante : ${q.id}.${s.successLine}`);
      if (s.npcInitiates && !pack.quests[`${q.id}.offer`]) err(`${L} réplique d'ouverture manquante : ${q.id}.offer`);
    }
    for (const w of q.rewards.words) if (!vocabIds.has(w)) err(`${L} quête ${q.id} : mot de récompense absent du vocabulaire « ${w} »`);
  }
  for (const [qid, [key]] of Object.entries(PHONE_ON_START)) {
    if (!QUEST_BY_ID[qid]) err(`PHONE_ON_START : quête inconnue « ${qid} »`);
    if (!pack.phone[key]) err(`${L} message de téléphone manquant : ${key}`);
  }
  for (const [k, list] of Object.entries(pack.generic)) if (!list.length) err(`${L} réplique générique vide : ${k}`);
  for (const [it, pats] of Object.entries(pack.itemPatterns)) if (!ITEM_BY_ID[it] || !pats.length) err(`${L} motifs d'objet invalides : ${it}`);
  for (const k of Object.keys(pack.intents)) if (!(INTENTS as readonly string[]).includes(k)) err(`${L} intention inconnue dans les motifs : ${k}`);
  const missingHelp = ['greet', 'thanks', 'goodbye', 'order', 'ask_price', 'pay', 'introduce_self'].filter((i) => !pack.help[i as keyof typeof pack.help]?.length);
  if (missingHelp.length) err(`${L} phrases d'aide manquantes : ${missingHelp.join(', ')}`);
  for (const sc of pack.social) {
    if (!sc.steps.length) err(`${L} scène sociale vide : ${sc.id}`);
    for (const [i, st] of sc.steps.entries()) {
      const w = `${L} scène ${sc.id}#${i}`;
      if (!tripleOk(st.say) || !tripleOk(st.ok) || (st.okNo && !tripleOk(st.okNo))) err(`${w} : réplique invalide`);
      if (st.expect !== 'any') for (const e of st.expect) if (!(INTENTS as readonly string[]).includes(e)) err(`${w} : intention inconnue « ${e} »`);
      if (!st.model && !(st.expect !== 'any' && st.expect.includes('ask_time'))) err(`${w} : réponse modèle manquante`);
      if (st.sale && (!ITEM_BY_ID[st.sale] || !pack.items[st.sale])) err(`${w} : objet vendu inconnu « ${st.sale} »`);
    }
  }
  if (!pack.socialBye.length || !pack.socialSkip.length) err(`${L} formules sociales (au revoir / encouragement) manquantes`);
  for (const a of pack.ambient) if (!tripleOk(a.prompt) || !tripleOk(a.reply)) err(`${L} interpellation ambiante invalide`);
  for (const n of [0, 1, 2, 3, 11, 25, 100, 250, 1000]) if (!pack.number(n).ar) err(`${L} number(${n}) vide`);
  for (const [h, m] of [[8, 0], [8, 30], [12, 15], [17, 45]]) if (!pack.time(h, m).ar) err(`${L} time(${h},${m}) vide`);
  if (pack.vocab.length < 80) warn(`${L} seulement ${pack.vocab.length} mots de vocabulaire`);
  // grammaire : chaque question a 2 à 4 choix distincts et un blanc « … »
  for (const g of pack.grammar) {
    if (!g.table.length) err(`${L} grammaire ${g.id} : tableau vide`);
    for (const q of g.quiz) {
      if (!q.q.ar.includes('…')) err(`${L} grammaire ${g.id} : question sans blanc « … » : ${q.q.ar}`);
      if (q.choices.length < 2 || new Set(q.choices.map((c) => c[0])).size !== q.choices.length) err(`${L} grammaire ${g.id} : choix invalides`);
    }
  }
  console.log(`${L} ${pack.vocab.length} mots, ${Object.keys(pack.signs).length} panneaux, ${Object.keys(pack.quests).length} répliques de quête, ${pack.culture.length} notes culturelles, ${pack.social.length} scènes sociales, ${pack.grammar.length} fiches de grammaire`);
}

// les deux packs doivent couvrir les mêmes panneaux et répliques de quêtes
const [a, b] = PACKS;
if (a && b) {
  for (const k of Object.keys(a.signs)) if (!b.signs[k]) err(`[${b.id}] panneau manquant : ${k}`);
  for (const k of Object.keys(b.signs)) if (!a.signs[k]) err(`[${a.id}] panneau manquant : ${k}`);
  const ids = (p: typeof a) => p.social.map((x) => `${x.id}:${x.steps.length}`).sort().join(',');
  if (ids(a) !== ids(b)) err(`Les scènes sociales diffèrent entre ${a.id} et ${b.id}`);
  const sales = (p: typeof a) => p.social.flatMap((x) => x.steps.map((st) => `${x.id}:${st.sale ?? ''}`)).sort().join(',');
  if (sales(a) !== sales(b)) err(`Les ventes des marchands diffèrent entre ${a.id} et ${b.id}`);
  const gram = (p: typeof a) => p.grammar.map((g) => g.id).sort().join(',');
  if (gram(a) !== gram(b)) err(`Les fiches de grammaire diffèrent entre ${a.id} et ${b.id}`);
  for (const k of Object.keys(a.quests)) if (!b.quests[k]) warn(`[${b.id}] réplique de quête absente : ${k}`);
}

// comparateur darija ↔ arabe standard : des paires dans chaque catégorie, des différences illustrées
{
  const pairs = allPairs();
  for (const k of ['mot', 'phrase', 'grammaire'] as const) if (!pairs.some((p) => p.kind === k)) err(`Comparateur : aucune paire « ${k} »`);
  for (const p of pairs) if (!p.dz.ar.trim() || !p.msa.ar.trim()) err(`Comparateur : paire vide ${p.id}`);
  for (const d of KEY_DIFFS) {
    if (!d.examples.length) err(`Comparateur : différence sans exemple ${d.id}`);
    for (const ex of d.examples) for (const side of [ex.dz, ex.msa]) TripleSchema.parse({ ...side, fr: ex.fr });
  }
  console.log(`Comparateur : ${pairs.length} paires, ${KEY_DIFFS.length} grandes différences`);
}

console.log(`${NPCS.length} PNJ · ${LOCATIONS.length} lieux · ${ITEMS.length} objets · ${QUESTS.length} quêtes`);
for (const w of warnings) console.warn(`⚠ ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`✖ ${e}`);
  console.error(`\n${errors.length} erreur(s) de contenu.`);
  process.exit(1);
}
console.log('✔ Contenu valide.');
