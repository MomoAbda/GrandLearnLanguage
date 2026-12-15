/**
 * Conversations sociales en arabe standard (fusha), avec harakat.
 * Le passant s'adresse au joueur au masculin générique.
 */
import type { SocialScene } from '../types';
import type { Triple } from '../../data/schemas';
import { t } from '../util';

export const SOCIAL_MSA: SocialScene[] = [
  {
    id: 'connaissance', titleFr: 'Faire connaissance', level: 'A1',
    steps: [
      { say: t('السَّلَامُ عَلَيْكُمْ! كَيْفَ حَالُكَ؟', 'as-salāmu ʿalaykum! kayfa ḥāluka?', 'Bonjour ! Comment vas-tu ?'), expect: ['greet', 'how_are_you', 'thanks'],
        ok: t('الحَمْدُ لِلّٰهِ، بِخَيْرٍ.', 'al-ḥamdu lillāh, bi-khayr.', 'Bien, Dieu merci.'),
        model: t('وَعَلَيْكُمُ السَّلَامُ، أَنَا بِخَيْرٍ، شُكْرًا.', 'wa-ʿalaykumu s-salām, anā bi-khayr, shukran.', 'Bonjour, je vais bien, merci.') },
      { say: t('لَا أَعْرِفُكَ، مَا اسْمُكَ؟', 'lā aʿrifuka, mā smuka?', 'Je ne te connais pas, comment t\'appelles-tu ?'), expect: ['introduce_self'],
        ok: t('تَشَرَّفْنَا يَا {name}! أَنَا {self}.', 'tasharrafnā yā {name}! anā {self}.', 'Enchanté, {name} ! Moi, c\'est {self}.'),
        model: t('اِسْمِي {name}.', 'ismī {name}.', 'Je m\'appelle {name}.') },
      { say: t('مِنْ أَيْنَ أَنْتَ؟', 'min ayna anta?', 'D\'où viens-tu ?'), expect: 'any',
        ok: t('أَهْلًا وَسَهْلًا بِكَ فِي الجَزَائِرِ!', 'ahlan wa-sahlan bika fī l-jazāʾir!', 'Bienvenue en Algérie !'),
        model: t('أَنَا مِنْ فَرَنْسَا.', 'anā min faransā.', 'Je viens de France.') },
    ],
  },
  {
    id: 'meteo', titleFr: 'Parler du temps', level: 'A1', group: true,
    steps: [
      { say: t('الجَوُّ جَمِيلٌ اليَوْمَ، أَلَيْسَ كَذٰلِكَ؟', 'al-jawwu jamīlun l-yawm, a-laysa ka-dhālik?', 'Il fait beau aujourd\'hui, n\'est-ce pas ?'), expect: ['yes', 'no', 'smalltalk'],
        ok: t('نَعَمْ، الحَمْدُ لِلّٰهِ!', 'naʿam, al-ḥamdu lillāh!', 'Oui, Dieu merci !'),
        okNo: t('صَحِيحٌ، الجَوُّ بَارِدٌ قَلِيلًا.', 'ṣaḥīḥ, al-jawwu bāridun qalīlan.', 'C\'est vrai, il fait un peu froid.'),
        model: t('نَعَمْ، الجَوُّ جَمِيلٌ جِدًّا.', 'naʿam, al-jawwu jamīlun jiddan.', 'Oui, il fait très beau.') },
      { say: t('هَلْ تُحِبُّ الحَرَّ أَمِ البَرْدَ؟', 'hal tuḥibbu l-ḥarra ami l-barda?', 'Tu préfères la chaleur ou le froid ?'), expect: 'any',
        ok: t('أَنَا أُحِبُّ الرَّبِيعَ أَكْثَرَ.', 'anā uḥibbu r-rabīʿa akthar.', 'Moi, je préfère le printemps.'),
        model: t('أُحِبُّ الحَرَّ وَالبَحْرَ.', 'uḥibbu l-ḥarra wa-l-baḥr.', 'J\'aime la chaleur et la mer.') },
    ],
  },
  {
    id: 'foot', titleFr: 'Le match d\'hier', level: 'A1', group: true,
    steps: [
      { say: t('هَلْ شَاهَدْتَ المُبَارَاةَ أَمْسِ؟', 'hal shāhadta l-mubārāta ams?', 'As-tu vu le match hier ?'), expect: ['yes', 'no', 'football'],
        ok: t('كَانَتْ مُبَارَاةً رَائِعَةً!', 'kānat mubārātan rāʾiʿa!', 'C\'était un match magnifique !'),
        okNo: t('خَسَارَةٌ! كَانَتْ رَائِعَةً.', 'khasāra! kānat rāʾiʿa.', 'Dommage ! Il était magnifique.'),
        model: t('نَعَمْ، شَاهَدْتُهَا!', 'naʿam, shāhadtuhā!', 'Oui, je l\'ai vu !') },
      { say: t('أَيَّ فَرِيقٍ تُشَجِّعُ؟', 'ayya farīqin tushajjiʿ?', 'Quelle équipe soutiens-tu ?'), expect: 'any',
        ok: t('وَأَنَا أَيْضًا! تَحْيَا الجَزَائِرُ!', 'wa-anā ayḍan! taḥyā l-jazāʾir!', 'Moi aussi ! Vive l\'Algérie !'),
        model: t('أُشَجِّعُ المُنْتَخَبَ الجَزَائِرِيَّ.', 'ushajjiʿu l-muntakhaba l-jazāʾiriyy.', 'Je soutiens l\'équipe nationale algérienne.') },
    ],
  },
  {
    id: 'heure', titleFr: 'Donner l\'heure', level: 'A1',
    steps: [
      { say: t('عَفْوًا، كَمِ السَّاعَةُ الآنَ؟', 'ʿafwan, kami s-sāʿatu l-ān?', 'Pardon, quelle heure est-il ?'), expect: ['ask_time'],
        ok: t('شُكْرًا جَزِيلًا!', 'shukran jazīlan!', 'Merci beaucoup !') },
    ],
  },
  {
    id: 'chemin', titleFr: 'Indiquer le chemin', level: 'A1',
    steps: [
      { say: t('عَفْوًا، أَيْنَ السُّوقُ؟', 'ʿafwan, ayna s-sūq?', 'Pardon, où est le marché ?'), expect: ['ask_direction'],
        ok: t('شُكْرًا لَكَ!', 'shukran laka!', 'Merci à toi !'),
        model: t('السُّوقُ قَرِيبٌ، اِذْهَبْ مُبَاشَرَةً.', 'as-sūqu qarīb, idhhab mubāsharatan.', 'Le marché est tout près, va tout droit.') },
    ],
  },
  {
    id: 'lunettes', titleFr: 'Un compliment', level: 'A1',
    steps: [
      { say: t('نَظَّارَتُكَ جَمِيلَةٌ! مِنْ أَيْنَ اشْتَرَيْتَهَا؟', 'naẓẓāratuka jamīla! min ayna shtaraytahā?', 'Tes lunettes sont belles ! Où les as-tu achetées ?'), expect: 'any',
        ok: t('إِنَّهَا تَلِيقُ بِكَ!', 'innahā talīqu bika!', 'Elles te vont très bien !'),
        model: t('شُكْرًا! اِشْتَرَيْتُهَا مِنْ فَرَنْسَا.', 'shukran! ishtaraytuhā min faransā.', 'Merci ! Je les ai achetées en France.') },
    ],
  },
  {
    id: 'famille', titleFr: 'La famille', level: 'A2',
    steps: [
      { say: t('هَلْ لَدَيْكَ إِخْوَةٌ؟', 'hal ladayka ikhwa?', 'As-tu des frères et sœurs ?'), expect: ['yes', 'no'],
        ok: t('حَفِظَهُمُ اللّٰهُ!', 'ḥafiẓahumu llāh!', 'Que Dieu les protège !'),
        okNo: t('حَفِظَكَ اللّٰهُ لِوَالِدَيْكَ!', 'ḥafiẓaka llāhu li-wālidayk!', 'Que Dieu te garde pour tes parents !'),
        model: t('نَعَمْ، لَدَيَّ أَخٌ وَأُخْتٌ.', 'naʿam, ladayya akhun wa-ukht.', 'Oui, j\'ai un frère et une sœur.') },
      { say: t('وَهَلْ أَنْتَ مُتَزَوِّجٌ؟', 'wa-hal anta mutazawwij?', 'Et tu es marié ?'), expect: ['yes', 'no'],
        ok: t('مَبْرُوكٌ!', 'mabrūk!', 'Félicitations !'),
        okNo: t('إِنْ شَاءَ اللّٰهُ قَرِيبًا!', 'in shāʾa llāhu qarīban!', 'Bientôt, si Dieu le veut !'),
        model: t('لَا، لَيْسَ بَعْدُ.', 'lā, laysa baʿd.', 'Non, pas encore.') },
    ],
  },
  {
    id: 'travail', titleFr: 'Le travail', level: 'A2', group: true,
    steps: [
      { say: t('مَاذَا تَعْمَلُ؟', 'mādhā taʿmal?', 'Que fais-tu dans la vie ?'), expect: 'any',
        ok: t('رَائِعٌ! وَفَّقَكَ اللّٰهُ.', 'rāʾiʿ! waffaqaka llāh.', 'Super ! Que Dieu te donne la réussite.'),
        model: t('أَنَا طَالِبٌ، أَدْرُسُ العَرَبِيَّةَ.', 'anā ṭālib, adrusu l-ʿarabiyya.', 'Je suis étudiant, j\'étudie l\'arabe.') },
      { say: t('هَلْ تُحِبُّ الجَزَائِرَ؟', 'hal tuḥibbu l-jazāʾir?', 'Aimes-tu l\'Algérie ?'), expect: ['yes', 'no'],
        ok: t('وَالجَزَائِرُ تُحِبُّكَ أَيْضًا!', 'wa-l-jazāʾiru tuḥibbuka ayḍan!', 'Et l\'Algérie t\'aime aussi !'),
        okNo: t('سَتُحِبُّهَا مَعَ الوَقْتِ!', 'sa-tuḥibbuhā maʿa l-waqt!', 'Tu l\'aimeras avec le temps !'),
        model: t('نَعَمْ، أُحِبُّهَا كَثِيرًا!', 'naʿam, uḥibbuhā kathīran!', 'Oui, je l\'aime beaucoup !') },
    ],
  },
  {
    id: 'cafe', titleFr: 'Une invitation', level: 'A2', group: true,
    steps: [
      { say: t('هَلْ نَشْرَبُ قَهْوَةً مَعًا؟', 'hal nashrabu qahwatan maʿan?', 'On boit un café ensemble ?'), expect: ['yes', 'no', 'thanks'],
        ok: t('هَيَّا! القَهْوَةُ عَلَيَّ.', 'hayyā! al-qahwatu ʿalayya.', 'Allons-y ! C\'est moi qui offre.'),
        okNo: t('لَا بَأْسَ، فِي مَرَّةٍ أُخْرَى.', 'lā baʾs, fī marratin ukhrā.', 'Pas de souci, une autre fois.'),
        model: t('نَعَمْ، بِكُلِّ سُرُورٍ!', 'naʿam, bi-kulli surūr!', 'Oui, avec grand plaisir !') },
    ],
  },
  {
    id: 'courses', titleFr: 'Les courses du jour', level: 'A1',
    steps: [
      { say: t('مَاذَا اشْتَرَيْتَ اليَوْمَ؟', 'mādhā shtarayta l-yawm?', 'Qu\'as-tu acheté aujourd\'hui ?'), expect: 'any',
        ok: t('بِالهَنَاءِ وَالشِّفَاءِ!', 'bi-l-hanāʾi wa-sh-shifāʾ!', 'Bon appétit !'),
        model: t('اِشْتَرَيْتُ الخُبْزَ وَالطَّمَاطِمَ.', 'ishtaraytu l-khubza wa-ṭ-ṭamāṭim.', 'J\'ai acheté du pain et des tomates.') },
    ],
  },
];

export const SOCIAL_BYE_MSA: Triple[] = [
  t('مَعَ السَّلَامَةِ!', 'maʿa s-salāma!', 'Au revoir !'),
  t('إِلَى اللِّقَاءِ!', 'ilā l-liqāʾ!', 'À bientôt !'),
  t('فِي أَمَانِ اللّٰهِ!', 'fī amāni llāh!', 'Que Dieu te garde !'),
];

export const SOCIAL_SKIP_MSA: Triple[] = [
  t('لَا بَأْسَ، فَهِمْتُكَ!', 'lā baʾs, fahimtuka!', 'Pas grave, je t\'ai compris !'),
  t('شَيْئًا فَشَيْئًا، أَنْتَ تَتَعَلَّمُ!', 'shayʾan fa-shayʾan, anta tataʿallam!', 'Petit à petit, tu apprends !'),
];
