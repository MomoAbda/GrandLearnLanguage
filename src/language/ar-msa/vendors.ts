/**
 * Marchands ambulants et commerçants en arabe standard (fusha, avec harakat) :
 * mini-scènes d'achat et enseignes des boutiques.
 */
import type { SocialScene } from '../types';
import type { Triple } from '../../data/schemas';
import { t } from '../util';

export const VENDORS_MSA: SocialScene[] = [
  {
    id: 'v_garantita', titleFr: 'Acheter une garantita', level: 'A1', vendor: true,
    steps: [
      { say: t('كَرَنْتِيكَا سَاخِنَةٌ! مَاذَا تُرِيدُ؟', 'karantīkā sākhina! mādhā turīd?', 'Garantita toute chaude ! Que veux-tu ?'), expect: ['order', 'ask_price', 'greet', 'yes'],
        ok: t('وَاحِدَةٌ سَاخِنَةٌ بِالْكَمُّونِ!', 'wāḥida sākhina bil-kammūn!', 'Une bien chaude, au cumin !'),
        model: t('أُرِيدُ وَاحِدَةً مِنْ فَضْلِكَ.', 'urīdu wāḥidatan min faḍlik.', 'J\'en voudrais une, s\'il te plaît.') },
      { say: t('خَمْسُونَ دِينَارًا.', 'khamsūna dīnāran.', 'Cinquante dinars.'), expect: ['pay', 'thanks', 'yes'], sale: 'garantita',
        ok: t('بِالْهَنَاءِ وَالشِّفَاءِ!', 'bil-hanāʾi wa-sh-shifāʾ!', 'Bon appétit !'),
        model: t('تَفَضَّلْ، شُكْرًا.', 'tafaḍḍal, shukran.', 'Voilà, merci.') },
    ],
  },
  {
    id: 'v_oranges', titleFr: 'Acheter des oranges', level: 'A1', vendor: true,
    steps: [
      { say: t('بُرْتُقَالٌ حُلْوٌ كَالْعَسَلِ! كَمْ تُرِيدُ؟', 'burtuqālun ḥulwun kal-ʿasal! kam turīd?', 'Des oranges douces comme le miel ! Combien en veux-tu ?'), expect: ['order', 'ask_price', 'yes'],
        ok: t('كِيلُو بُرْتُقَالٍ، تَفَضَّلْ.', 'kīlū burtuqāl, tafaḍḍal.', 'Un kilo d\'oranges, voilà.'),
        model: t('أُرِيدُ كِيلُو بُرْتُقَالٍ.', 'urīdu kīlū burtuqāl.', 'Je voudrais un kilo d\'oranges.') },
      { say: t('مِئَتَا دِينَارٍ لِلْكِيلُو.', 'miʾatā dīnārin lil-kīlū.', 'Deux cents dinars le kilo.'), expect: ['pay', 'thanks', 'yes'], sale: 'oranges',
        ok: t('شُكْرًا، بِالْهَنَاءِ!', 'shukran, bil-hanāʾ!', 'Merci, régale-toi !'),
        model: t('تَفَضَّلْ.', 'tafaḍḍal.', 'Voilà.') },
    ],
  },
  {
    id: 'v_the', titleFr: 'Un thé sur la promenade', level: 'A1', vendor: true,
    steps: [
      { say: t('شَايٌ بِالنَّعْنَاعِ! هَلْ تَشْرَبُ كَأْسًا؟', 'shāyun bin-naʿnāʿ! hal tashrabu kaʾsan?', 'Thé à la menthe ! Tu bois un verre ?'), expect: ['yes', 'order'],
        ok: t('تَفَضَّلْ، سَاخِنٌ وَمُنَعْنَعٌ.', 'tafaḍḍal, sākhinun wa-munaʿnaʿ.', 'Voilà, bien chaud et bien mentholé.'),
        model: t('نَعَمْ، أُرِيدُ كَأْسَ شَايٍ.', 'naʿam, urīdu kaʾsa shāy.', 'Oui, je voudrais un verre de thé.') },
      { say: t('أَرْبَعُونَ دِينَارًا.', 'arbaʿūna dīnāran.', 'Quarante dinars.'), expect: ['pay', 'thanks', 'yes'], sale: 'tea_cup',
        ok: t('بِالصِّحَّةِ وَالْعَافِيَةِ!', 'biṣ-ṣiḥḥa wal-ʿāfiya!', 'À ta santé !'),
        model: t('تَفَضَّلْ، شُكْرًا.', 'tafaḍḍal, shukran.', 'Voilà, merci.') },
    ],
  },
  {
    id: 'v_jus', titleFr: 'Un jus frais', level: 'A1', vendor: true,
    steps: [
      { say: t('عَصِيرٌ طَبِيعِيٌّ! لَيْمُونٌ أَمْ بُرْتُقَالٌ؟', 'ʿaṣīrun ṭabīʿī! laymūnun am burtuqāl?', 'Jus naturel ! Citron ou orange ?'), expect: 'any',
        ok: t('اخْتِيَارٌ جَيِّدٌ! تَفَضَّلْ، بَارِدٌ.', 'ikhtiyārun jayyid! tafaḍḍal, bārid.', 'Bon choix ! Voilà, bien frais.'),
        model: t('أُرِيدُ عَصِيرَ لَيْمُونٍ.', 'urīdu ʿaṣīra laymūn.', 'Je voudrais un jus de citron.') },
      { say: t('مِئَةُ دِينَارٍ.', 'miʾatu dīnār.', 'Cent dinars.'), expect: ['pay', 'thanks', 'yes'], sale: 'juice',
        ok: t('بِالصِّحَّةِ!', 'biṣ-ṣiḥḥa!', 'À ta santé !'),
        model: t('تَفَضَّلْ.', 'tafaḍḍal.', 'Voilà.') },
    ],
  },
  {
    id: 'v_msemen', titleFr: 'Du msemen fait maison', level: 'A1', vendor: true,
    steps: [
      { say: t('مُسَمَّنٌ سَاخِنٌ! بِالْعَسَلِ أَمْ بِالزُّبْدَةِ؟', 'musammanun sākhin! bil-ʿasali am biz-zubda?', 'Msemen tout chaud ! Au miel ou au beurre ?'), expect: 'any',
        ok: t('تَفَضَّلْ، مَصْنُوعٌ بِالْيَدِ!', 'tafaḍḍal, maṣnūʿun bil-yad!', 'Voilà, fait main !'),
        model: t('بِالْعَسَلِ مِنْ فَضْلِكِ.', 'bil-ʿasali min faḍliki.', 'Au miel, s\'il vous plaît.') },
      { say: t('أَرْبَعُونَ دِينَارًا، بَارَكَ اللهُ فِيكَ.', 'arbaʿūna dīnāran, bāraka llāhu fīk.', 'Quarante dinars, que Dieu te bénisse.'), expect: ['pay', 'thanks', 'yes'], sale: 'msemen',
        ok: t('بِالْهَنَاءِ يَا بُنَيَّ!', 'bil-hanāʾi yā bunayy!', 'Bon appétit, mon enfant !'),
        model: t('تَفَضَّلِي، شُكْرًا.', 'tafaḍḍalī, shukran.', 'Voilà (à une femme), merci.') },
    ],
  },
  {
    id: 'v_naanaa', titleFr: 'Une botte de menthe', level: 'A1', vendor: true,
    steps: [
      { say: t('نَعْنَاعٌ طَازَجٌ! هَلْ تُرِيدُ حُزْمَةً؟', 'naʿnāʿun ṭāzaj! hal turīdu ḥuzmatan?', 'Menthe fraîche ! Tu veux une botte ?'), expect: ['yes', 'order'],
        ok: t('تَفَضَّلْ، رَائِحَتُهُ زَكِيَّةٌ!', 'tafaḍḍal, rāʾiḥatuhu zakiyya!', 'Voilà, elle sent si bon !'),
        model: t('نَعَمْ، أُرِيدُ حُزْمَةً.', 'naʿam, urīdu ḥuzmatan.', 'Oui, je voudrais une botte.') },
      { say: t('ثَلَاثُونَ دِينَارًا فَقَطْ.', 'thalāthūna dīnāran faqaṭ.', 'Trente dinars seulement.'), expect: ['pay', 'thanks', 'yes'], sale: 'mint',
        ok: t('بَارَكَ اللهُ فِيكَ!', 'bāraka llāhu fīk!', 'Que Dieu te bénisse !'),
        model: t('تَفَضَّلْ يَا عَمِّي، شُكْرًا.', 'tafaḍḍal yā ʿammī, shukran.', 'Voilà, mon oncle, merci.') },
    ],
  },
  {
    id: 'v_flexy', titleFr: 'Recharger son téléphone', level: 'A1', vendor: true,
    steps: [
      { say: t('شَحْنُ رَصِيدٍ؟ بِكَمْ تُرِيدُ؟', 'shaḥnu raṣīd? bikam turīd?', 'Une recharge ? De combien ?'), expect: 'any',
        ok: t('حَسَنًا، أَعْطِنِي الرَّقْمَ.', 'ḥasanan, aʿṭinī r-raqm.', 'D\'accord, donne-moi le numéro.'),
        model: t('أُرِيدُ رَصِيدًا بِمِئَتَيْ دِينَارٍ.', 'urīdu raṣīdan bimiʾatay dīnār.', 'Je voudrais une recharge de deux cents dinars.') },
      { say: t('مِئَتَا دِينَارٍ. هَلْ وَصَلَتْكَ الرِّسَالَةُ؟', 'miʾatā dīnār. hal waṣalatka r-risāla?', 'Deux cents dinars. Tu as reçu le message ?'), expect: ['yes', 'pay', 'thanks'], sale: 'phone_credit',
        ok: t('مُمْتَازٌ، بِالتَّوْفِيقِ!', 'mumtāz, bit-tawfīq!', 'Parfait, bonne continuation !'),
        model: t('نَعَمْ وَصَلَتْنِي، تَفَضَّلِ النُّقُودَ.', 'naʿam waṣalatnī, tafaḍḍali n-nuqūd.', 'Oui, je l\'ai reçu, voici l\'argent.') },
    ],
  },
  {
    id: 'v_patisserie', titleFr: 'À la pâtisserie', level: 'A1', vendor: true,
    steps: [
      { say: t('أَهْلًا! عِنْدَنَا كُرْوَاسُونٌ سَاخِنٌ وَقَلْبُ اللَّوْزِ.', 'ahlan! ʿindanā kurwāsūnun sākhinun wa-qalbu l-lawz.', 'Bienvenue ! Nous avons des croissants chauds et du qalb el louz.'), expect: ['order', 'yes', 'greet'],
        ok: t('كُرْوَاسُونٌ، اخْتِيَارٌ جَيِّدٌ!', 'kurwāsūn, ikhtiyārun jayyid!', 'Un croissant, bon choix !'),
        model: t('أُرِيدُ كُرْوَاسُونًا مِنْ فَضْلِكَ.', 'urīdu kurwāsūnan min faḍlik.', 'Je voudrais un croissant, s\'il te plaît.') },
      { say: t('أَرْبَعُونَ دِينَارًا.', 'arbaʿūna dīnāran.', 'Quarante dinars.'), expect: ['pay', 'thanks', 'yes'], sale: 'croissant',
        ok: t('بِالْهَنَاءِ!', 'bil-hanāʾ!', 'Bon appétit !'),
        model: t('تَفَضَّلْ، شُكْرًا.', 'tafaḍḍal, shukran.', 'Voilà, merci.') },
    ],
  },
  {
    id: 'v_boutique', titleFr: 'Entrer dans une boutique', level: 'A1', vendor: true,
    steps: [
      { say: t('أَهْلًا وَسَهْلًا! عَمَّ تَبْحَثُ؟', 'ahlan wa-sahlan! ʿamma tabḥath?', 'Bienvenue ! Que cherches-tu ?'), expect: 'any',
        ok: t('تَفَضَّلْ، انْظُرْ عَلَى رَاحَتِكَ.', 'tafaḍḍal, unẓur ʿalā rāḥatik.', 'Je t\'en prie, regarde tranquillement.'),
        model: t('أَنْظُرُ فَقَطْ، شُكْرًا.', 'anẓuru faqaṭ, shukran.', 'Je regarde seulement, merci.') },
      { say: t('إِذَا أَعْجَبَكَ شَيْءٌ فَنَادِنِي.', 'idhā aʿjabaka shayʾun fa-nādinī.', 'Si quelque chose te plaît, appelle-moi.'), expect: ['thanks', 'yes', 'goodbye'],
        ok: t('أَهْلًا بِكَ فِي أَيِّ وَقْتٍ!', 'ahlan bika fī ayyi waqt!', 'Bienvenue à toute heure !'),
        model: t('حَسَنًا، شُكْرًا. مَعَ السَّلَامَةِ!', 'ḥasanan, shukran. maʿa s-salāma!', 'D\'accord, merci. Au revoir !') },
    ],
  },
];

