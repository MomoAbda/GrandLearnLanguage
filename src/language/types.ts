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

/** Une étape de conversation sociale avec un passant (il parle, le joueur répond). */
export interface SocialStep {
  /** Ce que dit le passant. Gabarits : {name} (prénom du joueur), {self} (prénom du passant). */
  say: Triple;
  /** Intentions acceptées comme réponse, ou 'any' (question ouverte : toute réponse compte). */
  expect: Intent[] | 'any';
  /** Réaction si la réponse convient. */
  ok: Triple;
  /** Réaction si le joueur répond « non » (questions oui/non). */
  okNo?: Triple;
  /** Réponse modèle (bouton Aide, suggestion). Absente pour ask_time : l'heure réelle du jeu est proposée. */
  model?: Triple;
  /** Achat conclu quand l'étape réussit : id d'objet (prix = prix de base de l'objet). */
  sale?: string;
}

/** Scène sociale : mini-conversation de 1 à 3 échanges, niveau CECRL indicatif. */
export interface SocialScene {
  id: string;
  titleFr: string;
  level: 'A1' | 'A2' | 'B1';
  /** 'group' : convient aussi quand on rejoint un groupe qui discute. */
  group?: boolean;
  /** Scène de marchand / commerçant : jamais proposée aux passants ordinaires. */
  vendor?: boolean;
  steps: SocialStep[];
}

/** Ligne d'un tableau de grammaire : étiquette française (« je », « tu (m.) »…) + forme. */
export interface GrammarRow extends Triple { label: string }
/** Question « complète la phrase » : `q` contient « … » ; choices = [arabe, translittération], le premier est le bon. */
export interface GrammarQuestion { q: Triple; choices: [string, string][] }
/** Fiche de grammaire courte, pensée pour débutants. */
export interface GrammarSheet {
  id: string;
  title: string;
  level: 'A1' | 'A2' | 'B1';
  intro: string;
  table: GrammarRow[];
  tips: string[];
  examples: Triple[];
  quiz: GrammarQuestion[];
}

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
  /** Conversations sociales avec les passants et les groupes. */
  social: SocialScene[];
  /** Formules pour prendre congé à la fin d'une rencontre. */
  socialBye: Triple[];
  /** Le passant passe à la suite quand le joueur bloque (jamais de blocage). */
  socialSkip: Triple[];
  /** Bribes de conversation lointaines (sous-titrées en loupe). */
  chatter: Triple[];
  /** Textes d'environnement : enseignes, panneaux, menus, graffitis. */
  signs: Record<string, Triple>;
  culture: CultureNote[];
  /** Fiches de grammaire (mêmes id dans tous les packs). */
  grammar: GrammarSheet[];
  /** Métier « attendu » pour un sujet, utilisé dans la redirection hors-domaine. */
  roleLabels: Record<string, Triple>;
}
