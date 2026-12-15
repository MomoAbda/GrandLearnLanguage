/**
 * Marchands ambulants et commerçants en darija : mini-scènes d'achat (commander, payer),
 * et enseignes des boutiques du quartier (lisibles à la loupe).
 */
import type { SocialScene } from '../types';
import type { Triple } from '../../data/schemas';
import { t } from '../util';

export const VENDORS_DZ: SocialScene[] = [
  {
    id: 'v_garantita', titleFr: 'Acheter une garantita', level: 'A1', vendor: true,
    steps: [
      { say: t('كرنتيكا سخونة! واش تحب؟', 'garantita skhouna ! wach t7ebb ?', 'Garantita toute chaude ! Qu\'est-ce que tu veux ?'), expect: ['order', 'ask_price', 'greet', 'yes'],
        ok: t('وحدة سخونة، بالحار والكمون!', 'wa7da skhouna, bel 7arr w el kammoun !', 'Une bien chaude, avec piment et cumin !'),
        model: t('عطيني وحدة كرنتيكا، يعيشك.', '3tini wa7da garantita, y3ayshek.', 'Donne-moi une garantita, s\'il te plaît.') },
      { say: t('خمسين دينار يا خو.', 'khamsin dinar ya kho.', 'Cinquante dinars, frérot.'), expect: ['pay', 'thanks', 'yes'], sale: 'garantita',
        ok: t('بالصحة!', 'bessa7a !', 'Bon appétit !'),
        model: t('هاك، صحيت.', 'hak, sa7it.', 'Tiens, merci.') },
    ],
  },
  {
    id: 'v_oranges', titleFr: 'Acheter des oranges', level: 'A1', vendor: true,
    steps: [
      { say: t('تشينة حلوة كالعسل! شحال تحب؟', 'tchina 7loua kel 3sel ! ch7al t7ebb ?', 'Des oranges douces comme le miel ! Combien tu en veux ?'), expect: ['order', 'ask_price', 'yes'],
        ok: t('كيلو تشينة، هاهو.', 'kilo tchina, hahou.', 'Un kilo d\'oranges, voilà.'),
        model: t('عطيني كيلو تشينة.', '3tini kilo tchina.', 'Donne-moi un kilo d\'oranges.') },
      { say: t('ميتين دينار الكيلو.', 'mitin dinar el kilo.', 'Deux cents dinars le kilo.'), expect: ['pay', 'thanks', 'yes'], sale: 'oranges',
        ok: t('يعطيك الصحة، بالشفا!', 'ya3tik sa7a, bechfa !', 'Merci, régale-toi !'),
        model: t('هاك، تفضل.', 'hak, tfaddal.', 'Tiens, voilà.') },
    ],
  },
  {
    id: 'v_the', titleFr: 'Un thé sur la promenade', level: 'A1', vendor: true,
    steps: [
      { say: t('أتاي بالنعناع! تشرب كاس؟', 'atay bel na3na3 ! tochrob kas ?', 'Thé à la menthe ! Tu bois un verre ?'), expect: ['yes', 'order'],
        ok: t('هاهو، سخون ومنعنع.', 'hahou, skhoun w mna3na3.', 'Le voilà, bien chaud et bien mentholé.'),
        model: t('إيه، عطيني كاس أتاي.', 'ih, 3tini kas atay.', 'Oui, donne-moi un verre de thé.') },
      { say: t('أربعين دينار.', 'rab3in dinar.', 'Quarante dinars.'), expect: ['pay', 'thanks', 'yes'], sale: 'tea_cup',
        ok: t('بالصحة والراحة!', 'bessa7a w rra7a !', 'À ta santé, et repose-toi bien !'),
        model: t('هاك، صحيت.', 'hak, sa7it.', 'Tiens, merci.') },
    ],
  },
  {
    id: 'v_jus', titleFr: 'Un jus frais', level: 'A1', vendor: true,
    steps: [
      { say: t('جوس طبيعي! ليم ولا تشينة؟', 'jus tbi3i ! lim wella tchina ?', 'Jus naturel ! Citron ou orange ?'), expect: 'any',
        ok: t('اختيار مليح! هاهو بارد.', 'khtiyar mli7 ! hahou bared.', 'Bon choix ! Le voilà bien frais.'),
        model: t('عطيني جوس ليم.', '3tini jus lim.', 'Donne-moi un jus de citron.') },
      { say: t('مية دينار.', 'mya dinar.', 'Cent dinars.'), expect: ['pay', 'thanks', 'yes'], sale: 'juice',
        ok: t('بالصحة!', 'bessa7a !', 'À ta santé !'),
        model: t('هاك، تفضل.', 'hak, tfaddal.', 'Tiens, voilà.') },
    ],
  },
  {
    id: 'v_msemen', titleFr: 'Du msemen fait maison', level: 'A1', vendor: true,
    steps: [
      { say: t('مسمن سخون! بالعسل ولا بالزبدة؟', 'msemen skhoun ! bel 3sel wella bezzebda ?', 'Msemen tout chaud ! Au miel ou au beurre ?'), expect: 'any',
        ok: t('هاهو، صنعة اليد!', 'hahou, san3at lyed !', 'Le voilà, fait main !'),
        model: t('بالعسل، يعيشك.', 'bel 3sel, y3ayshek.', 'Au miel, s\'il te plaît.') },
      { say: t('أربعين دينار، الله يبارك.', 'rab3in dinar, allah ybarek.', 'Quarante dinars, que Dieu te bénisse.'), expect: ['pay', 'thanks', 'yes'], sale: 'msemen',
        ok: t('بالصحة يا وليدي!', 'bessa7a ya wlidi !', 'Bon appétit, mon enfant !'),
        model: t('هاك، صحيت خالتي.', 'hak, sa7it khalti.', 'Tiens, merci ma tante.') },
    ],
  },
  {
    id: 'v_naanaa', titleFr: 'Une botte de menthe', level: 'A1', vendor: true,
    steps: [
      { say: t('نعناع! نعناع فريسكو! تحب ربطة؟', 'na3na3 ! na3na3 frisco ! t7ebb rabta ?', 'De la menthe ! Menthe fraîche ! Tu veux une botte ?'), expect: ['yes', 'order'],
        ok: t('هاهي، ريحتها تشبع!', 'hahi, ri7etha tchebba3 !', 'La voilà, elle sent bon à plein nez !'),
        model: t('إيه، عطيني ربطة.', 'ih, 3tini rabta.', 'Oui, donne-moi une botte.') },
      { say: t('ثلاثين دينار برك.', 'tlatin dinar berk.', 'Trente dinars seulement.'), expect: ['pay', 'thanks', 'yes'], sale: 'mint',
        ok: t('الله يبارك!', 'allah ybarek !', 'Que Dieu te bénisse !'),
        model: t('هاك، صحيت عمي.', 'hak, sa7it 3ammi.', 'Tiens, merci mon oncle.') },
    ],
  },
  {
    id: 'v_flexy', titleFr: 'Recharger son téléphone', level: 'A1', vendor: true,
    steps: [
      { say: t('فليكسي؟ شحال تحب تشارجي؟', 'flexy ? ch7al t7ebb tcharji ?', 'Une recharge ? Tu veux recharger combien ?'), expect: 'any',
        ok: t('واخا، عطيني النيميرو.', 'wakha, a3tini numero.', 'D\'accord, donne-moi le numéro.'),
        model: t('نحب فليكسي بميتين دينار.', 'n7ebb flexy b mitin dinar.', 'Je voudrais une recharge de deux cents dinars.') },
      { say: t('ميتين دينار. وصلك المساج؟', 'mitin dinar. weslek el message ?', 'Deux cents dinars. Tu as reçu le message ?'), expect: ['yes', 'pay', 'thanks'], sale: 'phone_credit',
        ok: t('مليح، صحة!', 'mli7, sa7a !', 'Parfait, profite bien !'),
        model: t('إيه وصلني، هاك الدراهم.', 'ih weslni, hak edrahem.', 'Oui, je l\'ai reçu, voilà l\'argent.') },
    ],
  },
  {
    id: 'v_patisserie', titleFr: 'À la pâtisserie', level: 'A1', vendor: true,
    steps: [
      { say: t('مرحبا! عندنا كرواسون سخون وقلب اللوز.', 'mar7ba ! 3andna croissant skhoun w 9alb elouz.', 'Bienvenue ! On a des croissants chauds et du qalb el louz.'), expect: ['order', 'yes', 'greet'],
        ok: t('كرواسون، اختيار مليح!', 'croissant, khtiyar mli7 !', 'Un croissant, bon choix !'),
        model: t('عطيني كرواسون، يعيشك.', '3tini croissant, y3ayshek.', 'Donne-moi un croissant, s\'il te plaît.') },
      { say: t('أربعين دينار.', 'rab3in dinar.', 'Quarante dinars.'), expect: ['pay', 'thanks', 'yes'], sale: 'croissant',
        ok: t('بالصحة!', 'bessa7a !', 'Bon appétit !'),
        model: t('هاك، صحيت.', 'hak, sa7it.', 'Tiens, merci.') },
    ],
  },
  {
    id: 'v_boutique', titleFr: 'Entrer dans une boutique', level: 'A1', vendor: true,
    steps: [
      { say: t('مرحبا بيك! واش تحوس؟', 'mar7ba bik ! wach t7awwes ?', 'Bienvenue ! Tu cherches quoi ?'), expect: 'any',
        ok: t('شوف على روحك، كاين كلش.', 'chouf 3la rou7ek, kayen kolch.', 'Regarde tranquillement, il y a de tout.'),
        model: t('غير نشوف، صحيت.', 'ghir nchouf, sa7it.', 'Je regarde seulement, merci.') },
      { say: t('إلا حبيت حاجة، عيطلي.', 'ila 7ebbit 7aja, 3ayyetli.', 'Si quelque chose te plaît, appelle-moi.'), expect: ['thanks', 'yes', 'goodbye'],
        ok: t('مرحبا بيك في كل وقت!', 'mar7ba bik f koul wa9t !', 'Tu es le bienvenu quand tu veux !'),
        model: t('واخا، صحيت. بسلامة!', 'wakha, sa7it. bslama !', 'D\'accord, merci. Au revoir !') },
    ],
  },
];

