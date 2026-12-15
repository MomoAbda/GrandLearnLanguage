/**
 * Schémas Zod partagés entre le client (Vite) et le serveur (Express).
 * Tout le jeu est data-driven : PNJ, lieux, objets, quêtes et réponses LLM
 * sont validés par ces schémas (cf. scripts/validate-content.ts).
 */
import { z } from 'zod';

/** Identifiant de langue cible. Extensible : 'es', 'ja', 'kab'… */
export const LangIdSchema = z.string().min(2);
export type LangId = 'ar-msa' | 'ar-dz' | (string & {});

/** Une réplique en langue cible : écriture native, translittération, traduction française. */
export const TripleSchema = z.object({ ar: z.string(), tr: z.string(), fr: z.string() });
export type Triple = z.infer<typeof TripleSchema>;

/** Intentions reconnues (moteur scripté + sortie LLM). */
export const INTENTS = [
  'greet', 'how_are_you', 'introduce_self', 'ask_price', 'order', 'thanks', 'goodbye',
  'yes', 'no', 'ask_direction', 'ask_time', 'repeat', 'haggle', 'pay', 'smalltalk',
  'football', 'symptoms', 'car_problem', 'destination', 'stop_here', 'register',
  'send_letter', 'open_account', 'buy_sim', 'ask_new', 'unknown',
] as const;
export const IntentSchema = z.enum(INTENTS);
export type Intent = z.infer<typeof IntentSchema>;

/** Sujets (pour détecter le hors-domaine et rediriger en personnage). */
export const TOPICS = [
  'bread', 'groceries', 'coffee', 'food', 'vegetables', 'transport', 'school',
  'health', 'post', 'bank', 'car', 'tires', 'phone', 'housing', 'football', 'weather', 'smalltalk',
] as const;
export const TopicSchema = z.enum(TOPICS);
export type Topic = z.infer<typeof TopicSchema>;

export const EMOTIONS = ['neutral', 'happy', 'laugh', 'surprised', 'confused', 'annoyed', 'sad', 'love', 'thinking'] as const;
export const EmotionSchema = z.enum(EMOTIONS);
export type Emotion = z.infer<typeof EmotionSchema>;

export const ACTION_TYPES = [
  'give_item', 'take_item', 'charge', 'pay_player', 'quest_progress', 'open_shop_ui', 'redirect_to',
  'end_conversation', 'friendship', 'teach_word', 'ride', 'set_flag',
] as const;
export const GameActionSchema = z.object({
  type: z.enum(ACTION_TYPES),
  item: z.string().optional(),
  qty: z.number().int().optional(),
  amount: z.number().optional(),
  target: z.string().optional(),
});
export type GameAction = z.infer<typeof GameActionSchema>;
export type ActionType = (typeof ACTION_TYPES)[number];

/** Sortie structurée exigée du LLM (et produite à l'identique par le cerveau scripté). */
export const NpcReplySchema = z.object({
  npc_reply_target: z.string(),
  npc_reply_translit: z.string(),
  npc_reply_fr: z.string(),
  emotion: EmotionSchema,
  player_understood: z.boolean(),
  comprehension_score: z.number().min(0).max(1),
  detected_intent: IntentSchema,
  game_actions: z.array(GameActionSchema),
  language_feedback: z.object({
    errors: z.array(z.string()),
    correction: z.string(),
    word_to_remember: z.string(),
  }),
  suggested_replies: z.array(TripleSchema).max(3),
});
export type NpcReply = z.infer<typeof NpcReplySchema>;

// ---------------------------------------------------------------- Apparence

export const GLASSES_STYLES = ['round', 'square', 'aviator', 'sun', 'cat', 'sport', 'half', 'heart', 'goggles'] as const;
export const HEADWEAR = ['none', 'cap', 'hijab', 'chech', 'chechia', 'beret', 'baker_hat', 'headscarf', 'helmet'] as const;
export const HAIR = ['none', 'short', 'curly', 'long', 'bun', 'ponytail'] as const;
export const TOPS = ['tshirt', 'shirt', 'jacket', 'apron', 'blouse', 'djellaba', 'gandoura', 'football', 'suit', 'overalls', 'school', 'hoodie'] as const;
export const BOTTOMS = ['pants', 'jeans', 'skirt', 'shorts', 'long_skirt'] as const;

export const AppearanceSchema = z.object({
  body: z.enum(['slim', 'average', 'stocky']),
  height: z.number().min(0.55).max(1.15),
  skin: z.string(),
  hair: z.enum(HAIR),
  hairColor: z.string(),
  headwear: z.enum(HEADWEAR),
  headwearColor: z.string(),
  top: z.enum(TOPS),
  topColor: z.string(),
  bottom: z.enum(BOTTOMS),
  bottomColor: z.string(),
  shoes: z.string(),
  glasses: z.object({ style: z.enum(GLASSES_STYLES), frame: z.string(), lens: z.string() }),
  beardless: z.boolean().optional(),
});
export type Appearance = z.infer<typeof AppearanceSchema>;

// ---------------------------------------------------------------- PNJ

