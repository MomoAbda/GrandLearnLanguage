/**
 * Texte arabe à afficher selon le réglage « Harakat (voyelles) » :
 * - arabe standard : les voyelles sont déjà dans les données (on les retire si l'option est coupée) ;
 * - darija : on les ajoute automatiquement d'après la translittération (voir vocalize.ts).
 */
import { getState } from '../state/store';
import type { LangId } from '../data/schemas';
import { getPack } from './registry';
import { stripHarakat } from './util';
import { vocalize } from './vocalize';

export function arDisplay(t: { ar: string; tr?: string } | null | undefined): string {
  if (!t) return '';
  if (!getState().settings.showHarakat) return stripHarakat(t.ar);
  return getPack().hasHarakat ? t.ar : vocalize(t.ar, t.tr);
}

/** Même chose pour une langue donnée (comparateur : les deux variétés côte à côte). */
export function arDisplayFor(t: { ar: string; tr?: string } | null | undefined, lang: LangId): string {
  if (!t) return '';
  if (!getState().settings.showHarakat) return stripHarakat(t.ar);
  return getPack(lang).hasHarakat ? t.ar : vocalize(t.ar, t.tr);
}
