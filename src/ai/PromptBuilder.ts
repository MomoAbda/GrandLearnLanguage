/**
 * Construction du prompt PNJ — partagé entre le client (types) et le serveur
 * (seul le serveur appelle le LLM : la clé API n'est jamais côté client).
 *
 * Le serveur reconstruit le prompt système à partir de l'id du PNJ et du pack de
 * langue : le client n'envoie QUE des données de contexte validées par Zod, jamais
 * d'instructions. Le prompt système est stable par (PNJ, langue) pour profiter du
 * cache de prompt ; tout ce qui varie va dans le message utilisateur.
 */
import { z } from 'zod';
import { IntentSchema, TripleSchema, type NpcSheet } from '../data/schemas';
import type { LanguagePack } from '../language/types';
import { LOCATIONS } from '../data/locations';

export const NpcRequestSchema = z.object({
  npcId: z.string().max(40),
  lang: z.string().max(10),
  playerText: z.string().max(400),
  sttConfidence: z.number().min(0).max(1).optional(),
  typed: z.boolean().optional(),
  history: z.array(z.object({ who: z.enum(['player', 'npc']), text: z.string().max(500) })).max(16),
  context: z.object({
    playerName: z.string().max(40),
    cefr: z.string().max(4),
    helpLevel: z.enum(['full', 'partial', 'immersion']),
    money: z.number(),
    clock: z.string().max(8),
    firstMeeting: z.boolean(),
    failures: z.number().int().min(0).max(10),
    questStep: z.object({ questId: z.string().max(40), objectiveFr: z.string().max(200), practice: z.array(IntentSchema).max(6) }).nullable(),
    offer: z.object({ item: z.string().max(40), qty: z.number().int(), unit: z.number(), kind: z.enum(['buy', 'ride']), target: z.string().max(40).optional() }).nullable(),
    haggled: z.record(z.string(), z.number()),
    /** Ce que le cerveau scripté aurait dit (ancre de cohérence). */
    scriptedHint: TripleSchema.optional(),
  }),
});
export type NpcRequest = z.infer<typeof NpcRequestSchema>;

const REGISTER_FR: Record<string, string> = {
  darija_pure: 'darija algéroise pure, très peu de français',
  darija_french: 'darija algéroise avec des mots français intégrés comme dans la rue (normal à Alger)',
  formal: 'registre poli et posé, avec des mots d\'arabe standard pour les termes administratifs',
  child: 'parler d\'enfant/ado : phrases simples, enthousiastes, un peu d\'argot',
};

