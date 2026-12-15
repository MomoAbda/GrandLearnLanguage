/**
 * Vocalisation automatique (harakat) de la darija à partir de sa translittération.
 *
 * La darija s'écrit sans voyelles, mais chaque réplique du jeu (et du LLM) est
 * accompagnée de son arabizi (« wach rak »). On aligne les lettres arabes sur les
 * sons de l'arabizi (programmation dynamique), puis on place :
 *   - fatha / kasra / damma selon la voyelle prononcée après la consonne ;
 *   - la voyelle courte assortie devant une voyelle longue (ا ي و) ;
 *   - shadda quand l'arabizi double la consonne (« bezzaf » → بَزَّاف) ;
 *   - soukoun quand deux consonnes se suivent dans un mot (« ch7al » → شْحَال).
 * Si l'alignement est trop incertain, le texte est rendu tel quel (jamais de
 * voyelles fantaisistes).
 */

const FATHA = 'َ', DAMMA = 'ُ', KASRA = 'ِ', SHADDA = 'ّ', SUKUN = 'ْ';
const HAS_HARAKAT = /[ً-ْ]/;
const AR_LETTER = /[ء-يٱ-ۓڤڨگپ]/;

type Unit = { s: string; v: boolean };

/** Lettre arabe → sons consonantiques arabizi compatibles. */
const CONS: Record<string, string[]> = {
  'ب': ['b', 'p'], 'پ': ['p', 'b'], 'ت': ['t'], 'ث': ['t', 'th'], 'ج': ['j', 'dj', 'g'], 'ح': ['7', 'h'], 'خ': ['kh', '5', 'x'],
  'د': ['d'], 'ذ': ['d', 'dh', 'th', 'z'], 'ر': ['r'], 'ز': ['z'], 'س': ['s', 'c'], 'ش': ['ch', 'sh'], 'ص': ['s'],
  'ض': ['d', 'dh'], 'ط': ['t'], 'ظ': ['d', 'dh', 'z'], 'ع': ['3'], 'غ': ['gh', 'r'], 'ف': ['f', 'v'], 'ڤ': ['v', 'f'],
  'ق': ['9', 'q', 'k', 'g'], 'ڨ': ['g', '9', 'q'], 'گ': ['g'], 'ك': ['k', 'c', 'q'], 'ل': ['l'], 'م': ['m'], 'ن': ['n'],
  'ه': ['h'], 'و': ['w'], 'ي': ['y', 'j'], 'ى': [], 'ا': [], 'ة': ['t'], 'أ': ['2', "'"], 'إ': ['2', "'"], 'آ': ['2'],
  'ؤ': ['2', "'"], 'ئ': ['2', "'", 'y'], 'ء': ['2', "'"],
};
/** Lettre arabe pouvant porter une voyelle prononcée (voyelle longue, alif, ta marbuta, hamza). */
const VOW: Record<string, string[]> = {
  'ا': ['a', 'e', 'aa'], 'ى': ['a', 'e'], 'و': ['ou', 'o', 'u', 'oo'], 'ي': ['i', 'e', 'ee', 'ii'], 'ة': ['a', 'e'],
  'أ': ['a', 'e', 'o', 'ou', 'u', 'i'], 'إ': ['i', 'e'], 'آ': ['a', 'aa'], 'ؤ': ['ou', 'o', 'u'], 'ئ': ['i', 'e'],
};
const SHORT: Record<string, string> = { a: FATHA, aa: FATHA, e: FATHA, i: KASRA, ii: KASRA, ee: KASRA, o: DAMMA, ou: DAMMA, u: DAMMA, oo: DAMMA };
/** Voyelle courte devant une voyelle longue. */
/** Lettres solaires : l'article les redouble (« ech-chems »). */
const SUN = 'تثدذرزسشصضطظلن';
const BEFORE_LONG: Record<string, string> = { 'ا': FATHA, 'ى': FATHA, 'آ': FATHA, 'ة': FATHA, 'ي': KASRA, 'و': DAMMA };

function units(tr: string): Unit[] {
  // gabarits {name} et nombres isolés : rien à aligner
  const s = tr.replace(/\{[^}]*\}/g, ' ').replace(/(^|[^a-z0-9])\d+(?=$|[^a-z0-9])/gi, '$1 ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9']/g, '');
  const out: Unit[] = [];
  let i = 0;
  const DI = ['kh', 'gh', 'ch', 'sh', 'th', 'dh', 'dj'];
  while (i < s.length) {
    const two = s.slice(i, i + 2);
    if (two === 'ou' || two === 'oo' || two === 'ee' || two === 'aa' || two === 'ii') { out.push({ s: two, v: true }); i += 2; continue; }
    if (DI.includes(two)) { out.push({ s: two, v: false }); i += 2; continue; }
    const c = s[i];
    if ('aeiou'.includes(c)) out.push({ s: c, v: true });
    else out.push({ s: c, v: false });
    i++;
  }
  return out;
}

const cache = new Map<string, string>();

