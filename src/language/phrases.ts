/**
 * Phrases d'entraînement (dictée, répétition orale, phrase du jour), tirées du
 * contenu déjà écrit pour chaque pack : conversations sociales (ce que disent
 * les passants, leurs réactions, les réponses modèles) et notes culturelles.
 * Aucun texte en langue cible ici : tout vient du pack actif.
 */
import type { Triple } from '../data/schemas';
import { getPack } from './registry';
import { getState, type Cefr } from '../state/store';

export interface Phrase {
  line: Triple; context: string; level: 'A1' | 'A2' | 'B1';
  /** Réplique que le joueur peut dire lui-même (réponse modèle d'une conversation de passant). */
  playerLine?: boolean;
}

const LEVELS: Cefr[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
const words = (t: Triple) => t.ar.trim().split(/\s+/).length;

const cache = new Map<string, Phrase[]>();

/** Toutes les phrases utilisables du pack (sans gabarits {name}, de 1 à 8 mots), sans doublons. */
export function phrasePool(): Phrase[] {
  const pack = getPack();
  const hit = cache.get(pack.id);
  if (hit) return hit;
  const seen = new Set<string>();
  const out: Phrase[] = [];
  const add = (line: Triple | undefined, context: string, level: Phrase['level'], playerLine = false) => {
    if (!line || /[{}]/.test(line.ar + line.tr + line.fr)) return;
    const n = words(line);
    if (n < 1 || n > 8) return;
    const key = line.ar.replace(/[ً-ٰٟ]/g, '').replace(/[!?.,،؟]/g, '').trim();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ line, context, level, playerLine });
  };
  for (const sc of pack.social) {
    for (const st of sc.steps) {
      add(st.model, sc.titleFr, sc.level, !sc.vendor);
      add(st.say, sc.titleFr, sc.level);
      add(st.ok, sc.titleFr, sc.level);
    }
  }
  for (const c of pack.culture) for (const e of c.examples) add(e, c.title, 'A1');
  cache.set(pack.id, out);
  return out;
}

/** Phrases adaptées au niveau CECRL du joueur, filtrées par longueur. */
export function phrasesFor(minWords: number, maxWords: number): Phrase[] {
  const lvl = LEVELS.indexOf(getState().cefr);
  const all = phrasePool().filter((p) => { const n = words(p.line); return n >= minWords && n <= maxWords; });
  const fit = all.filter((p) => LEVELS.indexOf(p.level) <= Math.max(0, lvl));
  return fit.length >= 6 ? fit : all;
}

/** Phrase du jour : la même pour un jour de jeu donné, courte et utile (2 à 6 mots). */
export function phraseOfDay(day: number): Phrase | null {
  // ce que le joueur dira vraiment aux passants (pas les répliques des marchands)
  const all = phrasesFor(2, 6);
  const own = all.filter((p) => p.playerLine);
  const list = own.length >= 5 ? own : all;
  if (!list.length) return null;
  // pas premier avec la taille de la liste : toutes les phrases passent avant qu'une revienne
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  let step = 7;
  while (gcd(step, list.length) !== 1) step++;
  return list[(((day - 1) * step) % list.length + list.length) % list.length];
}
