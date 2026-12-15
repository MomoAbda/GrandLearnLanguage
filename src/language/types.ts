/**
 * Contrat d'un pack de langue. Ajouter une langue = créer un dossier /language/<id>
 * qui exporte un objet LanguagePack, puis l'enregistrer dans registry.ts.
 * Aucun code moteur ne contient de texte en langue cible.
 */
import type { Intent, LangId, Topic, Triple } from '../data/schemas';

export interface VocabEntry {
  id: string;
  /** Écriture de base (sans voyelles brèves). */
  ar: string;
  /** Écriture vocalisée (harakat) — MSA principalement. */
  arVoc?: string;
  tr: string;
  fr: string;
  theme: 'greetings' | 'numbers' | 'food' | 'directions' | 'time' | 'family' | 'health' | 'admin' | 'work' | 'transport' | 'opinions' | 'politeness' | 'shopping' | 'places';
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  note?: string;
}

/** Répliques d'un PNJ pour une langue. Les gabarits acceptent {item} {qty} {price} {name} {place}. */
export interface NpcLines {
  greet: Triple[];
  greetAgain: Triple[];
  howAreYou: Triple[];
  smalltalk: Triple[];
  offDomain: Triple[];
  farewell: Triple[];
  /** Répliques métier par intention (ex. symptoms pour le pharmacien). */
  special?: Partial<Record<Intent, Triple[]>>;
  /** Interpellation spontanée quand le joueur passe près du PNJ. */
  callout?: Triple[];
}

export type GenericKey =
  | 'price' | 'priceUnknown' | 'orderOk' | 'total' | 'notEnoughMoney' | 'paid' | 'thanksReply'
  | 'notUnderstood' | 'simplify' | 'yesReply' | 'noReply' | 'timeReply' | 'directionReply'
  | 'redirect' | 'haggleOk' | 'haggleNo' | 'introReply' | 'askName' | 'askNew' | 'whatElse'
  | 'outOfStock' | 'rideOk' | 'stopHere' | 'closed' | 'footballReply';

export interface CultureNote { id: string; title: string; body: string; examples: Triple[] }

export interface LanguagePack {
  id: LangId;
  label: string;
  labelNative: string;
  /** Code de langue BCP-47 pour la reconnaissance vocale Web Speech (ordre de préférence). */
  sttLocales: string[];
  /** Langue Whisper (ISO-639-1). */
  whisperLang: string;
  /** Voix TTS du navigateur (fallback) et locale Azure. */
  ttsLocale: string;
  hasHarakat: boolean;
  /** Convention de translittération affichée à l'écran. */
  translitName: string;
  vocab: VocabEntry[];
  items: Record<string, Triple & { plural?: Triple }>;
  locations: Record<string, Triple>;
  /** Nombre en toutes lettres (0..10000). */
  number(n: number): Triple;
  /** Heure lisible : « tmenya w noss ». */
  time(h: number, m: number): Triple;
  /** Prix lisible : « 30 dinars ». */
  price(n: number): Triple;
  /** Motifs de reconnaissance d'intention (texte normalisé, arabe ET latin). */
  intents: Partial<Record<Intent, string[]>>;
  /** Motifs de reconnaissance de sujets (hors-domaine). */
  topics: Partial<Record<Topic, string[]>>;
  /** Synonymes d'objets pour la reconnaissance. */
  itemPatterns: Record<string, string[]>;
  /** Nombres reconnus à l'oral (mot -> valeur). */
  numberWords: Record<string, number>;
  generic: Record<GenericKey, Triple[]>;
  /** Phrases modèles proposées par le bouton « Aide », par intention. */
  help: Partial<Record<Intent, Triple[]>>;
  npcs: Record<string, NpcLines>;
  /** Répliques de quêtes : clé « questId.cle ». */
  quests: Record<string, Triple>;
  /** Messages de téléphone : clé -> message. */
  phone: Record<string, Triple>;
  /** Interpellations de piétons anonymes. */
  ambient: { prompt: Triple; expect: Intent; reply: Triple }[];
  /** Bribes de conversation lointaines (sous-titrées en loupe). */
  chatter: Triple[];
  /** Textes d'environnement : enseignes, panneaux, menus, graffitis. */
  signs: Record<string, Triple>;
  culture: CultureNote[];
  /** Métier « attendu » pour un sujet, utilisé dans la redirection hors-domaine. */
  roleLabels: Record<string, Triple>;
}
