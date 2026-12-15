/**
 * Registre des packs de langue. Pour ajouter une langue :
 *   1. créer src/language/<id>/index.ts qui exporte un LanguagePack ;
 *   2. l'ajouter au tableau PACKS ci-dessous.
 * Rien d'autre à modifier dans le moteur.
 */
import type { LangId } from '../data/schemas';
import type { LanguagePack } from './types';
import { arDz } from './ar-dz';
import { arMsa } from './ar-msa';
import { getState } from '../state/store';

export const PACKS: LanguagePack[] = [arDz, arMsa];
const BY_ID: Record<string, LanguagePack> = Object.fromEntries(PACKS.map((p) => [p.id, p]));

export function getPack(id: LangId = getState().lang): LanguagePack {
  return BY_ID[id] ?? arDz;
}

export function vocabById(id: string, lang?: LangId) {
  return getPack(lang).vocab.find((v) => v.id === id);
}
