/**
 * État global du jeu (Zustand vanilla, utilisable hors React).
 * Tout ce qui est sérialisé ici est sauvegardé par SaveManager.
 */
import { createStore } from 'zustand/vanilla';
import type { Appearance, LangId } from '../data/schemas';

export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type HelpLevel = 'full' | 'partial' | 'immersion';
export type QualityPreset = 'auto' | 'low' | 'medium' | 'ultra';
export type SttEngine = 'auto' | 'webspeech' | 'whisper';

export interface SrsCard {
  /** Boîte de Leitner 0..5 (0 = nouveau). */
  box: number;
  /** Échéance en minutes de jeu absolues. */
  due: number;
  seen: number;
  correct: number;
  learnedAt: number;
}

export interface PhoneMessage { id: string; from: string; ar: string; tr: string; fr: string; read: boolean; t: number }
export interface LogLine {
  who: 'npc' | 'player'; ar: string; tr?: string; fr?: string;
  /** Réplique du joueur : écrite au clavier (sinon dite au micro). */
  typed?: boolean;
  /** Score de prononciation 0..1 (réplique dite au micro et comparable à un modèle). */
  score?: number | null;
  /** Le personnage a-t-il compris la réplique ? */
  understood?: boolean;
  /** Phrase modèle / correction proposée pour ce tour (pour « rejouer mon rôle »). */
  better?: { ar: string; tr: string; fr: string };
  /** Prise de voix du joueur (gardée en mémoire pendant la partie seulement). */
  clip?: string;
}
/** Voix d'un interlocuteur sans fiche PNJ (passant). */
export interface LogVoice { gender: 'f' | 'm'; pitch: number }
export interface DialogueLogEntry {
  npcId: string; questId?: string; t: number; lines: LogLine[];
  /** Identifiant unique (réécoute, voix du joueur gardée en mémoire). */
  id?: string;
  /** Nom affiché, nom arabe, rôle / scène. */
  name?: string; nameAr?: string; role?: string;
  /** Langue de la conversation (darija ou arabe standard). */
  lang?: LangId;
  voice?: LogVoice;
}

export interface Settings {
  helpLevel: HelpLevel;
  showTranslit: boolean;
  showTranslation: boolean;
  showHarakat: boolean;
  ttsRate: number;
  micSensitivity: number;
  sttEngine: SttEngine;
  quality: QualityPreset;
  textScale: number;
  colorblind: boolean;
  subtitlesAlways: boolean;
  ambientFrequency: number;
  adhan: boolean;
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  ambienceVolume: number;
  uiLang: 'fr' | 'en';
  mouseSensitivity: number;
  invertY: boolean;
  /** Minutes de jeu par seconde réelle. */
  timeScale: number;
  useLlm: boolean;
}

export interface GameState {
  started: boolean;
  profile: { name: string; appearance: Appearance | null };
  lang: LangId;
  cefr: Cefr;
  money: number;
  xp: number;
  level: number;
  skills: { listening: number; speaking: number; vocabulary: number; pronunciation: number };
  needs: { hunger: number; energy: number };
  reputation: Record<string, number>;
  friendship: Record<string, number>;
  inventory: Record<string, number>;
  quests: { active: Record<string, number>; completed: string[]; flags: Record<string, boolean> };
  vocab: Record<string, SrsCard>;
  dialogueLog: DialogueLogEntry[];
  messages: PhoneMessage[];
  /** Minutes de jeu écoulées depuis le jour 1 à 00:00. */
  clock: number;
  streak: { lastDate: string; count: number };
  combo: number;
  bestCombo: number;
  badges: string[];
  stats: { conversations: number; perfectReplies: number; wordsSpoken: number; helpUsed: number; encounters?: number };
  position: { x: number; y: number; z: number; interior: string | null; yaw: number };
  waypoint: { x: number; z: number; label: string } | null;
  /** Révision : dernier jour de jeu où la révision du matin a été faite, sessions, quiz, lettres maîtrisées. */
  study: StudyState;
  /** Activité par jour réel (AAAA-MM-JJ) : XP gagnés, exercices de révision, secondes de parole. */
  activity: Record<string, DayActivity>;
  settings: Settings;
}

export interface DayActivity { xp: number; reviews: number; talk: number }

export interface StudyState {
  lastDay: number; sessions: number; quizRight: number; quizTotal: number; letters: string[];
  /** Dictées réussies / faites, répétitions orales et meilleur score (0..1). */
  dictRight: number; dictTotal: number; oralCount: number; oralBest: number;
  /** Dernier jour où la phrase du jour a été envoyée / réutilisée en conversation. */
  phraseDay: number; phraseUsedDay: number;
  /** Fiches de grammaire dont le petit test est réussi. */
  grammar: string[];
  /** Quiz du comparateur darija / arabe standard : bonnes réponses / questions. */
  cmpRight: number; cmpTotal: number;
}

export const defaultSettings: Settings = {
  helpLevel: 'full',
  showTranslit: true,
  showTranslation: true,
  showHarakat: true,
  ttsRate: 1,
  micSensitivity: 0.5,
  sttEngine: 'auto',
  quality: 'auto',
  textScale: 1,
  colorblind: false,
  subtitlesAlways: true,
  ambientFrequency: 0.5,
  adhan: false,
  musicVolume: 0, // pas de musique dans le jeu : seulement ambiance, voix et effets
  sfxVolume: 0.8,
  voiceVolume: 1,
  ambienceVolume: 0.6,
  uiLang: 'fr',
  mouseSensitivity: 1,
  invertY: false,
  timeScale: 1,
  useLlm: true,
};

export const initialState = (): GameState => ({
  started: false,
  profile: { name: '', appearance: null },
  lang: 'ar-dz',
  cefr: 'A1',
  money: 5000,
  xp: 0,
  level: 1,
  skills: { listening: 0, speaking: 0, vocabulary: 0, pronunciation: 0 },
  needs: { hunger: 80, energy: 90 },
  reputation: {},
  friendship: {},
  inventory: {},
  quests: { active: {}, completed: [], flags: {} },
  vocab: {},
  dialogueLog: [],
  messages: [],
  clock: 7 * 60 + 30,
  streak: { lastDate: '', count: 0 },
  combo: 0,
  bestCombo: 0,
  badges: [],
  stats: { conversations: 0, perfectReplies: 0, wordsSpoken: 0, helpUsed: 0, encounters: 0 },
  position: { x: 0, y: 0, z: 0, interior: null, yaw: 0 },
  waypoint: null,
  study: { lastDay: 0, sessions: 0, quizRight: 0, quizTotal: 0, letters: [], dictRight: 0, dictTotal: 0, oralCount: 0, oralBest: 0, phraseDay: 0, phraseUsedDay: 0, grammar: [], cmpRight: 0, cmpTotal: 0 },
  activity: {},
  settings: { ...defaultSettings },
});

export const store = createStore<GameState>()(() => initialState());

/** Raccourcis. */
export const getState = () => store.getState();
export const setState = (partial: Partial<GameState> | ((s: GameState) => Partial<GameState>)) => store.setState(partial);

export const XP_PER_LEVEL = (lvl: number) => 100 + (lvl - 1) * 60;

export function gameHour(clock = getState().clock): number { return (clock % 1440) / 60; }
export function gameDay(clock = getState().clock): number { return Math.floor(clock / 1440) + 1; }
export function formatClock(clock = getState().clock): string {
  const m = Math.floor(clock % 1440);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