/** Ajoute les harakat à un texte arabe sans voyelles, guidé par sa translittération. */
export function vocalize(ar: string, tr: string | undefined): string {
  if (!tr || !ar || HAS_HARAKAT.test(ar)) return ar;
  const key = `${ar}\u0000${tr}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const res = align(ar, tr);
  if (cache.size > 4000) cache.clear();
  cache.set(key, res);
  return res;
}

function align(ar: string, tr: string): string {
  // lettres arabes (index dans la chaîne) et fin de mot
  const L: { ch: string; idx: number; last: boolean }[] = [];
  for (let i = 0; i < ar.length; i++) {
    if (!AR_LETTER.test(ar[i])) continue;
    const nextIsLetter = i + 1 < ar.length && AR_LETTER.test(ar[i + 1]);
    L.push({ ch: ar[i], idx: i, last: !nextIsLetter });
  }
  const first = L.map((_l, k) => k === 0 || L[k - 1].last);
  const U = units(tr);
  const n = L.length, m = U.length;
  if (!n || !m) return ar;

  const INF = 1e9;
  const dp: Float64Array[] = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(INF));
  // back : 1 = saut de voyelle tr, 2 = lettre seule ↔ unité, 3 = lettre ↔ consonne doublée, 4 = saut de lettre, 5 = saut de consonne tr
  const back: Uint8Array[] = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  dp[0][0] = 0;
  const consOk = (ch: string, u: Unit) => !u.v && (CONS[ch] ?? []).includes(u.s);
  const vowOk = (ch: string, u: Unit, isFirst: boolean) => u.v && ((VOW[ch] ?? []).includes(u.s) || (ch === 'ا' && isFirst));
  const skipCost = (ch: string) => ('اله'.includes(ch) ? 0.5 : 'وي'.includes(ch) ? 0.8 : ch === 'ة' ? 0.3 : 1);
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      const c = dp[i][j];
      if (c >= INF) continue;
      const relax = (a: number, b: number, v: number, how: number) => { if (v < dp[a][b]) { dp[a][b] = v; back[a][b] = how; } };
      if (j < m && U[j].v) relax(i, j + 1, c, 1);
      if (j < m && !U[j].v) relax(i, j + 1, c + 1, 5);
      if (i < n) relax(i + 1, j, c + skipCost(L[i].ch), 4);
      if (i < n && j < m) {
        if (consOk(L[i].ch, U[j]) || vowOk(L[i].ch, U[j], first[i])) relax(i + 1, j + 1, c, 2);
        if (j + 1 < m && !U[j].v && U[j].s === U[j + 1].s && consOk(L[i].ch, U[j])) relax(i + 1, j + 2, c, 3);
      }
    }
  }
  const total = dp[n][m];
  if (total > Math.max(1.5, n * 0.3)) return ar; // alignement douteux : on s'abstient

  // reconstruction : pour chaque lettre, l'unité appariée
  const match: { j: number; double: boolean }[] = new Array(n).fill(null).map(() => ({ j: -1, double: false }));
  const consumedBy = new Int32Array(m).fill(-1);
  let i = n, j = m;
  while (i > 0 || j > 0) {
    const how = back[i][j];
    if (how === 1 || how === 5) j--;
    else if (how === 4) i--;
    else if (how === 2) { match[i - 1] = { j: j - 1, double: false }; consumedBy[j - 1] = i - 1; i--; j--; }
    else if (how === 3) { match[i - 1] = { j: j - 2, double: true }; consumedBy[j - 2] = i - 1; consumedBy[j - 1] = i - 1; i--; j -= 2; }
    else break;
  }

  const marks: string[] = new Array(n).fill('');
  for (let k = 0; k < n; k++) {
    const mt = match[k];
    if (mt.j < 0) continue;
    const u = U[mt.j];
    if (u.v) continue; // voyelle longue / alif porteur : pas de signe
    // article + lettre solaire : la lettre est redoublée même si l'arabizi ne le montre pas
    const sunArticle = k >= 2 && L[k - 1].ch === 'ل' && match[k - 1].j < 0 && L[k - 2].ch === 'ا' && first[k - 2] && SUN.includes(L[k].ch);
    const doubled = mt.double || sunArticle;
    let mark = doubled ? SHADDA : '';
    const after = mt.j + (mt.double ? 2 : 1);
    const nu = U[after];
    if (L[k].last) { marks[k] = mark; continue; } // fin de mot : pas de voyelle finale en darija
    if (nu && nu.v && consumedBy[after] < 0) mark += SHORT[nu.s] ?? '';
    else if (nu && nu.v && consumedBy[after] === k + 1 && BEFORE_LONG[L[k + 1].ch]) mark += BEFORE_LONG[L[k + 1].ch];
    else if (!doubled && (!nu || !nu.v)) mark += SUKUN;
    marks[k] = mark;
  }

  let out = '';
  let k = 0;
  for (let p = 0; p < ar.length; p++) {
    out += ar[p];
    if (k < n && L[k].idx === p) { out += marks[k]; k++; }
  }
  return out;
}