export const SHOP_SIGNS_MSA: Record<string, Triple> = {
  shop_fruits: t('خُضَرٌ وَفَوَاكِهُ', 'khuḍarun wa-fawākih', 'Fruits et légumes'),
  shop_epices: t('عَطَّارٌ — تَوَابِلُ', 'ʿaṭṭār — tawābil', 'Herboriste — épices'),
  shop_tapis: t('سَجَّادٌ تَقْلِيدِيٌّ', 'sajjādun taqlīdī', 'Tapis traditionnels'),
  shop_poterie: t('فَخَّارٌ وَطَوَاجِنُ', 'fakhkhārun wa-ṭawājin', 'Poterie et tajines'),
  shop_vetements: t('مَلَابِسُ', 'malābis', 'Vêtements'),
  shop_taxiphone: t('هَاتِفٌ عُمُومِيٌّ — شَحْنُ الرَّصِيدِ', 'hātifun ʿumūmī — shaḥnu r-raṣīd', 'Téléphone public — recharges'),
  shop_coiffeur: t('حَلَّاقٌ', 'ḥallāq', 'Coiffeur'),
  shop_patisserie: t('حَلَوِيَّاتٌ', 'ḥalawiyyāt', 'Pâtisserie'),
  shop_librairie: t('مَكْتَبَةٌ وَصُحُفٌ', 'maktabatun wa-ṣuḥuf', 'Librairie et journaux'),
  shop_quincaillerie: t('أَدَوَاتٌ مَنْزِلِيَّةٌ', 'adawātun manziliyya', 'Articles ménagers'),
  cart_garantita: t('كَرَنْتِيكَا سَاخِنَةٌ', 'karantīkā sākhina', 'Garantita toute chaude'),
  cart_jus: t('عَصِيرٌ طَبِيعِيٌّ', 'ʿaṣīrun ṭabīʿī', 'Jus naturel'),
  cart_the: t('شَايٌ بِالنَّعْنَاعِ', 'shāyun bin-naʿnāʿ', 'Thé à la menthe'),
  cart_flexy: t('شَحْنُ الرَّصِيدِ', 'shaḥnu r-raṣīd', 'Recharges téléphoniques'),
};
