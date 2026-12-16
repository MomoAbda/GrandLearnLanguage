/**
 * Comparateur darija ↔ arabe standard.
 * Les deux packs partagent leurs identifiants (mots, scènes sociales, aide, fiches de
 * grammaire) : on les aligne pour montrer la même idée dans les deux variétés, et on
 * mesure ce qu'elles ont en commun, mot par mot.
 */
import { getPack } from './registry';
import { normalize, similarity, skeleton } from './util';
import type { VocabEntry } from './types';

export const DZ = 'ar-dz' as const;
export const MSA = 'ar-msa' as const;

export interface Side { ar: string; tr: string }
export type PairKind = 'mot' | 'phrase' | 'grammaire';
/** same = identique (aux voyelles près), close = beaucoup de mots en commun, diff = autre façon de dire. */
export type Verdict = 'same' | 'close' | 'diff';

export interface Pair {
  id: string;
  kind: PairKind;
  fr: string;
  /** Sens légèrement différent côté arabe standard (affiché en petit). */
  frMsa?: string;
  /** Thème (mots) ou titre de fiche (grammaire). */
  group?: string;
  level?: string;
  note?: string;
  dz: Side;
  msa: Side;
  verdict: Verdict;
  /** Index des mots de chaque côté qui existent aussi dans l'autre variété. */
  sharedDz: number[];
  sharedMsa: number[];
}

/** Une grande différence entre darija et arabe standard, avec des exemples. */
export interface KeyDiff { id: string; title: string; explain: string; examples: { fr: string; dz: Side; msa: Side }[] }

const s = (ar: string, tr: string): Side => ({ ar, tr });