export const ScheduleSlotSchema = z.object({
  from: z.number().min(0).max(24),
  to: z.number().min(0).max(24),
  /** 'work' = poste de travail, sinon un id de lieu, ou 'home' (le PNJ disparaît). */
  place: z.string(),
  activity: z.enum(['serve', 'idle', 'sit', 'wander', 'work', 'phone', 'dominoes', 'home']),
});

export const NpcSheetSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameAr: z.string(),
  age: z.number(),
  role: z.string(),
  roleFr: z.string(),
  locationId: z.string(),
  /** Position de travail locale (dans l'intérieur ou en extérieur), en mètres par rapport à l'ancre du lieu. */
  spot: z.tuple([z.number(), z.number(), z.number()]),
  facing: z.number(),
  schedule: z.array(ScheduleSlotSchema),
  personality: z.array(z.string()),
  register: z.enum(['darija_pure', 'darija_french', 'formal', 'child']),
  speechRate: z.number().min(0.5).max(1.5),
  voice: z.object({ gender: z.enum(['f', 'm']), pitch: z.number(), azureDz: z.string(), azureMsa: z.string() }),
  domain: z.object({ topics: z.array(TopicSchema), intents: z.array(IntentSchema) }),
  inventory: z.array(z.object({ item: z.string(), price: z.number() })),
  allowedActions: z.array(z.enum(ACTION_TYPES)),
  canHaggle: z.boolean().optional(),
  appearance: AppearanceSchema,
  quests: z.array(z.string()),
  workAnim: z.enum(['idle', 'knead', 'serve', 'repair', 'write', 'sit', 'phone', 'count']),
  gags: z.array(z.string()),
});
export type NpcSheet = z.infer<typeof NpcSheetSchema>;

// ---------------------------------------------------------------- Lieux et objets

export const LocationSchema = z.object({
  id: z.string(),
  fr: z.string(),
  kind: z.enum(['interior', 'outdoor']),
  icon: z.string(),
  /** Bloc de la grille urbaine qui accueille le lieu [bx, bz] et côté de la façade. */
  block: z.tuple([z.number(), z.number()]),
  side: z.enum(['north', 'south', 'east', 'west', 'center']),
  /** Décalage le long de la façade (-1..1). */
  offset: z.number(),
  size: z.tuple([z.number(), z.number(), z.number()]),
  color: z.string(),
  theme: z.enum(['apartment', 'bakery', 'grocery', 'cafe', 'market', 'transport', 'school', 'pharmacy', 'post', 'garage', 'restaurant', 'park']),
  hours: z.tuple([z.number(), z.number()]),
  topics: z.array(TopicSchema),
});
export type LocationDef = z.infer<typeof LocationSchema>;

export const ItemSchema = z.object({
  id: z.string(),
  icon: z.string(),
  basePrice: z.number(),
  category: z.enum(['food', 'drink', 'health', 'ticket', 'object', 'service']),
  hunger: z.number().optional(),
  energy: z.number().optional(),
});
export type ItemDef = z.infer<typeof ItemSchema>;

// ---------------------------------------------------------------- Quêtes

export const QuestCompletionSchema = z.discriminatedUnion('event', [
  z.object({ event: z.literal('intent'), npc: z.string(), intent: IntentSchema }),
  z.object({ event: z.literal('talk'), npc: z.string() }),
  z.object({ event: z.literal('buy'), npc: z.string(), item: z.string(), qty: z.number() }),
  z.object({ event: z.literal('deliver'), npc: z.string(), item: z.string(), qty: z.number() }),
  z.object({ event: z.literal('location'), location: z.string() }),
  z.object({ event: z.literal('find'), target: z.string() }),
  z.object({ event: z.literal('ride'), target: z.string() }),
  z.object({ event: z.literal('haggle'), npc: z.string() }),
]);
export type QuestCompletion = z.infer<typeof QuestCompletionSchema>;

export const QuestStepSchema = z.object({
  id: z.string(),
  objectiveFr: z.string(),
  completion: QuestCompletionSchema,
  /** Où pointe le GPS : id de PNJ, de lieu ou de cible. */
  waypoint: z.string(),
  /** Intention(s) que le PNJ cherche à faire pratiquer. */
  practice: z.array(IntentSchema),
  /** Clé de réplique de quête (dans le pack de langue) prononcée par le PNJ à la réussite. */
  successLine: z.string().optional(),
  /** Le PNJ interpelle le joueur quand il s'approche (déclenchement automatique). */
  npcInitiates: z.boolean().optional(),
});

export const QuestSchema = z.object({
  id: z.string(),
  titleFr: z.string(),
  type: z.enum(['main', 'side', 'daily', 'challenge', 'event']),
  summaryFr: z.string(),
  giver: z.string(),
  level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1']),
  requires: z.array(z.string()),
  /** Conditions d'horaire (optionnel) [heureMin, heureMax]. */
  timeWindow: z.tuple([z.number(), z.number()]).optional(),
  steps: z.array(QuestStepSchema).min(1),
  rewards: z.object({ xp: z.number(), money: z.number(), words: z.array(z.string()), friendship: z.record(z.string(), z.number()), items: z.array(z.object({ item: z.string(), qty: z.number() })) }),
  unlocks: z.array(z.string()),
});
export type Quest = z.infer<typeof QuestSchema>;
export type QuestStep = z.infer<typeof QuestStepSchema>;
