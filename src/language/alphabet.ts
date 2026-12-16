/**
 * Alphabet arabe pour débutants : 28 lettres (+ lettres propres à la darija),
 * nom, son, translittération savante et arabizi, formes selon la position,
 * mot d'exemple vocalisé. Les voyelles brèves (harakat) ont leur propre liste.
 */
import type { Triple } from '../data/schemas';

export interface Letter {
  ch: string;
  /** Nom de la lettre, en arabe. */
  name: string;
  nameFr: string;
  /** Translittération savante / arabizi. */
  tr: string;
  arabizi: string;
  sound: string;
  /** Ne s'attache pas à la lettre suivante (ا د ذ ر ز و). */
  noJoin?: boolean;
  example: Triple;
  dzOnly?: boolean;
}

const ZWJ = '‍';

/** Formes isolée, initiale, médiane et finale (rendues par la police grâce au liant invisible). */
export function letterForms(l: Letter): { label: string; text: string }[] {
  const iso = { label: 'Isolée', text: l.ch };
  const fin = { label: 'Finale', text: ZWJ + l.ch };
  if (l.noJoin) return [iso, { label: 'Début', text: l.ch }, { label: 'Milieu', text: ZWJ + l.ch }, fin];
  return [iso, { label: 'Début', text: l.ch + ZWJ }, { label: 'Milieu', text: ZWJ + l.ch + ZWJ }, fin];
}