export const KEY_DIFFS: KeyDiff[] = [
  {
    id: 'questions', title: 'Les mots pour poser une question',
    explain: 'La darija a ses propres mots interrogatifs, souvent plus courts. Ils reviennent sans arrêt en ville : à reconnaître en premier.',
    examples: [
      { fr: 'quoi ?', dz: s('واش؟', 'wech ?'), msa: s('مَاذَا؟', 'mādhā ?') },
      { fr: 'comment ?', dz: s('كيفاش؟', 'kifach ?'), msa: s('كَيْفَ؟', 'kayfa ?') },
      { fr: 'où ?', dz: s('وين؟', 'win ?'), msa: s('أَيْنَ؟', 'ayna ?') },
      { fr: 'combien ?', dz: s('شحال؟', 'ch7al ?'), msa: s('كَمْ؟', 'kam ?') },
    ],
  },
  {
    id: 'negation', title: 'La négation « ma…ch »',
    explain: 'En darija, on encadre le verbe avec ma… et …ch (comme « ne… pas »). L\'arabe standard met un seul mot devant : lā (présent), lam (passé), laysa (« ne pas être »).',
    examples: [
      { fr: 'je ne sais pas', dz: s('ما نعرفش', 'ma n3refch'), msa: s('لَا أَعْرِفُ', 'lā aʿrifu') },
      { fr: 'je n\'ai pas compris', dz: s('ما فهمتش', 'ma fhemtch'), msa: s('لَمْ أَفْهَمْ', 'lam afham') },
    ],
  },
  {
    id: 'kayen', title: '« Il y a » et « il n\'y a pas »',
    explain: 'kayen / makach en darija, yūjad / lā yūjad en arabe standard. Très utile chez les commerçants.',
    examples: [
      { fr: 'il y a du pain', dz: s('كاين الخبز', 'kayen lkhobz') , msa: s('يُوجَدُ خُبْزٌ', 'yūjadu khubzun') },
      { fr: 'il n\'y en a pas', dz: s('ماكاش', 'makach'), msa: s('لَا يُوجَدُ', 'lā yūjadu') },
    ],
  },
  {
    id: 'rani', title: '« Je suis » : rani, rak…',
    explain: 'La darija dit « rani » (je suis), « rak » (tu es), « rah » (il est). L\'arabe standard n\'a pas de verbe « être » au présent : on met simplement le pronom.',
    examples: [
      { fr: 'je vais bien', dz: s('راني مليح', 'rani mli7'), msa: s('أَنَا بِخَيْرٍ', 'anā bi-khayr') },
      { fr: 'tu es où ?', dz: s('وين راك؟', 'win rak ?'), msa: s('أَيْنَ أَنْتَ؟', 'ayna anta ?') },
    ],
  },
  {
    id: 'conjugaison', title: 'Le présent : n- contre a-',
    explain: 'Pour « je », la darija commence le verbe par n- ; l\'arabe standard par a-. Pour « nous », la darija ajoute -ou à la fin ; l\'arabe standard commence par na-.',
    examples: [
      { fr: 'j\'écris', dz: s('نكتب', 'nekteb'), msa: s('أَكْتُبُ', 'aktubu') },
      { fr: 'nous écrivons', dz: s('نكتبو', 'nektbou'), msa: s('نَكْتُبُ', 'naktubu') },
    ],
  },
  {
    id: 'vouloir', title: '« Je veux »',
    explain: 'En darija, « n7abb » veut dire à la fois « j\'aime » et « je veux ». L\'arabe standard distingue urīdu (je veux) et uḥibbu (j\'aime).',
    examples: [
      { fr: 'je veux un café', dz: s('نحب قهوة', 'n7abb qahwa'), msa: s('أُرِيدُ قَهْوَةً', 'urīdu qahwatan') },
    ],
  },
  {
    id: 'futur', title: 'Le futur',
    explain: 'La darija utilise « rayah » (je vais…) devant le verbe. L\'arabe standard colle sa- devant le verbe, ou met sawfa.',
    examples: [
      { fr: 'je vais aller au marché', dz: s('رايح نروح للسوق', 'rayah nrou7 lessouq'), msa: s('سَأَذْهَبُ إِلَى السُّوقِ', 'sa-adhhabu ilā s-sūq') },
    ],
  },
  {
    id: 'sons', title: 'Des sons qui changent',
    explain: 'En darija d\'Alger, ث se prononce t, ذ se prononce d, et ق devient souvent g (écrit ڨ). Le mot est le même, seule la prononciation glisse.',
    examples: [
      { fr: 'trois', dz: s('تلاتة', 'tlata'), msa: s('ثَلَاثَةٌ', 'thalāthatun') },
      { fr: 'ceci', dz: s('هادا', 'hada'), msa: s('هَذَا', 'hādhā') },
      { fr: 'il a dit', dz: s('ڨال', 'gal'), msa: s('قَالَ', 'qāla') },
    ],
  },
  {
    id: 'possession', title: '« À moi » : ta3',
    explain: 'La darija peut dire « ta3i » (à moi) après le nom. L\'arabe standard colle toujours la terminaison au nom : baytī (ma maison).',
    examples: [
      { fr: 'ma maison', dz: s('الدار تاعي', 'eddar ta3i'), msa: s('بَيْتِي', 'baytī') },
    ],
  },
  {
    id: 'emprunts', title: 'Mots venus du français… et d\'ailleurs',
    explain: 'La darija a adopté beaucoup de mots français, berbères ou turcs. L\'arabe standard utilise le mot arabe. Les deux sont compris, mais au marché d\'Alger on entendra surtout la darija.',
    examples: [
      { fr: 'la voiture', dz: s('الطوموبيل', 'tomobil'), msa: s('السَّيَّارَةُ', 'as-sayyāra') },
      { fr: 'beaucoup', dz: s('بزاف', 'bezzaf'), msa: s('كَثِيرًا', 'kathīran') },
      { fr: 'maintenant', dz: s('ضرك', 'dorka'), msa: s('الْآنَ', 'al-āna') },
    ],
  },
  {
    id: 'finales', title: 'Les fins de mots',
    explain: 'L\'arabe standard prononce des voyelles de fin (-u, -a, -i, -un…) qui marquent la fonction du mot. La darija les laisse tomber : les mots sont plus courts et s\'enchaînent vite.',
    examples: [
      { fr: 'bonjour (le matin)', dz: s('صباح الخير', 'sbah lkhir'), msa: s('صَبَاحُ الْخَيْرِ', 'ṣabāḥu l-khayr') },
    ],
  },
];

/** Mots d'un texte arabe, sans ponctuation ni voyelles. */
function words(ar: string): string[] {
  return ar.split(/\s+/).filter(Boolean).map((w) => normalize(w).trim()).map((w) => w.replace(/^ال/, ''));
}

/** Compare les deux côtés et indique quels mots ils partagent. */
export function compareSides(dz: Side, msa: Side): Pick<Pair, 'verdict' | 'sharedDz' | 'sharedMsa'> {
  const a = words(dz.ar), b = words(msa.ar);
  const close = (x: string, y: string) => {
    if (!x || !y) return false;
    if (x === y) return true;
    if (Math.min(x.length, y.length) >= 3 && similarity(x, y) >= 0.75) return true;
    // même squelette de consonnes (نتا / أنت, غالي / غال)
    const kx = skeleton(x), ky = skeleton(y);
    return kx.length >= 2 && kx === ky;
  };
  const sharedDz = a.map((x, i) => (b.some((y) => close(x, y)) ? i : -1)).filter((i) => i >= 0);
  const sharedMsa = b.map((y, i) => (a.some((x) => close(x, y)) ? i : -1)).filter((i) => i >= 0);
  const same = a.join(' ') === b.join(' ');
  const ratio = (sharedDz.length + sharedMsa.length) / Math.max(1, a.length + b.length);
  return { verdict: same ? 'same' : ratio >= 0.5 ? 'close' : 'diff', sharedDz, sharedMsa };
}

const spoken = (ar: string) => ar.replace(/\s*\/\s*/g, '، ');
const filled = (ar: string) => !/[{}]/.test(ar);

