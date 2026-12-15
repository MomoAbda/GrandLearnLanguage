/**
 * Utilitaires linguistiques indépendants de la langue :
 * normalisation (arabe + arabizi), gabarits de répliques, suppression des harakat.
 */
import type { Triple } from '../data/schemas';

/** Constructeur compact de réplique. */
export const t = (ar: string, tr: string, fr: string): Triple => ({ ar, tr, fr });

const HARAKAT = /[ً-ٰٟۖ-ۭ]/g;

/** Supprime voyelles brèves, shadda, sukun, tanwin. */
export function stripHarakat(s: string): string {
  return s.replace(HARAKAT, '');
}

/**
 * Normalisation pour la reconnaissance tolérante :
 * - arabe : harakat, tatweel, variantes d'alif/hamza, ta marbuta, alif maqsura, lettres maghrébines ;
 * - latin/arabizi : minuscules, accents, doublons de lettres, ponctuation.
 */
export function normalize(input: string): string {
  let s = input.toLowerCase();
  s = stripHarakat(s).replace(/ـ/g, '');
  s = s.replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/ڤ/g, 'ق').replace(/گ/g, 'ق').replace(/ڨ/g, 'ق').replace(/پ/g, 'ب').replace(/ﻻ/g, 'لا');
  // chiffres arabes orientaux -> occidentaux
  s = s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  s = s.replace(/['’`´\-_.,!?;:«»"()،؟؛]/g, ' ');
  // arabizi : variantes fréquentes
  s = s.replace(/ch/g, 'sh').replace(/ou/g, 'u').replace(/kh/g, 'x').replace(/gh/g, 'g').replace(/q/g, 'k').replace(/e/g, 'a');
  // « 9 » = qaf seulement s'il est collé à des lettres (sinon c'est un nombre)
  s = s.replace(/(?<=[a-z])9|9(?=[a-z])/g, 'k');
  s = s.replace(/([a-z])\1+/g, '$1');
  return ` ${s.replace(/\s+/g, ' ').trim()} `;
}

/** Remplit les gabarits {item} {qty} {price} {name} {place} {time} avec des Triple ou des chaînes. */
export function fill(line: Triple, vars: Record<string, Triple | string | number | undefined>): Triple {
  const rep = (field: keyof Triple, s: string) =>
    s.replace(/\{(\w+)\}/g, (_m, k: string) => {
      const v = vars[k];
      if (v === undefined) return '';
      if (typeof v === 'string' || typeof v === 'number') return String(v);
      return v[field];
    });
  return { ar: rep('ar', line.ar), tr: rep('tr', line.tr), fr: rep('fr', line.fr) };
}

export function pick<T>(arr: T[] | undefined, seed?: number): T | undefined {
  if (!arr || arr.length === 0) return undefined;
  const i = seed === undefined ? Math.floor(Math.random() * arr.length) : Math.abs(Math.floor(seed)) % arr.length;
  return arr[i];
}

/** Distance de Levenshtein (pour la similarité phonétique approximative). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

export function similarity(a: string, b: string): number {
  const max = Math.max(a.length, b.length);
  return max === 0 ? 1 : 1 - levenshtein(a, b) / max;
}

/**
 * Squelette phonétique : rapproche l'arabe et l'arabizi d'une même forme latine grossière
 * pour comparer ce que dit le joueur (souvent transcrit en arabe) avec un modèle.
 */
const AR2LAT: Record<string, string> = {
  'ا': 'a', 'ب': 'b', 'ت': 't', 'ث': 't', 'ج': 'j', 'ح': 'h', 'خ': 'x', 'د': 'd', 'ذ': 'd', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh',
  'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'd', 'ع': 'a', 'غ': 'g', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h',
  'و': 'u', 'ي': 'i', 'ء': '', ' ': ' ',
};
export function skeleton(s: string): string {
  const n = normalize(s).trim();
  let out = '';
  for (const ch of n) out += AR2LAT[ch] ?? (/[a-z0-9 ]/.test(ch) ? ch : '');
  out = out.replace(/3/g, 'a').replace(/7/g, 'h').replace(/2/g, '').replace(/[aiuo]/g, (v) => (v === 'o' ? 'u' : v));
  // on ignore les voyelles pour une comparaison consonantique tolérante
  return out.replace(/[aeiuo]/g, '').replace(/([a-z])\1+/g, '$1').replace(/\s+/g, ' ').trim();
}

export function isArabicScript(s: string): boolean {
  return /[؀-ۿ]/.test(s);
}