export const LETTERS: Letter[] = [
  { ch: 'ا', name: 'أَلِف', nameFr: 'alif', tr: 'ā / a', arabizi: 'a', sound: 'Support de voyelle ; allonge le son « a » (comme dans « papa »).', noJoin: true, example: { ar: 'أَسَد', tr: 'asad', fr: 'lion' } },
  { ch: 'ب', name: 'بَاء', nameFr: 'bā', tr: 'b', arabizi: 'b', sound: '« b » de bateau.', example: { ar: 'بَاب', tr: 'bāb', fr: 'porte' } },
  { ch: 'ت', name: 'تَاء', nameFr: 'tā', tr: 't', arabizi: 't', sound: '« t » de table.', example: { ar: 'تُفَّاح', tr: 'tuffāḥ', fr: 'pommes' } },
  { ch: 'ث', name: 'ثَاء', nameFr: 'thā', tr: 'th', arabizi: 'th', sound: '« th » anglais de « think » (langue entre les dents). En darija, souvent prononcé « t ».', example: { ar: 'ثَلَاثَة', tr: 'thalātha', fr: 'trois' } },
  { ch: 'ج', name: 'جِيم', nameFr: 'jīm', tr: 'j', arabizi: 'j / dj', sound: '« dj » de « Djamel » ou « j » de « jour » (à Alger).', example: { ar: 'جَمَل', tr: 'jamal', fr: 'chameau' } },
  { ch: 'ح', name: 'حَاء', nameFr: 'ḥā', tr: 'ḥ', arabizi: '7', sound: '« h » soufflé du fond de la gorge, comme pour embuer une vitre. N\'existe pas en français.', example: { ar: 'حَلِيب', tr: 'ḥalīb', fr: 'lait' } },
  { ch: 'خ', name: 'خَاء', nameFr: 'khā', tr: 'kh', arabizi: 'kh', sound: '« j » espagnol de « jota », « ch » allemand de « Bach ».', example: { ar: 'خُبْز', tr: 'khubz', fr: 'pain' } },
  { ch: 'د', name: 'دَال', nameFr: 'dāl', tr: 'd', arabizi: 'd', sound: '« d » de dé.', noJoin: true, example: { ar: 'دَار', tr: 'dār', fr: 'maison' } },
  { ch: 'ذ', name: 'ذَال', nameFr: 'dhāl', tr: 'dh', arabizi: 'dh', sound: '« th » anglais de « this ». En darija, souvent prononcé « d ».', noJoin: true, example: { ar: 'ذَهَب', tr: 'dhahab', fr: 'or (métal)' } },
  { ch: 'ر', name: 'رَاء', nameFr: 'rā', tr: 'r', arabizi: 'r', sound: '« r » roulé, comme en espagnol.', noJoin: true, example: { ar: 'رُمَّان', tr: 'rummān', fr: 'grenade (fruit)' } },
  { ch: 'ز', name: 'زَاي', nameFr: 'zāy', tr: 'z', arabizi: 'z', sound: '« z » de zèbre.', noJoin: true, example: { ar: 'زَيْت', tr: 'zayt', fr: 'huile' } },
  { ch: 'س', name: 'سِين', nameFr: 'sīn', tr: 's', arabizi: 's', sound: '« s » de soleil.', example: { ar: 'سُوق', tr: 'sūq', fr: 'marché' } },
  { ch: 'ش', name: 'شِين', nameFr: 'shīn', tr: 'sh', arabizi: 'ch', sound: '« ch » de chat.', example: { ar: 'شَمْس', tr: 'shams', fr: 'soleil' } },
  { ch: 'ص', name: 'صَاد', nameFr: 'ṣād', tr: 'ṣ', arabizi: 's', sound: '« s » emphatique : langue plaquée, son plus grave et plus « plein ».', example: { ar: 'صَبَاح', tr: 'ṣabāḥ', fr: 'matin' } },
  { ch: 'ض', name: 'ضَاد', nameFr: 'ḍād', tr: 'ḍ', arabizi: 'd', sound: '« d » emphatique, grave. On appelle l\'arabe « la langue du ḍād ».', example: { ar: 'ضَوْء', tr: 'ḍaw\'', fr: 'lumière' } },
  { ch: 'ط', name: 'طَاء', nameFr: 'ṭā', tr: 'ṭ', arabizi: 't', sound: '« t » emphatique, grave.', example: { ar: 'طَبِيب', tr: 'ṭabīb', fr: 'médecin' } },
  { ch: 'ظ', name: 'ظَاء', nameFr: 'ẓā', tr: 'ẓ', arabizi: 'dh', sound: '« dh » emphatique (souvent proche de ض en darija).', example: { ar: 'ظُهْر', tr: 'ẓuhr', fr: 'midi' } },
  { ch: 'ع', name: 'عَيْن', nameFr: 'ʿayn', tr: 'ʿ', arabizi: '3', sound: 'Son serré du fond de la gorge, comme un « a » étranglé. N\'existe pas en français.', example: { ar: 'عَسَل', tr: 'ʿasal', fr: 'miel' } },
  { ch: 'غ', name: 'غَيْن', nameFr: 'ghayn', tr: 'gh', arabizi: 'gh', sound: '« r » grasseyé parisien.', example: { ar: 'غَدًا', tr: 'ghadan', fr: 'demain' } },
  { ch: 'ف', name: 'فَاء', nameFr: 'fā', tr: 'f', arabizi: 'f', sound: '« f » de fête.', example: { ar: 'فِلْفِل', tr: 'filfil', fr: 'poivron' } },
  { ch: 'ق', name: 'قَاف', nameFr: 'qāf', tr: 'q', arabizi: '9 / q', sound: '« k » prononcé tout au fond de la gorge. À Alger, souvent « g » ou un coup de glotte.', example: { ar: 'قَهْوَة', tr: 'qahwa', fr: 'café' } },
  { ch: 'ك', name: 'كَاف', nameFr: 'kāf', tr: 'k', arabizi: 'k', sound: '« k » de kilo.', example: { ar: 'كِتَاب', tr: 'kitāb', fr: 'livre' } },
  { ch: 'ل', name: 'لَام', nameFr: 'lām', tr: 'l', arabizi: 'l', sound: '« l » de lune.', example: { ar: 'لَيْمُون', tr: 'laymūn', fr: 'citron' } },
  { ch: 'م', name: 'مِيم', nameFr: 'mīm', tr: 'm', arabizi: 'm', sound: '« m » de maman.', example: { ar: 'مَاء', tr: 'mā\'', fr: 'eau' } },
  { ch: 'ن', name: 'نُون', nameFr: 'nūn', tr: 'n', arabizi: 'n', sound: '« n » de nuit.', example: { ar: 'نَعْنَاع', tr: 'naʿnāʿ', fr: 'menthe' } },
  { ch: 'ه', name: 'هَاء', nameFr: 'hā', tr: 'h', arabizi: 'h', sound: '« h » expiré, léger, comme en anglais « hello ».', example: { ar: 'هِلَال', tr: 'hilāl', fr: 'croissant de lune' } },
  { ch: 'و', name: 'وَاو', nameFr: 'wāw', tr: 'w / ū', arabizi: 'w / ou', sound: '« w » de « week-end », ou voyelle longue « ou ».', noJoin: true, example: { ar: 'وَرْدَة', tr: 'warda', fr: 'rose (fleur)' } },
  { ch: 'ي', name: 'يَاء', nameFr: 'yā', tr: 'y / ī', arabizi: 'y / i', sound: '« y » de yaourt, ou voyelle longue « i ».', example: { ar: 'يَوْم', tr: 'yawm', fr: 'jour' } },
];

