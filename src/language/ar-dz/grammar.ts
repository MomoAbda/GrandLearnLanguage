/**
 * Fiches de grammaire de darija algéroise, pour débutants : l'essentiel pour
 * parler en ville, avec des exemples tirés de la vie du quartier.
 * Translittération arabizi (3 = ع, 7 = ح, 9 = ق, kh = خ, gh = غ, ch = ش).
 */
import type { GrammarSheet, GrammarRow } from '../types';
import { t } from '../util';

const r = (label: string, ar: string, tr: string, fr: string): GrammarRow => ({ label, ar, tr, fr });

export const GRAMMAR_DZ: GrammarSheet[] = [
  {
    id: 'pronoms', title: 'Les pronoms : je, tu, il…', level: 'A1',
    intro: 'Les pronoms personnels se mettent devant le verbe ou servent seuls (« moi », « toi »). En darija, « tu » et « toi » changent selon qu\'on parle à un homme ou à une femme.',
    table: [
      r('je / moi', 'أنا', 'ana', 'je'),
      r('tu (à un homme)', 'نتا', 'nta', 'tu, toi'),
      r('tu (à une femme)', 'نتي', 'nti', 'tu, toi'),
      r('il / lui', 'هو', 'houwa', 'il'),
      r('elle', 'هي', 'hiya', 'elle'),
      r('nous', 'حنا', '7na', 'nous'),
      r('vous', 'نتوما', 'ntouma', 'vous'),
      r('ils / elles', 'هوما', 'houma', 'ils, elles'),
    ],
    tips: ['Au pluriel, il n\'y a plus de masculin / féminin : « ntouma » et « houma » servent pour tout le monde.', 'Pour vouvoyer poliment une personne âgée, on garde « nta / nti » mais on ajoute « 3ammi » ou « khalti ».'],
    examples: [t('أنا جديد هنا.', 'ana jdid hna.', 'Je suis nouveau ici.'), t('هي الجارة تاعي.', 'hiya ljara ta3i.', 'C\'est ma voisine.'), t('حنا من الحومة.', '7na men l7ouma.', 'Nous sommes du quartier.')],
    quiz: [
      { q: t('… جديد في الحومة.', '… jdid f l7ouma.', 'Je suis nouveau dans le quartier.'), choices: [['أنا', 'ana'], ['هوما', 'houma'], ['نتي', 'nti']] },
      { q: t('واش … مليحة؟', 'wach … mli7a ?', 'Tu vas bien ? (à une femme)'), choices: [['نتي', 'nti'], ['نتا', 'nta'], ['حنا', '7na']] },
      { q: t('… جيراننا.', '… jiranna.', 'Ce sont nos voisins.'), choices: [['هوما', 'houma'], ['هو', 'houwa'], ['أنا', 'ana']] },
    ],
  },
  {
    id: 'present', title: 'Le présent : conjuguer un verbe', level: 'A1',
    intro: 'Au présent, on ajoute une petite lettre devant le verbe (n-, t-, y-) et parfois une fin (-i, -ou). Exemple avec « 7abb » (aimer, vouloir).',
    table: [
      r('je', 'نحب', 'n7abb', 'j\'aime / je veux'),
      r('tu (m.)', 'تحب', 't7abb', 'tu aimes'),
      r('tu (f.)', 'تحبي', 't7abbi', 'tu aimes'),
      r('il', 'يحب', 'y7abb', 'il aime'),
      r('elle', 'تحب', 't7abb', 'elle aime'),
      r('nous', 'نحبو', 'n7abbou', 'nous aimons'),
      r('vous', 'تحبو', 't7abbou', 'vous aimez'),
      r('ils / elles', 'يحبو', 'y7abbou', 'ils aiment'),
    ],
    tips: ['Le même schéma marche pour presque tous les verbes : nakoul (je mange), nachrab (je bois), nroh (je vais).', '« Je » et « nous » commencent tous les deux par n- : seul le -ou final les distingue.', 'Pour dire « je suis en train de », on met « rani » devant : rani nakoul = je suis en train de manger.'],
    examples: [t('نحب القهوة.', 'n7abb l9ahwa.', 'J\'aime le café.'), t('تحب الأتاي؟', 't7abb latay ?', 'Tu veux du thé ?'), t('يحبو الكورة.', 'y7abbou lkoura.', 'Ils aiment le foot.')],
    quiz: [
      { q: t('أنا … الخبز.', 'ana … lkhobz.', 'Je veux du pain.'), choices: [['نحب', 'n7abb'], ['يحب', 'y7abb'], ['تحبو', 't7abbou']] },
      { q: t('نتي … الأتاي؟', 'nti … latay ?', 'Toi (f.), tu veux du thé ?'), choices: [['تحبي', 't7abbi'], ['تحب', 't7abb'], ['نحبو', 'n7abbou']] },
      { q: t('حنا … البحر.', '7na … lb7ar.', 'Nous aimons la mer.'), choices: [['نحبو', 'n7abbou'], ['نحب', 'n7abb'], ['يحبو', 'y7abbou']] },
    ],
  },
  {
    id: 'etre', title: '« Être » et « aller bien » : rani, rak…', level: 'A1',
    intro: 'Pour dire comment on va ou où l\'on est, la darija utilise « rani, rak, rah… ». Pour dire ce que l\'on est (nom, métier), pas de verbe : « ana Sami » = je suis Sami.',
    table: [
      r('je suis', 'راني', 'rani', 'je suis'),
      r('tu es (m.)', 'راك', 'rak', 'tu es'),
      r('tu es (f.)', 'راكي', 'raki', 'tu es'),
      r('il est', 'راه', 'rah', 'il est'),
      r('elle est', 'راها', 'raha', 'elle est'),
      r('nous sommes', 'رانا', 'rana', 'nous sommes'),
      r('vous êtes', 'راكم', 'rakoum', 'vous êtes'),
      r('ils sont', 'راهم', 'rahoum', 'ils sont'),
    ],
    tips: ['« Wach rak ? » = comment tu vas ? Réponse : « rani mli7 » (je vais bien) ou « labas ».', 'Pour une identité, pas de « rani » : « ana tbib » = je suis médecin.'],
    examples: [t('راني مليح، الحمد لله.', 'rani mli7, el hamdoulillah.', 'Je vais bien, Dieu merci.'), t('وين راك؟', 'win rak ?', 'Où es-tu ?'), t('راها في الدار.', 'raha f dar.', 'Elle est à la maison.')],
    quiz: [
      { q: t('… مليح، يعطيك الصحة.', '… mli7, ya3tik saha.', 'Je vais bien, merci.'), choices: [['راني', 'rani'], ['راهم', 'rahoum'], ['راكي', 'raki']] },
      { q: t('واش … يا خويا؟', 'wach … ya khouya ?', 'Comment tu vas, mon frère ?'), choices: [['راك', 'rak'], ['راها', 'raha'], ['رانا', 'rana']] },
      { q: t('الولاد … في المدرسة.', 'lwlad … f lmadrasa.', 'Les enfants sont à l\'école.'), choices: [['راهم', 'rahoum'], ['راني', 'rani'], ['راه', 'rah']] },
    ],
  },
  {
    id: 'avoir', title: '« Avoir » : 3andi, 3andek…', level: 'A1',
    intro: '« Avoir » se dit avec « 3and » (chez) + une fin qui indique la personne : 3andi = « chez moi » = j\'ai.',
    table: [
      r('j\'ai', 'عندي', '3andi', 'j\'ai'),
      r('tu as', 'عندك', '3andek', 'tu as'),
      r('il a', 'عندو', '3andou', 'il a'),
      r('elle a', 'عندها', '3andha', 'elle a'),
      r('nous avons', 'عندنا', '3andna', 'nous avons'),
      r('vous avez', 'عندكم', '3andkoum', 'vous avez'),
      r('ils ont', 'عندهم', '3andhoum', 'ils ont'),
      r('je n\'ai pas', 'ما عنديش', 'ma 3andich', 'je n\'ai pas'),
    ],
    tips: ['Chez l\'épicier : « 3andek lkhobz ? » = tu as du pain ?', 'La négation entoure le mot : ma … ch (voir la fiche « Dire non »).'],
    examples: [t('عندك الحليب؟', '3andek l7lib ?', 'Tu as du lait ?'), t('عندي زوج خاوة.', '3andi zouj khawa.', 'J\'ai deux frères.'), t('ما عنديش الصرف.', 'ma 3andich sarf.', 'Je n\'ai pas de monnaie.')],
    quiz: [
      { q: t('… الخبز؟', '… lkhobz ?', 'Tu as du pain ?'), choices: [['عندك', '3andek'], ['عندنا', '3andna'], ['عندها', '3andha']] },
      { q: t('… جوج دراري.', '… jouj drari.', 'J\'ai deux enfants.'), choices: [['عندي', '3andi'], ['عندهم', '3andhoum'], ['عندو', '3andou']] },
    ],
  },
  {
    id: 'negation', title: 'Dire non : ma … ch, machi', level: 'A1',
    intro: 'Pour nier un verbe, on l\'entoure : « ma » devant, « -ch » à la fin. Devant un nom ou un adjectif, on dit « machi ».',
    table: [
      r('je comprends', 'نفهم', 'nefham', 'je comprends'),
      r('je ne comprends pas', 'ما نفهمش', 'ma nefhamch', 'je ne comprends pas'),
      r('il y a', 'كاين', 'kayen', 'il y a'),
      r('il n\'y a pas', 'ماكاش', 'makach', 'il n\'y a pas (makach !)'),
      r('je sais', 'نعرف', 'na3ref', 'je sais'),
      r('je ne sais pas', 'ما نعرفش', 'ma na3refch', 'je ne sais pas'),
      r('pas cher', 'ماشي غالي', 'machi ghali', 'pas cher'),
    ],
    tips: ['« Ma nefhamch, 3awed b chwiya » = je ne comprends pas, répète doucement : la phrase la plus utile du débutant !', '« Machi » = « ce n\'est pas » : machi ana = ce n\'est pas moi.'],
    examples: [t('ما نفهمش، عاود.', 'ma nefhamch, 3awed.', 'Je ne comprends pas, répète.'), t('ماكاش الحليب اليوم.', 'makach l7lib lyoum.', 'Il n\'y a pas de lait aujourd\'hui.'), t('هذا ماشي غالي.', 'hada machi ghali.', 'Ce n\'est pas cher.')],
    quiz: [
      { q: t('سمحلي، … .', 'sma7li, … .', 'Pardon, je ne comprends pas.'), choices: [['ما نفهمش', 'ma nefhamch'], ['نفهم', 'nefham'], ['ماشي نفهم', 'machi nefham']] },
      { q: t('… الخبز، كمل.', '… lkhobz, kmel.', 'Il n\'y a plus de pain, il est fini.'), choices: [['ماكاش', 'makach'], ['كاين', 'kayen'], ['ماشي', 'machi']] },
      { q: t('هذا … غالي!', 'hada … ghali !', 'Ce n\'est pas cher !'), choices: [['ماشي', 'machi'], ['ما … ش', 'ma … ch'], ['لا', 'la']] },
    ],
  },
  {
    id: 'possessifs', title: 'Mon, ton, son : ta3i, ta3ek…', level: 'A1',
    intro: 'Pour dire « mon / ton / son », on met « ta3 » (de, à) + la personne après le nom : « lkas ta3i » = mon verre. Pour les mots très courants, on colle directement la fin au nom : dari = ma maison.',
    table: [
      r('mon, ma, mes', 'تاعي', 'ta3i', 'à moi'),
      r('ton, ta, tes', 'تاعك', 'ta3ek', 'à toi'),
      r('son (à lui)', 'تاعو', 'ta3ou', 'à lui'),
      r('son (à elle)', 'تاعها', 'ta3ha', 'à elle'),
      r('notre', 'تاعنا', 'ta3na', 'à nous'),
      r('votre', 'تاعكم', 'ta3koum', 'à vous'),
      r('leur', 'تاعهم', 'ta3houm', 'à eux'),
      r('ma maison', 'داري', 'dari', 'ma maison (fin collée)'),
    ],
    tips: ['La fin collée : -i (mon), -ek (ton), -ou (son à lui), -ha (son à elle), -na (notre), -koum (votre), -houm (leur).', 'On dit « khouya » (mon frère), « khalti » (ma tante) : la fin collée sert surtout pour la famille et la maison.'],
    examples: [t('هذا التيليفون تاعي.', 'hada tilifoun ta3i.', 'C\'est mon téléphone.'), t('وين الدار تاعك؟', 'win dar ta3ek ?', 'Où est ta maison ?'), t('خويا ساكن هنا.', 'khouya saken hna.', 'Mon frère habite ici.')],
    quiz: [
      { q: t('الكاس هذا …', 'lkas hada …', 'Ce verre est à moi.'), choices: [['تاعي', 'ta3i'], ['تاعهم', 'ta3houm'], ['تاعك', 'ta3ek']] },
      { q: t('وين الطوموبيل …؟', 'win tomobil … ?', 'Où est ta voiture ?'), choices: [['تاعك', 'ta3ek'], ['تاعنا', 'ta3na'], ['تاعو', 'ta3ou']] },
    ],
  },
  {
    id: 'questions', title: 'Poser une question : wach, win, 3lach…', level: 'A1',
    intro: 'Les mots interrogatifs se mettent en début de phrase. « Wach » sert aussi à transformer une phrase en question oui / non.',
    table: [
      r('quoi ? / est-ce que', 'واش', 'wach', 'quoi ?'),
      r('où ?', 'وين', 'win', 'où ?'),
      r('d\'où ?', 'منين', 'mnin', 'd\'où ?'),
      r('quand ?', 'وقتاش', 'wa9tach', 'quand ?'),
      r('qui ?', 'شكون', 'chkoun', 'qui ?'),
      r('pourquoi ?', 'علاش', '3lach', 'pourquoi ?'),
      r('comment ?', 'كيفاش', 'kifach', 'comment ?'),
      r('combien ?', 'شحال', 'ch7al', 'combien ?'),
    ],
    tips: ['Pour un prix : « b ch7al ? » (à combien ?).', 'À l\'oral, la voix monte à la fin d\'une question oui / non, exactement comme en français.'],
    examples: [t('وين كاين المارشي؟', 'win kayen lmarchi ?', 'Où est le marché ?'), t('بشحال الكيلو؟', 'b ch7al lkilo ?', 'Combien le kilo ?'), t('شكون هذا؟', 'chkoun hada ?', 'Qui est-ce ?')],
    quiz: [
      { q: t('… كاينة الفارماسي؟', '… kayna lfarmasi ?', 'Où est la pharmacie ?'), choices: [['وين', 'win'], ['شكون', 'chkoun'], ['وقتاش', 'wa9tach']] },
      { q: t('… الطماطم؟', '… tmatem ?', 'Combien les tomates ?'), choices: [['بشحال', 'b ch7al'], ['علاش', '3lach'], ['منين', 'mnin']] },
      { q: t('… راك جاي؟', '… rak jay ?', 'D\'où viens-tu ?'), choices: [['منين', 'mnin'], ['كيفاش', 'kifach'], ['واش', 'wach']] },
    ],
  },
  {
    id: 'nombres', title: 'Les nombres de 1 à 10', level: 'A1',
    intro: 'Les nombres servent partout : prix, heure, quantités. Après « zouj » (2), on dit souvent « jouj » en Algérie.',
    table: [
      r('1', 'واحد', 'wa7ed', 'un'), r('2', 'زوج', 'zouj', 'deux'), r('3', 'ثلاثة', 'tlata', 'trois'), r('4', 'ربعة', 'reb3a', 'quatre'),
      r('5', 'خمسة', 'khamsa', 'cinq'), r('6', 'ستة', 'setta', 'six'), r('7', 'سبعة', 'seb3a', 'sept'), r('8', 'ثمنية', 'tmenya', 'huit'),
      r('9', 'تسعة', 'tes3a', 'neuf'), r('10', 'عشرة', '3achra', 'dix'),
    ],
    tips: ['Devant un nom, 3 à 10 perdent leur -a final : tlet khobzat (3 pains), khams dourou.', 'Les prix se disent souvent en « douro » (5 centimes historiques) : 100 douro = 5 dinars. Le jeu utilise les dinars.'],
    examples: [t('عطيني زوج خبزات.', '3tini zouj khobzat.', 'Donne-moi deux pains.'), t('الساعة ثلاثة.', 'sa3a tlata.', 'Il est trois heures.')],
    quiz: [
      { q: t('عطيني … خبزات.', '3tini … khobzat.', 'Donne-moi deux pains.'), choices: [['زوج', 'zouj'], ['خمسة', 'khamsa'], ['واحد', 'wa7ed']] },
      { q: t('الساعة …', 'sa3a …', 'Il est dix heures.'), choices: [['عشرة', '3achra'], ['تسعة', 'tes3a'], ['ستة', 'setta']] },
    ],
  },
  {
    id: 'article', title: 'L\'article « el » et les lettres solaires', level: 'A1',
    intro: 'L\'article « le, la, les » s\'écrit ال et se colle au mot. Devant 14 lettres « solaires » (ت ث د ذ ر ز س ش ص ض ط ظ ل ن), le « l » disparaît à l\'oral et la lettre suivante est doublée.',
    table: [
      r('lettre lunaire', 'الباب', 'lbab', 'la porte (on entend le l)'),
      r('lettre lunaire', 'القهوة', 'l9ahwa', 'le café'),
      r('lettre solaire', 'الشمس', 'chchems', 'le soleil (pas de l)'),
      r('lettre solaire', 'الدار', 'ddar', 'la maison'),
      r('lettre solaire', 'السوق', 'ssou9', 'le marché'),
    ],
    tips: ['Astuce : les lettres solaires se prononcent avec la langue contre les dents (t, d, s, z, n, r, l…).', 'Dans le jeu, la shadda (ّ) sur la lettre solaire te rappelle de la doubler.'],
    examples: [t('الدار كبيرة.', 'ddar kbira.', 'La maison est grande.'), t('القهوة سخونة.', 'l9ahwa skhouna.', 'Le café est chaud.')],
    quiz: [
      { q: t('… كبير بزاف.', '… kbir bezzaf.', 'Le marché est très grand.'), choices: [['السوق', 'ssou9'], ['لسوق', 'lsou9'], ['سوق ال', 'sou9 el']] },
      { q: t('حل …', '7ell …', 'Ouvre la porte.'), choices: [['الباب', 'lbab'], ['البابة', 'lbaba'], ['باب ال', 'bab el']] },
    ],
  },
];