let cache: Pair[] | null = null;

/** Toutes les paires alignées (calculées une fois). */
export function allPairs(): Pair[] {
  if (cache) return cache;
  const dz = getPack(DZ), msa = getPack(MSA);
  const out: Pair[] = [];
  const add = (p: Omit<Pair, 'verdict' | 'sharedDz' | 'sharedMsa'>) => out.push({ ...p, ...compareSides(p.dz, p.msa) });

  // mots du carnet
  const msaVocab = new Map<string, VocabEntry>(msa.vocab.map((v) => [v.id, v]));
  for (const v of dz.vocab) {
    const m = msaVocab.get(v.id);
    if (!m) continue;
    add({ id: `w:${v.id}`, kind: 'mot', fr: v.fr, frMsa: m.fr !== v.fr ? m.fr : undefined, group: v.theme, level: v.level, note: v.note, dz: s(v.ar, v.tr), msa: s(m.arVoc ?? m.ar, m.tr) });
  }

  // phrases : scènes sociales (répliques et réponses modèles) puis phrases d'aide
  const seen = new Set<string>();
  const phrase = (id: string, a: { ar: string; tr: string; fr: string } | undefined, b: { ar: string; tr: string } | undefined, level?: string) => {
    if (!a || !b || !filled(a.ar) || !filled(b.ar)) return;
    const key = normalize(a.ar);
    if (seen.has(key)) return;
    seen.add(key);
    add({ id, kind: 'phrase', fr: a.fr, level, dz: s(a.ar, a.tr), msa: s(b.ar, b.tr) });
  };
  const msaScenes = new Map(msa.social.map((sc) => [sc.id, sc]));
  for (const sc of dz.social) {
    const m = msaScenes.get(sc.id);
    if (!m) continue;
    sc.steps.forEach((st, i) => {
      const ms = m.steps[i];
      if (!ms) return;
      phrase(`s:${sc.id}:${i}:say`, st.say, ms.say, sc.level);
      phrase(`s:${sc.id}:${i}:model`, st.model, ms.model, sc.level);
    });
  }
  for (const [intent, lines] of Object.entries(dz.help)) {
    const ml = msa.help[intent as keyof typeof msa.help];
    phrase(`h:${intent}`, lines?.[0], ml?.[0]);
  }

  // grammaire : les tableaux, ligne à ligne
  const msaSheets = new Map(msa.grammar.map((g) => [g.id, g]));
  for (const g of dz.grammar) {
    const m = msaSheets.get(g.id);
    if (!m) continue;
    g.table.forEach((row, i) => {
      const mr = m.table.find((r) => r.label === row.label) ?? m.table[i];
      // on ne compare que des formes de même sens (les fiches n'utilisent pas toujours le même verbe)
      if (!mr || (row.fr ?? '') !== (mr.fr ?? '')) return;
      add({ id: `g:${g.id}:${i}`, kind: 'grammaire', fr: row.fr || row.label, group: `${g.title} · ${row.label}`, level: g.level, dz: s(row.ar, row.tr), msa: s(mr.ar, mr.tr) });
    });
  }
  cache = out;
  return out;
}

/** Texte à prononcer pour un côté (les variantes « a / b » sont lues l'une après l'autre). */
export function spokenSide(side: Side): string { return spoken(side.ar); }

/** Équivalent d'un mot du carnet dans l'autre variété (pour la bulle des mots en conversation). */
export function otherVariety(wordId: string, from: string): { lang: string; label: string; side: Side } | null {
  const to = from === DZ ? MSA : DZ;
  const v = getPack(to).vocab.find((x) => x.id === wordId);
  if (!v) return null;
  return { lang: to, label: to === DZ ? 'En darija' : 'En arabe standard', side: s(to === MSA ? v.arVoc ?? v.ar : v.ar, v.tr) };
}

/** Recherche tolérante : français, arabizi ou arabe (avec ou sans voyelles). `fuzzy` : par les consonnes (2e passe). */
export function matches(p: Pair, query: string, fuzzy = false): boolean {
  const q = query.trim();
  if (!q) return true;
  const low = q.toLowerCase();
  if (p.fr.toLowerCase().includes(low) || (p.frMsa ?? '').toLowerCase().includes(low) || (p.group ?? '').toLowerCase().includes(low)) return true;
  const n = normalize(q).trim();
  if (!n) return false;
  if ([p.dz.ar, p.dz.tr, p.msa.ar, p.msa.tr].some((x) => normalize(x).includes(n))) return true;
  if (!fuzzy) return false;
  // arabizi approximatif : « ch7al » retrouve « chhal », « 3likoum » retrouve « alaykum »…
  const k = skeleton(q);
  return k.length >= 3 && [p.dz.tr, p.msa.tr, p.dz.ar, p.msa.ar].some((x) => skeleton(x).includes(k));
}