/** Signes complémentaires (pas des lettres de l'alphabet, mais indispensables pour lire). */
export const EXTRA_LETTERS: Letter[] = [
  { ch: 'ة', name: 'تَاء مَرْبُوطَة', nameFr: 'tā marbūṭa', tr: 'a / at', arabizi: 'a', sound: 'Fin de mot, souvent féminin : se lit « a ».', noJoin: true, example: { ar: 'مَدْرَسَة', tr: 'madrasa', fr: 'école' } },
  { ch: 'ء', name: 'هَمْزَة', nameFr: 'hamza', tr: '\'', arabizi: '2 / \'', sound: 'Coup de glotte, la petite coupure de « hé-ho ». Se pose seule ou sur ا و ي.', noJoin: true, example: { ar: 'سَمَاء', tr: 'samā\'', fr: 'ciel' } },
  { ch: 'ى', name: 'أَلِف مَقْصُورَة', nameFr: 'alif maqṣūra', tr: 'ā', arabizi: 'a', sound: 'Fin de mot : se lit « a » long (ressemble à ي sans points).', example: { ar: 'مُسْتَشْفَى', tr: 'mustashfā', fr: 'hôpital' } },
  { ch: 'لا', name: 'لَام أَلِف', nameFr: 'lām-alif', tr: 'lā', arabizi: 'la', sound: 'Ligature obligatoire de ل + ا : « la ».', noJoin: true, example: { ar: 'لَا', tr: 'lā', fr: 'non' } },
  { ch: 'ڨ', name: 'ڨَاف', nameFr: 'gāf (darija)', tr: 'g', arabizi: 'g', sound: '« g » de gare. Utilisé en Algérie pour écrire le son « g ».', dzOnly: true, example: { ar: 'ڨَاع', tr: 'gā3', fr: 'tous / complètement' } },
  { ch: 'ڤ', name: 'ڤَاء', nameFr: 'vé (darija)', tr: 'v', arabizi: 'v', sound: '« v » de vélo, pour les mots venus du français.', dzOnly: true, example: { ar: 'ڤِيلَا', tr: 'villa', fr: 'villa' } },
];

export interface Haraka { mark: string; name: string; nameFr: string; sound: string; examples: Triple[] }

/** Voyelles brèves et signes de lecture, montrés sur la lettre ب. */
export const HARAKAT: Haraka[] = [
  { mark: 'َ', name: 'فَتْحَة', nameFr: 'fatḥa', sound: 'Petit trait au-dessus : « a ».', examples: [{ ar: 'بَ', tr: 'ba', fr: '' }, { ar: 'كَتَبَ', tr: 'kataba', fr: 'il a écrit' }] },
  { mark: 'ِ', name: 'كَسْرَة', nameFr: 'kasra', sound: 'Petit trait en dessous : « i ».', examples: [{ ar: 'بِ', tr: 'bi', fr: '' }, { ar: 'مِن', tr: 'min', fr: 'de' }] },
  { mark: 'ُ', name: 'ضَمَّة', nameFr: 'ḍamma', sound: 'Petit « و » au-dessus : « ou ».', examples: [{ ar: 'بُ', tr: 'bu', fr: '' }, { ar: 'خُبْز', tr: 'khubz', fr: 'pain' }] },
  { mark: 'ْ', name: 'سُكُون', nameFr: 'sukūn', sound: 'Petit rond : pas de voyelle après la lettre.', examples: [{ ar: 'بْ', tr: 'b', fr: '' }, { ar: 'شَمْس', tr: 'shams', fr: 'soleil' }] },
  { mark: 'ّ', name: 'شَدَّة', nameFr: 'shadda', sound: 'Petit « w » : la lettre est doublée.', examples: [{ ar: 'بّ', tr: 'bb', fr: '' }, { ar: 'حَمَّام', tr: 'ḥammām', fr: 'hammam' }] },
  { mark: 'ً', name: 'تَنْوِين', nameFr: 'tanwīn', sound: 'Voyelle doublée en fin de mot : « an », « in », « oun ».', examples: [{ ar: 'بًا', tr: 'ban', fr: '' }, { ar: 'شُكْرًا', tr: 'shukran', fr: 'merci' }] },
];

/** Voyelles longues : la lettre porte la voyelle courte puis ا / ي / و l'allonge. */
export const LONG_VOWELS: Triple[] = [
  { ar: 'بَا', tr: 'bā', fr: '« a » long' },
  { ar: 'بِي', tr: 'bī', fr: '« i » long' },
  { ar: 'بُو', tr: 'bū', fr: '« ou » long' },
];
