/**
 * Conversations sociales en darija algéroise (passants, groupes).
 * Translittération : arabizi (3=ع, 7=ح, 9=ق, kh=خ, gh=غ, ch=ش).
 */
import type { SocialScene } from '../types';
import type { Triple } from '../../data/schemas';
import { t } from '../util';

export const SOCIAL_DZ: SocialScene[] = [
  {
    id: 'connaissance', titleFr: 'Faire connaissance', level: 'A1',
    steps: [
      { say: t('السلام عليكم! كي راك؟', 'salam 3likoum ! ki rak ?', 'Salut ! Comment tu vas ?'), expect: ['greet', 'how_are_you', 'thanks'],
        ok: t('الحمد لله، مليح.', 'el hamdoulillah, mli7.', 'Bien, Dieu merci.'),
        model: t('وعليكم السلام، لاباس الحمد لله.', 'w 3likoum salam, labas el hamdoulillah.', 'Salut, ça va, Dieu merci.') },
      { say: t('ما نعرفكش، واش اسمك؟', 'ma n3arfekch, wach esmek ?', 'Je ne te connais pas, comment tu t\'appelles ?'), expect: ['introduce_self'],
        ok: t('تشرفنا يا {name}! أنا {self}.', 'tcharrafna ya {name} ! ana {self}.', 'Enchanté, {name} ! Moi c\'est {self}.'),
        model: t('أنا اسمي {name}.', 'ana esmi {name}.', 'Je m\'appelle {name}.') },
      { say: t('منين راك جاي؟', 'mnin rak jay ?', 'Tu viens d\'où ?'), expect: 'any',
        ok: t('مرحبا بيك في الدزاير!', 'mar7ba bik f dzayer !', 'Bienvenue en Algérie !'),
        model: t('أنا جاي من فرانسا.', 'ana jay men fransa.', 'Je viens de France.') },
    ],
  },
  {
    id: 'meteo', titleFr: 'Parler du temps', level: 'A1', group: true,
    steps: [
      { say: t('الجو شباب اليوم، صح؟', 'ljaw chbab lyoum, s7 ?', 'Il fait beau aujourd\'hui, hein ?'), expect: ['yes', 'no', 'smalltalk'],
        ok: t('إيه، ربي يخليه هكا!', 'ih, rabbi ykhallih haka !', 'Oui, pourvu que ça dure !'),
        okNo: t('صح، شوية برد.', 's7, chwiya bard.', 'C\'est vrai, il fait un peu froid.'),
        model: t('إيه، الجو شباب بزاف.', 'ih, ljaw chbab bezzaf.', 'Oui, il fait très beau.') },
      { say: t('تحب السخانة ولا البرد؟', 't7ebb skhana wella lbard ?', 'Tu préfères la chaleur ou le froid ?'), expect: 'any',
        ok: t('أنا نحب الربيع خير.', 'ana n7ebb rbi3 khir.', 'Moi, je préfère le printemps.'),
        model: t('نحب السخانة والبحر.', 'n7ebb skhana w lb7ar.', 'J\'aime la chaleur et la mer.') },
    ],
  },
  {
    id: 'foot', titleFr: 'Le match d\'hier', level: 'A1', group: true,
    steps: [
      { say: t('شفت الماتش البارح؟', 'chouft lmatch lbare7 ?', 'T\'as vu le match hier ?'), expect: ['yes', 'no', 'football'],
        ok: t('كان ماتش هايل، يا خو!', 'kan match hayel, ya kho !', 'C\'était un match génial, frérot !'),
        okNo: t('خسارة! كان ماتش هايل.', 'khsara ! kan match hayel.', 'Dommage ! C\'était un super match.'),
        model: t('إيه، شفتو! تهبال!', 'ih, choftou ! tahbal !', 'Oui, je l\'ai vu ! De la folie !') },
      { say: t('شكون تشجع؟', 'chkoun tchaje3 ?', 'Tu supportes quelle équipe ?'), expect: 'any',
        ok: t('حتى أنا! وان تو ثري، فيفا لالجيري!', '7atta ana ! one two three, viva l\'Algérie !', 'Moi aussi ! One two three, viva l\'Algérie !'),
        model: t('نشجع الخضرا!', 'nchaje3 lkhadra !', 'Je supporte les Verts !') },
    ],
  },
  {
    id: 'heure', titleFr: 'Donner l\'heure', level: 'A1',
    steps: [
      { say: t('سمحلي، شحال راهي الساعة؟', 'smahli, ch7al rahi sa3a ?', 'Pardon, quelle heure est-il ?'), expect: ['ask_time'],
        ok: t('صحيت خويا!', 'sa7it khouya !', 'Merci, mon frère !') },
    ],
  },
  {
    id: 'chemin', titleFr: 'Indiquer le chemin', level: 'A1',
    steps: [
      { say: t('سمحلي، وين كاين المارشي؟', 'smahli, win kayen lmarchi ?', 'Pardon, il est où le marché ?'), expect: ['ask_direction'],
        ok: t('يعطيك الصحة!', 'ya3tik sa7a !', 'Merci bien !'),
        model: t('المارشي قريب، روح نيشان.', 'lmarchi 9rib, rou7 nichan.', 'Le marché est tout près, va tout droit.') },
    ],
  },
  {
    id: 'lunettes', titleFr: 'Un compliment', level: 'A1',
    steps: [
      { say: t('عجبوني النظارات تاعك! منين شريتهم؟', '3ajbouni nnaddarat ta3ek ! mnin chrithoum ?', 'J\'adore tes lunettes ! Tu les as achetées où ?'), expect: 'any',
        ok: t('شابين بزاف، يليقو عليك!', 'chabin bezzaf, yli9ou 3lik !', 'Elles sont superbes, elles te vont bien !'),
        model: t('صحيت! شريتهم من فرانسا.', 'sa7it ! chrithoum men fransa.', 'Merci ! Je les ai achetées en France.') },
    ],
  },
  {
    id: 'famille', titleFr: 'La famille', level: 'A2',
    steps: [
      { say: t('عندك خاوتك؟', '3andek khawtek ?', 'Tu as des frères et sœurs ?'), expect: ['yes', 'no'],
        ok: t('ربي يخليهملك!', 'rabbi ykhallihoumlek !', 'Que Dieu te les garde !'),
        okNo: t('ربي يخليك لوالديك!', 'rabbi ykhallik l waldik !', 'Que Dieu te garde pour tes parents !'),
        model: t('إيه، عندي خو وأخت.', 'ih, 3andi kho w okht.', 'Oui, j\'ai un frère et une sœur.') },
      { say: t('وانت، متزوج؟', 'w nta, mzawwej ?', 'Et toi, tu es marié ?'), expect: ['yes', 'no'],
        ok: t('مبروك! ربي يهنيكم.', 'mabrouk ! rabbi yhennikoum.', 'Félicitations ! Que Dieu vous rende heureux.'),
        okNo: t('ربي يجيب النصيب!', 'rabbi yjib nnsib !', 'Que Dieu t\'envoie la bonne personne !'),
        model: t('لا، مازال.', 'la, mazal.', 'Non, pas encore.') },
    ],
  },
  {
    id: 'travail', titleFr: 'Le travail', level: 'A2', group: true,
    steps: [
      { say: t('واش تخدم في الحياة؟', 'wach tekhdem f l7ayat ?', 'Tu fais quoi dans la vie ?'), expect: 'any',
        ok: t('مليح! ربي يعاونك.', 'mli7 ! rabbi y3awnek.', 'Bien ! Que Dieu t\'aide.'),
        model: t('أنا طالب، نقرا العربية.', 'ana taleb, n9ra l3arbiya.', 'Je suis étudiant, j\'apprends l\'arabe.') },
      { say: t('تحب الدزاير؟', 't7ebb dzayer ?', 'Tu aimes l\'Algérie ?'), expect: ['yes', 'no'],
        ok: t('والدزاير تحبك تاني!', 'w dzayer t7ebbek tani !', 'Et l\'Algérie t\'aime aussi !'),
        okNo: t('عطيها وقت، غادي تحبها!', 'a3tiha wa9t, ghadi t7ebbha !', 'Laisse-lui du temps, tu vas l\'aimer !'),
        model: t('إيه، نحبها بزاف!', 'ih, n7ebbha bezzaf !', 'Oui, je l\'aime beaucoup !') },
    ],
  },
  {
    id: 'cafe', titleFr: 'Une invitation', level: 'A2', group: true,
    steps: [
      { say: t('نشربو قهوة مع بعض؟', 'nchorbou 9ahwa m3a ba3d ?', 'On prend un café ensemble ?'), expect: ['yes', 'no', 'thanks'],
        ok: t('يالاه! القهوة عليا.', 'yallah ! l9ahwa 3liya.', 'Allez ! C\'est moi qui offre le café.'),
        okNo: t('ماشي مشكل، مرة أخرى إن شاء الله.', 'machi mochkil, marra okhra inchallah.', 'Pas de souci, une autre fois si Dieu le veut.'),
        model: t('واخا، بكل فرح!', 'wakha, b koul fer7 !', 'D\'accord, avec plaisir !') },
    ],
  },
  {
    id: 'courses', titleFr: 'Les courses du jour', level: 'A1',
    steps: [
      { say: t('واش شريت اليوم؟', 'wach chrit lyoum ?', 'Qu\'est-ce que tu as acheté aujourd\'hui ?'), expect: 'any',
        ok: t('صحة! بالهنا.', 'sa7a ! bel hna.', 'Super ! Bon appétit.'),
        model: t('شريت الخبز والطماطم.', 'chrit lkhobz w tmatem.', 'J\'ai acheté du pain et des tomates.') },
    ],
  },
];

export const SOCIAL_BYE_DZ: Triple[] = [
  t('يالاه، بسلامة!', 'yallah, bslama !', 'Allez, salut !'),
  t('نتلاقاو، إن شاء الله!', 'ntla9aw, inchallah !', 'À la prochaine, si Dieu le veut !'),
  t('ربي يعاونك، بسلامة!', 'rabbi y3awnek, bslama !', 'Que Dieu t\'aide, au revoir !'),
];

export const SOCIAL_SKIP_DZ: Triple[] = [
  t('ماشي مشكل، نفهمك!', 'machi mochkil, nfehmek !', 'Pas grave, je te comprends !'),
  t('شوية بشوية، راك تتعلم!', 'chwiya b chwiya, rak tet3allem !', 'Petit à petit, tu apprends !'),
];