/** Enseignes des boutiques (clé shop_<type>) et des charrettes (cart_<type>). */
export const SHOP_SIGNS_DZ: Record<string, Triple> = {
  shop_fruits: t('خضرة وفاكية', 'khodra w fakya', 'Fruits et légumes'),
  shop_epices: t('العطار — توابل', 'el 3attar — twabel', 'Épicier-herboriste — épices'),
  shop_tapis: t('زرابي تقليدية', 'zrabi t9lidiya', 'Tapis traditionnels'),
  shop_poterie: t('فخار — طواجن', 'fakhkhar — twajen', 'Poterie — tajines'),
  shop_vetements: t('لبسة — حوايج', 'lebsa — 7wayej', 'Vêtements'),
  shop_taxiphone: t('تاكسيفون — فليكسي', 'taxiphone — flexy', 'Téléphone public — recharges'),
  shop_coiffeur: t('حفاف — كوافور', '7affaf — coiffeur', 'Barbier — coiffeur'),
  shop_patisserie: t('حلويات — قلب اللوز', '7alawiyat — 9alb elouz', 'Pâtisserie — qalb el louz'),
  shop_librairie: t('مكتبة — جرانن', 'maktaba — jranen', 'Librairie — journaux'),
  shop_quincaillerie: t('كانكاي — كلش للدار', 'kankay — kolch l dar', 'Quincaillerie — tout pour la maison'),
  cart_garantita: t('كرنتيكا سخونة', 'garantita skhouna', 'Garantita toute chaude'),
  cart_jus: t('جوس طبيعي', 'jus tbi3i', 'Jus naturel'),
  cart_the: t('أتاي بالنعناع', 'atay bel na3na3', 'Thé à la menthe'),
  cart_flexy: t('فليكسي', 'flexy', 'Recharges téléphoniques'),
};
