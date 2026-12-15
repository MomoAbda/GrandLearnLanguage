/**
 * Prénoms des passants (noms propres : identiques dans toutes les langues cibles,
 * écrits en arabe et en latin). Chaque passant reçoit un prénom stable.
 */
import type { Triple } from './schemas';

const P = (ar: string, tr: string): Triple => ({ ar, tr, fr: tr });

export const NAMES_M: Triple[] = [
  P('كريم', 'Karim'), P('أمين', 'Amine'), P('رياض', 'Riad'), P('بلال', 'Bilal'), P('سمير', 'Samir'), P('نسيم', 'Nassim'),
  P('عادل', 'Adel'), P('وليد', 'Walid'), P('هشام', 'Hichem'), P('رضا', 'Réda'), P('إلياس', 'Ilyes'), P('مهدي', 'Mehdi'),
  P('عمر', 'Omar'), P('فاروق', 'Farouk'), P('زكريا', 'Zakaria'), P('أنيس', 'Anis'), P('صالح', 'Salah'), P('نبيل', 'Nabil'),
];
export const NAMES_F: Triple[] = [
  P('أمينة', 'Amina'), P('سارة', 'Sarah'), P('ياسمين', 'Yasmine'), P('ليلى', 'Leïla'), P('إيمان', 'Imane'), P('سلمى', 'Selma'),
  P('خديجة', 'Khadidja'), P('نور', 'Nour'), P('رانية', 'Rania'), P('سعاد', 'Souad'), P('كنزة', 'Kenza'), P('حياة', 'Hayat'),
  P('مريم', 'Meriem'), P('لينا', 'Lina'), P('فلة', 'Fella'), P('دنيا', 'Dounia'), P('وردة', 'Warda'), P('صبرينة', 'Sabrina'),
];

export interface Person { name: Triple; female: boolean; kid: boolean }

export function randomName(rand: () => number, female: boolean): Triple {
  const list = female ? NAMES_F : NAMES_M;
  return list[Math.floor(rand() * list.length)];
}
