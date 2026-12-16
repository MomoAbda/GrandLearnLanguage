/**
 * Fiches de grammaire d'arabe littéral (fusha), pour débutants, entièrement vocalisées.
 * Mêmes identifiants que la darija : le jeu passe d'une langue à l'autre sans perdre la progression.
 */
import type { GrammarSheet, GrammarRow } from '../types';
import { t } from '../util';

const r = (label: string, ar: string, tr: string, fr: string): GrammarRow => ({ label, ar, tr, fr });

export const GRAMMAR_MSA: GrammarSheet[] = [
  {
    id: 'pronoms', title: 'Les pronoms : je, tu, il…', level: 'A1',
    intro: 'Les pronoms personnels distinguent le masculin et le féminin, même pour « tu » et « vous ». Ils se placent souvent en début de phrase.',
    table: [
      r('je / moi', 'أَنَا', 'anā', 'je'),
      r('tu (à un homme)', 'أَنْتَ', 'anta', 'tu, toi'),
      r('tu (à une femme)', 'أَنْتِ', 'anti', 'tu, toi'),
      r('il / lui', 'هُوَ', 'huwa', 'il'),
      r('elle', 'هِيَ', 'hiya', 'elle'),
      r('nous', 'نَحْنُ', 'naḥnu', 'nous'),
      r('vous (m. ou mixte)', 'أَنْتُمْ', 'antum', 'vous'),
      r('ils', 'هُمْ', 'hum', 'ils'),
    ],
    tips: ['Au féminin pluriel : أَنْتُنَّ (antunna, vous) et هُنَّ (hunna, elles).', 'Seule la dernière voyelle change entre « anta » (m.) et « anti » (f.) : les harakat sont précieuses !'],
    examples: [t('أَنَا جَدِيدٌ هُنَا.', 'anā jadīdun hunā.', 'Je suis nouveau ici.'), t('هِيَ جَارَتِي.', 'hiya jāratī.', 'C\'est ma voisine.'), t('نَحْنُ مِنَ الحَيِّ.', 'naḥnu mina l-ḥayy.', 'Nous sommes du quartier.')],
    quiz: [
      { q: t('… جَدِيدٌ فِي الحَيِّ.', '… jadīdun fī l-ḥayy.', 'Je suis nouveau dans le quartier.'), choices: [['أَنَا', 'anā'], ['هُمْ', 'hum'], ['أَنْتِ', 'anti']] },
      { q: t('كَيْفَ حَالُكِ … ؟', 'kayfa ḥāluki … ?', 'Comment vas-tu, toi ? (à une femme)'), choices: [['أَنْتِ', 'anti'], ['أَنْتَ', 'anta'], ['نَحْنُ', 'naḥnu']] },
      { q: t('… جِيرَانُنَا.', '… jīrānunā.', 'Ce sont nos voisins.'), choices: [['هُمْ', 'hum'], ['هُوَ', 'huwa'], ['أَنَا', 'anā']] },
    ],
  },
  {
    id: 'present', title: 'Le présent : conjuguer un verbe', level: 'A1',
    intro: 'Le présent (inaccompli) se forme avec un préfixe (a-, ta-, ya-, na-) et parfois une terminaison. Exemple avec كَتَبَ (écrire).',
    table: [
      r('je', 'أَكْتُبُ', 'aktubu', 'j\'écris'),
      r('tu (m.)', 'تَكْتُبُ', 'taktubu', 'tu écris'),
      r('tu (f.)', 'تَكْتُبِينَ', 'taktubīna', 'tu écris'),
      r('il', 'يَكْتُبُ', 'yaktubu', 'il écrit'),
      r('elle', 'تَكْتُبُ', 'taktubu', 'elle écrit'),
      r('nous', 'نَكْتُبُ', 'naktubu', 'nous écrivons'),
      r('vous', 'تَكْتُبُونَ', 'taktubūna', 'vous écrivez'),
      r('ils', 'يَكْتُبُونَ', 'yaktubūna', 'ils écrivent'),
    ],
    tips: ['« Tu (m.) » et « elle » ont la même forme : le contexte (ou le pronom) fait la différence.', 'Le même modèle sert pour أُحِبُّ (uḥibbu, j\'aime), أَشْرَبُ (ashrabu, je bois), أَذْهَبُ (adhhabu, je vais).'],
    examples: [t('أُحِبُّ القَهْوَةَ.', 'uḥibbu l-qahwa.', 'J\'aime le café.'), t('هَلْ تَشْرَبُ الشَّايَ؟', 'hal tashrabu sh-shāy?', 'Tu bois du thé ?'), t('يَلْعَبُونَ كُرَةَ القَدَمِ.', 'yalʿabūna kurata l-qadam.', 'Ils jouent au football.')],
    quiz: [
      { q: t('أَنَا … رِسَالَةً.', 'anā … risālatan.', 'J\'écris une lettre.'), choices: [['أَكْتُبُ', 'aktubu'], ['يَكْتُبُ', 'yaktubu'], ['تَكْتُبُونَ', 'taktubūna']] },
      { q: t('أَنْتِ … جَيِّدًا.', 'anti … jayyidan.', 'Toi (f.), tu écris bien.'), choices: [['تَكْتُبِينَ', 'taktubīna'], ['تَكْتُبُ', 'taktubu'], ['نَكْتُبُ', 'naktubu']] },
      { q: t('نَحْنُ … الدَّرْسَ.', 'naḥnu … d-dars.', 'Nous écrivons la leçon.'), choices: [['نَكْتُبُ', 'naktubu'], ['أَكْتُبُ', 'aktubu'], ['يَكْتُبُونَ', 'yaktubūna']] },
    ],
  },
  {
    id: 'etre', title: '« Être » : la phrase sans verbe', level: 'A1',
    intro: 'Au présent, l\'arabe n\'utilise pas de verbe « être » : on met simplement le sujet puis ce qu\'on en dit. « أَنَا طَالِبٌ » = je (suis) étudiant.',
    table: [
      r('je suis étudiant', 'أَنَا طَالِبٌ', 'anā ṭālibun', 'je suis étudiant'),
      r('tu vas bien ?', 'هَلْ أَنْتَ بِخَيْرٍ؟', 'hal anta bi-khayr?', 'tu vas bien ?'),
      r('la maison est grande', 'البَيْتُ كَبِيرٌ', 'al-baytu kabīrun', 'la maison est grande'),
      r('elle est à la maison', 'هِيَ فِي البَيْتِ', 'hiya fī l-bayt', 'elle est à la maison'),
      r('nous sommes contents', 'نَحْنُ سُعَدَاءُ', 'naḥnu suʿadāʾu', 'nous sommes contents'),
      r('il était (passé)', 'كَانَ', 'kāna', 'il était'),
    ],
    tips: ['Au passé et au futur, le verbe كَانَ (kāna) réapparaît : كَانَ الجَوُّ جَمِيلًا = il faisait beau.', 'L\'adjectif s\'accorde : طَالِبٌ (étudiant) / طَالِبَةٌ (étudiante).'],
    examples: [t('أَنَا بِخَيْرٍ، الحَمْدُ لِلَّهِ.', 'anā bi-khayr, al-ḥamdu lillāh.', 'Je vais bien, Dieu merci.'), t('أَيْنَ أَنْتَ؟', 'ayna anta?', 'Où es-tu ?'), t('السُّوقُ قَرِيبٌ.', 'as-sūqu qarībun.', 'Le marché est proche.')],
    quiz: [
      { q: t('أَنَا … ، شُكْرًا.', 'anā … , shukran.', 'Je vais bien, merci.'), choices: [['بِخَيْرٍ', 'bi-khayr'], ['أَكُونُ', 'akūnu'], ['هُوَ', 'huwa']] },
      { q: t('البَيْتُ …', 'al-baytu …', 'La maison est grande.'), choices: [['كَبِيرٌ', 'kabīrun'], ['يَكْبُرُ', 'yakburu'], ['كَبِيرَةٌ هُوَ', 'kabīratun huwa']] },
    ],
  },
  {
    id: 'avoir', title: '« Avoir » : عِنْدِي، عِنْدَكَ…', level: 'A1',
    intro: '« Avoir » se dit avec عِنْدَ (chez) + un suffixe de personne : عِنْدِي = chez moi = j\'ai.',
    table: [
      r('j\'ai', 'عِنْدِي', 'ʿindī', 'j\'ai'),
      r('tu as (m.)', 'عِنْدَكَ', 'ʿindaka', 'tu as'),
      r('tu as (f.)', 'عِنْدَكِ', 'ʿindaki', 'tu as'),
      r('il a', 'عِنْدَهُ', 'ʿindahu', 'il a'),
      r('elle a', 'عِنْدَهَا', 'ʿindahā', 'elle a'),
      r('nous avons', 'عِنْدَنَا', 'ʿindanā', 'nous avons'),
      r('vous avez', 'عِنْدَكُمْ', 'ʿindakum', 'vous avez'),
      r('je n\'ai pas', 'لَيْسَ عِنْدِي', 'laysa ʿindī', 'je n\'ai pas'),
    ],
    tips: ['Les mêmes suffixes (-ī, -ka, -ki, -hu, -hā, -nā, -kum, -hum) servent pour « mon, ton, son » : voir la fiche des possessifs.'],
    examples: [t('هَلْ عِنْدَكَ خُبْزٌ؟', 'hal ʿindaka khubzun?', 'As-tu du pain ?'), t('عِنْدِي أَخَوَانِ.', 'ʿindī akhawāni.', 'J\'ai deux frères.'), t('لَيْسَ عِنْدِي صَرْفٌ.', 'laysa ʿindī ṣarfun.', 'Je n\'ai pas de monnaie.')],
    quiz: [
      { q: t('هَلْ … خُبْزٌ؟', 'hal … khubzun?', 'As-tu du pain ? (à un homme)'), choices: [['عِنْدَكَ', 'ʿindaka'], ['عِنْدَنَا', 'ʿindanā'], ['عِنْدَهَا', 'ʿindahā']] },
      { q: t('… طِفْلَانِ.', '… ṭiflāni.', 'J\'ai deux enfants.'), choices: [['عِنْدِي', 'ʿindī'], ['عِنْدَهُمْ', 'ʿindahum'], ['عِنْدَهُ', 'ʿindahu']] },
    ],
  },
  {
    id: 'negation', title: 'Dire non : لَا، لَيْسَ، لَمْ', level: 'A1',
    intro: 'Plusieurs petits mots de négation, selon ce qu\'on nie : لَا devant un verbe au présent, لَيْسَ pour une phrase sans verbe, لَمْ pour le passé, لَنْ pour le futur.',
    table: [
      r('je comprends', 'أَفْهَمُ', 'afhamu', 'je comprends'),
      r('je ne comprends pas', 'لَا أَفْهَمُ', 'lā afhamu', 'je ne comprends pas'),
      r('je ne sais pas', 'لَا أَعْرِفُ', 'lā aʿrifu', 'je ne sais pas'),
      r('ce n\'est pas cher', 'لَيْسَ غَالِيًا', 'laysa ghāliyan', 'ce n\'est pas cher'),
      r('je ne suis pas allé', 'لَمْ أَذْهَبْ', 'lam adhhab', 'je ne suis pas allé'),
      r('je n\'irai pas', 'لَنْ أَذْهَبَ', 'lan adhhaba', 'je n\'irai pas'),
      r('non', 'لَا', 'lā', 'non'),
    ],
    tips: ['« لَا أَفْهَمُ، أَعِدْ مِنْ فَضْلِكَ » = je ne comprends pas, répète s\'il te plaît : la phrase la plus utile du débutant !', 'Après لَيْسَ, l\'adjectif prend la terminaison -an : غَالٍ → لَيْسَ غَالِيًا.'],
    examples: [t('لَا أَفْهَمُ، أَعِدْ مِنْ فَضْلِكَ.', 'lā afhamu, aʿid min faḍlik.', 'Je ne comprends pas, répète s\'il te plaît.'), t('لَيْسَ عِنْدَنَا حَلِيبٌ اليَوْمَ.', 'laysa ʿindanā ḥalībun al-yawm.', 'Nous n\'avons pas de lait aujourd\'hui.'), t('هَذَا لَيْسَ غَالِيًا.', 'hādhā laysa ghāliyan.', 'Ce n\'est pas cher.')],
    quiz: [
      { q: t('عَفْوًا، … أَفْهَمُ.', 'ʿafwan, … afhamu.', 'Pardon, je ne comprends pas.'), choices: [['لَا', 'lā'], ['لَيْسَ', 'laysa'], ['لَمْ', 'lam']] },
      { q: t('هَذَا … غَالِيًا!', 'hādhā … ghāliyan!', 'Ce n\'est pas cher !'), choices: [['لَيْسَ', 'laysa'], ['لَا', 'lā'], ['لَنْ', 'lan']] },
      { q: t('… أَذْهَبْ إِلَى السُّوقِ أَمْسِ.', '… adhhab ilā s-sūqi ams.', 'Je ne suis pas allé au marché hier.'), choices: [['لَمْ', 'lam'], ['لَنْ', 'lan'], ['لَيْسَ', 'laysa']] },
    ],
  },
  {
    id: 'possessifs', title: 'Mon, ton, son : les suffixes', level: 'A1',
    intro: 'Pour dire « mon, ton, son », on colle un suffixe à la fin du nom : كِتَاب (livre) → كِتَابِي (mon livre). Le nom perd alors son article.',
    table: [
      r('mon livre', 'كِتَابِي', 'kitābī', 'mon livre'),
      r('ton livre (m.)', 'كِتَابُكَ', 'kitābuka', 'ton livre'),
      r('ton livre (f.)', 'كِتَابُكِ', 'kitābuki', 'ton livre'),
      r('son livre (à lui)', 'كِتَابُهُ', 'kitābuhu', 'son livre'),
      r('son livre (à elle)', 'كِتَابُهَا', 'kitābuhā', 'son livre'),
      r('notre livre', 'كِتَابُنَا', 'kitābunā', 'notre livre'),
      r('votre livre', 'كِتَابُكُمْ', 'kitābukum', 'votre livre'),
      r('leur livre', 'كِتَابُهُمْ', 'kitābuhum', 'leur livre'),
    ],
    tips: ['Avec un mot en ة, le ة devient ت : مَدْرَسَة → مَدْرَسَتِي (mon école).', 'On ne dit jamais « الكِتَابِي » : article ou suffixe, pas les deux.'],
    examples: [t('هَذَا هَاتِفِي.', 'hādhā hātifī.', 'C\'est mon téléphone.'), t('أَيْنَ بَيْتُكَ؟', 'ayna baytuka?', 'Où est ta maison ?'), t('أَخِي يَسْكُنُ هُنَا.', 'akhī yaskunu hunā.', 'Mon frère habite ici.')],
    quiz: [
      { q: t('هَذَا … .', 'hādhā … .', 'C\'est mon livre.'), choices: [['كِتَابِي', 'kitābī'], ['كِتَابُهُمْ', 'kitābuhum'], ['الكِتَابِي', 'al-kitābī']] },
      { q: t('أَيْنَ … ؟', 'ayna … ?', 'Où est ta voiture ? (à un homme)'), choices: [['سَيَّارَتُكَ', 'sayyāratuka'], ['سَيَّارَتُنَا', 'sayyāratunā'], ['سَيَّارَةُكَ', 'sayyāratuka (sans t)']] },
    ],
  },
  {
    id: 'questions', title: 'Poser une question : هَلْ، أَيْنَ، لِمَاذَا…', level: 'A1',
    intro: 'Les mots interrogatifs se placent en tête de phrase. هَلْ transforme une phrase en question oui / non.',
    table: [
      r('est-ce que ?', 'هَلْ', 'hal', 'question oui / non'),
      r('quoi ?', 'مَاذَا', 'mādhā', 'quoi ? (avec un verbe)'),
      r('où ?', 'أَيْنَ', 'ayna', 'où ?'),
      r('d\'où ?', 'مِنْ أَيْنَ', 'min ayna', 'd\'où ?'),
      r('quand ?', 'مَتَى', 'matā', 'quand ?'),
      r('qui ?', 'مَنْ', 'man', 'qui ?'),
      r('pourquoi ?', 'لِمَاذَا', 'limādhā', 'pourquoi ?'),
      r('comment ?', 'كَيْفَ', 'kayfa', 'comment ?'),
      r('combien ?', 'كَمْ', 'kam', 'combien ?'),
    ],
    tips: ['Pour un prix : بِكَمْ؟ (bikam, à combien ?).', 'مَا sert devant un nom (مَا اسْمُكَ؟ quel est ton nom ?), مَاذَا devant un verbe (مَاذَا تُرِيدُ؟ que veux-tu ?).'],
    examples: [t('أَيْنَ السُّوقُ؟', 'ayna s-sūq?', 'Où est le marché ?'), t('بِكَمْ الكِيلُو؟', 'bikam al-kīlū?', 'Combien le kilo ?'), t('مَنْ هَذَا؟', 'man hādhā?', 'Qui est-ce ?')],
    quiz: [
      { q: t('… الصَّيْدَلِيَّةُ؟', '… ṣ-ṣaydaliyya?', 'Où est la pharmacie ?'), choices: [['أَيْنَ', 'ayna'], ['مَنْ', 'man'], ['مَتَى', 'matā']] },
      { q: t('… الطَّمَاطِمُ؟', '… ṭ-ṭamāṭim?', 'À combien sont les tomates ?'), choices: [['بِكَمْ', 'bikam'], ['لِمَاذَا', 'limādhā'], ['مِنْ أَيْنَ', 'min ayna']] },
      { q: t('… أَنْتَ؟', '… anta?', 'D\'où viens-tu ?'), choices: [['مِنْ أَيْنَ', 'min ayna'], ['كَيْفَ', 'kayfa'], ['هَلْ', 'hal']] },
    ],
  },
  {
    id: 'nombres', title: 'Les nombres de 1 à 10', level: 'A1',
    intro: 'Les nombres servent partout : prix, heure, quantités. Ils s\'écrivent aussi avec les chiffres arabes orientaux : ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ١٠.',
    table: [
      r('1', 'وَاحِدٌ', 'wāḥid', 'un'), r('2', 'اثْنَانِ', 'ithnān', 'deux'), r('3', 'ثَلَاثَةٌ', 'thalātha', 'trois'), r('4', 'أَرْبَعَةٌ', 'arbaʿa', 'quatre'),
      r('5', 'خَمْسَةٌ', 'khamsa', 'cinq'), r('6', 'سِتَّةٌ', 'sitta', 'six'), r('7', 'سَبْعَةٌ', 'sabʿa', 'sept'), r('8', 'ثَمَانِيَةٌ', 'thamāniya', 'huit'),
      r('9', 'تِسْعَةٌ', 'tisʿa', 'neuf'), r('10', 'عَشَرَةٌ', 'ʿashara', 'dix'),
    ],
    tips: ['Pour « deux » choses, on utilise souvent le duel : خُبْزَتَانِ (deux pains), sans le nombre.', 'De 3 à 10, l\'accord est inversé : ثَلَاثَةُ رِجَالٍ (3 hommes) mais ثَلَاثُ نِسَاءٍ (3 femmes). Pas de panique : on te comprendra !'],
    examples: [t('أُرِيدُ خُبْزَتَيْنِ.', 'urīdu khubzatayn.', 'Je veux deux pains.'), t('السَّاعَةُ الثَّالِثَةُ.', 'as-sāʿatu th-thālitha.', 'Il est trois heures.')],
    quiz: [
      { q: t('عِنْدِي … كُتُبٍ.', 'ʿindī … kutub.', 'J\'ai cinq livres.'), choices: [['خَمْسَةُ', 'khamsatu'], ['وَاحِدٌ', 'wāḥid'], ['عَشَرَةٌ', 'ʿashara']] },
      { q: t('ثَمَنُهُ … دَنَانِيرَ.', 'thamanuhu … danānīr.', 'Il coûte dix dinars.'), choices: [['عَشَرَةُ', 'ʿasharatu'], ['تِسْعَةٌ', 'tisʿa'], ['اثْنَانِ', 'ithnān']] },
    ],
  },
  {
    id: 'article', title: 'L\'article « al » et les lettres solaires', level: 'A1',
    intro: 'L\'article « le, la, les » s\'écrit ال et se colle au mot. Devant 14 lettres « solaires » (ت ث د ذ ر ز س ش ص ض ط ظ ل ن), le ل ne se prononce pas et la lettre suivante porte une shadda.',
    table: [
      r('lettre lunaire', 'البَابُ', 'al-bāb', 'la porte (on entend le l)'),
      r('lettre lunaire', 'القَمَرُ', 'al-qamar', 'la lune'),
      r('lettre solaire', 'الشَّمْسُ', 'ash-shams', 'le soleil (pas de l)'),
      r('lettre solaire', 'الدَّارُ', 'ad-dār', 'la maison'),
      r('lettre solaire', 'السُّوقُ', 'as-sūq', 'le marché'),
    ],
    tips: ['Les deux mots modèles donnent leur nom aux catégories : القَمَر (la lune) et الشَّمْس (le soleil).', 'Repère : sur une lettre solaire, la shadda (ّ) est toujours écrite après ال.'],
    examples: [t('البَيْتُ كَبِيرٌ.', 'al-baytu kabīrun.', 'La maison est grande.'), t('الشَّايُ سَاخِنٌ.', 'ash-shāyu sākhinun.', 'Le thé est chaud.')],
    quiz: [
      { q: t('… كَبِيرٌ جِدًّا.', '… kabīrun jiddan.', 'Le marché est très grand.'), choices: [['السُّوقُ', 'as-sūq'], ['اَلْسُوقُ', 'al-sūq'], ['سُوقُ ال', 'sūqu al']] },
      { q: t('افْتَحِ … .', 'iftaḥi … .', 'Ouvre la porte.'), choices: [['البَابَ', 'al-bāba'], ['البَّابَ', 'ab-bāba'], ['بَابَ ال', 'bāba al']] },
    ],
  },
];