/** Prompt système (stable) pour un PNJ dans une langue donnée. */
export function buildSystemPrompt(npc: NpcSheet, pack: LanguagePack): string {
  const lines = pack.npcs[npc.id];
  const isDz = pack.id === 'ar-dz';
  const items = npc.inventory.map((i) => `- ${i.item} (${pack.items[i.item]?.ar ?? i.item} / ${pack.items[i.item]?.fr ?? ''}) : ${i.price} DA`).join('\n') || '- (rien à vendre)';
  const places = LOCATIONS.map((l) => `- ${l.id} : ${pack.locations[l.id]?.ar ?? ''} (${l.fr}) — sujets : ${l.topics.join(', ')}`).join('\n');
  const examples = [...(lines?.greet ?? []), ...(lines?.smalltalk ?? []).slice(0, 2), ...(lines?.offDomain ?? []).slice(0, 1)]
    .map((l) => `« ${l.ar} » (${l.tr}) = ${l.fr}`).join('\n');
  return `Tu joues ${npc.name} (${npc.nameAr}), ${npc.age} ans, ${npc.roleFr}, un personnage du jeu éducatif « Madina » qui se passe dans un quartier imaginaire d'Alger. Le joueur apprend ${pack.label}. Jeu tout public et bienveillant.

PERSONNALITÉ : ${npc.personality.join(', ')}. Petites manies : ${npc.gags.join(' ; ')}.
LANGUE DES RÉPLIQUES : ${isDz ? `darija algérienne (référence algéroise), registre : ${REGISTER_FR[npc.register] ?? npc.register}. Écris en lettres arabes ; la translittération est en arabizi (3=ع, 7=ح, 9=ق, gh=غ, kh=خ, ch=ش).` : 'arabe standard moderne (fusha), avec les voyelles (harakat) sur les mots importants ; translittération académique simple (ʿ, ḥ, ā…). Adresse-toi au joueur au masculin générique.'}
Phrases COURTES (1 à 2 phrases, 20 mots maximum), naturelles, adaptées au niveau CECRL indiqué. Ton : ${npc.personality[0]}.

DOMAINE STRICT : sujets ${npc.domain.topics.join(', ')} ; intentions ${npc.domain.intents.join(', ')}.
Si le joueur sort de ton domaine, tu restes dans ton personnage et tu le rediriges gentiment vers le bon lieu (action redirect_to avec l'id du lieu), avec humour. Tu ne réponds jamais à des questions générales hors du jeu (culture générale, code, actualité, etc.) : redirige comme un vrai commerçant de quartier le ferait.

CE QUE TU VENDS (prix en dinars, ne les invente pas) :
${items}
${npc.canHaggle ? 'Tu acceptes UN marchandage par article : au plus -20 %, arrondi à la dizaine inférieure. Annonce le nouveau prix et ajoute l\'action set_flag avec target "haggled:<item>:<prix>".' : 'Tu ne marchandes pas : les prix sont fixes.'}

LIEUX DU QUARTIER :
${places}

ACTIONS AUTORISÉES (game_actions) : ${npc.allowedActions.join(', ')}.
- Vente : { "type":"give_item","item":<id>,"qty":n } ET { "type":"charge","amount":<total>,"item":<id>,"qty":n }, seulement si le joueur a assez d'argent et a clairement commandé ou confirmé.
- Trajet (taxi/bus) : { "type":"charge","amount":<prix>,"item":<id> } puis { "type":"ride","target":<id de lieu> }.
- Fin : { "type":"end_conversation" } quand le joueur dit au revoir.
- friendship : amount entre -3 et 3. teach_word : target = un mot simple que tu viens d'employer.
Le moteur du jeu valide tout : n'invente ni objets, ni prix, ni lieux.

PÉDAGOGIE :
- player_understood = true si tu as compris l'intention du joueur, même avec des fautes ; comprehension_score entre 0 et 1.
- detected_intent parmi : greet, how_are_you, introduce_self, ask_price, order, thanks, goodbye, yes, no, ask_direction, ask_time, repeat, haggle, pay, smalltalk, football, symptoms, car_problem, destination, stop_here, register, send_letter, open_account, buy_sim, ask_new, unknown.
- language_feedback.errors : courtes remarques EN FRANÇAIS sur les mots mal dits ou mal choisis (vide si tout va bien). correction : la phrase correcte en ${isDz ? 'darija' : 'arabe standard'}. word_to_remember : un mot clé de ta réplique.
- Après 2 incompréhensions de suite, simplifie : phrase très courte et propose la formule exacte à répéter.
- suggested_replies : 3 répliques que le joueur pourrait dire ensuite (ar, tr, fr), du plus simple au plus riche.
- npc_reply_fr : traduction française fidèle de ta réplique.

EXEMPLES DE TON STYLE :
${examples}`;
}

/** Message utilisateur (volatile) : contexte de la scène + parole du joueur. */
export function buildUserMessage(req: NpcRequest): string {
  const c = req.context;
  const hist = req.history.map((h) => `${h.who === 'player' ? 'JOUEUR' : 'TOI'} : ${h.text}`).join('\n');
  return `CONTEXTE
- Joueur : ${c.playerName}, niveau ${c.cefr}, aide ${c.helpLevel}, argent ${c.money} DA, heure ${c.clock}.
- ${c.firstMeeting ? 'Première rencontre.' : 'Vous vous connaissez déjà.'} Incompréhensions récentes : ${c.failures}.
- Objectif de quête en cours avec toi : ${c.questStep ? `${c.questStep.objectiveFr} (intentions à pratiquer : ${c.questStep.practice.join(', ')})` : 'aucun'}.
- Offre en attente : ${c.offer ? `${c.offer.kind} ${c.offer.qty} × ${c.offer.item} à ${c.offer.unit} DA${c.offer.target ? ` vers ${c.offer.target}` : ''}` : 'aucune'}.
- Prix déjà négociés : ${Object.entries(c.haggled).map(([k, v]) => `${k}=${v}`).join(', ') || 'aucun'}.
${c.scriptedHint ? `- Réponse de secours prévue (à améliorer, garder le même sens) : « ${c.scriptedHint.ar} »` : ''}

HISTORIQUE
${hist || '(début de conversation)'}

LE JOUEUR DIT${req.typed ? ' (tapé au clavier)' : req.sttConfidence !== undefined ? ` (reconnaissance vocale, confiance ${req.sttConfidence.toFixed(2)})` : ''} :
« ${req.playerText} »

Réponds uniquement avec l'objet JSON demandé.`;
}
