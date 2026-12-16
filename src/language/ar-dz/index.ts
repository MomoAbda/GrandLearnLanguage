/**
 * Pack de langue : darija algérienne (algérois).
 * Reflète l'usage réel : arabe dialectal + mots français et berbères intégrés.
 */
import { GRAMMAR_DZ } from './grammar';
import type { LanguagePack } from '../types';
import type { Triple } from '../../data/schemas';
import { t } from '../util';
import { SOCIAL_DZ, SOCIAL_BYE_DZ, SOCIAL_SKIP_DZ } from './social';
import { VENDORS_DZ, SHOP_SIGNS_DZ } from './vendors';
import { VOCAB_DZ } from './vocab';
import { NPC_LINES_DZ, QUEST_LINES_DZ, PHONE_DZ, AMBIENT_DZ, CHATTER_DZ, SIGNS_DZ, CULTURE_DZ, ROLE_LABEL_DZ } from './content';

const UNITS: [string, string][] = [
  ['صفر', 'sifr'], ['واحد', 'wa7ed'], ['زوج', 'zouj'], ['تلاتة', 'tlata'], ['ربعة', 'reb3a'], ['خمسة', 'khamsa'],
  ['ستة', 'setta'], ['سبعة', 'seb3a'], ['تمنية', 'tmenya'], ['تسعة', 'tes3a'], ['عشرة', '3achra'],
  ['حداش', '7dach'], ['طناش', 'tnach'], ['تلطاش', 'tleTach'], ['ربعطاش', 'reb3aTach'], ['خمسطاش', 'khmesTach'],
  ['سطاش', 'seTTach'], ['سبعطاش', 'seb3aTach'], ['تمنطاش', 'tmenTach'], ['تسعطاش', 'tes3aTach'],
];
const TENS: [string, string][] = [['', ''], ['', ''], ['عشرين', '3echrin'], ['تلاتين', 'tlatin'], ['ربعين', 'reb3in'], ['خمسين', 'khamsin'], ['ستين', 'settin'], ['سبعين', 'seb3in'], ['تمانين', 'tmanin'], ['تسعين', 'tes3in']];
const HUNDREDS: [string, string][] = [['', ''], ['مية', 'mya'], ['ميتين', 'mitin'], ['تلت مية', 'tlet mya'], ['ربع مية', 'reb3 mya'], ['خمس مية', 'khems mya'], ['ست مية', 'set mya'], ['سبع مية', 'seb3 mya'], ['تمن مية', 'tmen mya'], ['تسع مية', 'tes3 mya']];

function below100(n: number): [string, string] {
  if (n < 20) return UNITS[n];
  const u = n % 10, d = Math.floor(n / 10);
  if (u === 0) return TENS[d];
  return [`${UNITS[u][0]} و${TENS[d][0]}`, `${UNITS[u][1]} w ${TENS[d][1]}`];
}
function below1000(n: number): [string, string] {
  if (n < 100) return below100(n);
  const h = Math.floor(n / 100), r = n % 100;
  if (r === 0) return HUNDREDS[h];
  const [ra, rt] = below100(r);
  return [`${HUNDREDS[h][0]} و${ra}`, `${HUNDREDS[h][1]} w ${rt}`];
}
function numberDz(n: number): Triple {
  n = Math.max(0, Math.round(n));
  let ar: string, tr: string;
  if (n < 1000) [ar, tr] = below1000(n);
  else {
    const th = Math.floor(n / 1000), r = n % 1000;
    const head: [string, string] = th === 1 ? ['ألف', 'alf'] : th === 2 ? ['ألفين', 'alfin'] : th <= 10 ? [`${below100(th)[0]} آلاف`, `${below100(th)[1]} alaf`] : [`${below1000(th)[0]} ألف`, `${below1000(th)[1]} alf`];
    if (r === 0) [ar, tr] = head;
    else { const [ra, rt] = below1000(r); ar = `${head[0]} و${ra}`; tr = `${head[1]} w ${rt}`; }
  }
  return { ar, tr: tr.toLowerCase(), fr: String(n) };
}

const NUMBER_WORDS: Record<string, number> = {
  'واحد': 1, 'وحدة': 1, 'زوج': 2, 'جوج': 2, 'تلاتة': 3, 'ثلاثة': 3, 'ربعة': 4, 'اربعة': 4, 'خمسة': 5, 'ستة': 6, 'سبعة': 7, 'تمنية': 8, 'تسعة': 9, 'عشرة': 10,
  'wahed': 1, 'wa7ed': 1, 'wahda': 1, 'zouj': 2, 'zuj': 2, 'jouj': 2, 'tlata': 3, 'reb3a': 4, 'rab3a': 4, 'arba3a': 4, 'khamsa': 5, 'setta': 6, 'sab3a': 7, 'seb3a': 7, 'tmenya': 8, 'tes3a': 9, '3achra': 10,
  'un': 1, 'une': 1, 'deux': 2, 'trois': 3, 'quatre': 4, 'cinq': 5, 'six': 6, 'kilo': 1,
};

export const arDz: LanguagePack = {
  id: 'ar-dz',
  label: 'Darija algérienne',
  labelNative: 'الدارجة الجزائرية',
  sttLocales: ['ar-DZ', 'ar-MA', 'ar-TN', 'ar'],
  whisperLang: 'ar',
  ttsLocale: 'ar-DZ',
  hasHarakat: false,
  translitName: 'arabizi (3 = ع, 7 = ح, 9 = ق)',
  vocab: VOCAB_DZ,
  number: numberDz,
  time: (h, m) => {
    const hh = numberDz(h % 12 === 0 ? 12 : h % 12);
    const mm = m < 8 ? null : m < 23 ? t('ربع', 'reb3', '') : m < 38 ? t('نص', 'noss', '') : m < 53 ? t('لا ربع', 'lla reb3', '') : null;
    const fr = `${h}h${String(m).padStart(2, '0')}`;
    if (!mm) return { ar: hh.ar, tr: hh.tr, fr };
    return { ar: `${hh.ar} و${mm.ar}`, tr: `${hh.tr} w ${mm.tr}`, fr };
  },
  price: (n) => { const x = numberDz(n); return { ar: `${x.ar} دينار`, tr: `${x.tr} dinar`, fr: `${n} DA` }; },
  items: {
    baguette: { ...t('خبزة', 'khobza', 'baguette'), plural: t('خبزات', 'khobzat', 'baguettes') },
    khobz_eddar: t('خبز الدار', 'khobz eddar', 'pain maison'),
    msemen: t('مسمن', 'msemmen', 'msemen (crêpe feuilletée)'),
    croissant: t('كرواسون', 'croissant', 'croissant'),
    milk: t('شكارة حليب', 'chkara 7lib', 'sachet de lait'),
    sugar: t('سكر', 'sokkar', 'sucre'),
    coffee_pack: t('باكية قهوة', 'pakiya qahwa', 'paquet de café'),
    eggs: t('عظم', '3dham', 'œufs (6)'),
    oil: t('زيت', 'zit', 'huile'),
    water: t('قرعة ماء', 'gar3a ta3 lma', 'bouteille d\'eau'),
    sim_card: t('لابيس', 'la puce', 'carte SIM'),
    phone_credit: t('فليكسي', 'flexy', 'recharge (flexy)'),
    tomatoes: t('طماطيش', 'tomatich', 'tomates (kg)'),
    potatoes: t('بطاطا', 'batata', 'pommes de terre (kg)'),
    onions: t('بصل', 'bsal', 'oignons (kg)'),
    oranges: t('تشينة', 'tchina', 'oranges (kg)'),
    dates: t('تمر', 'tmer', 'dattes (kg)'),
    mint: t('نعناع', 'na3na3', 'menthe (botte)'),
    sardines: t('سردين', 'sardine', 'sardines (kg)'),
    coffee_cup: t('قهوة', 'qahwa', 'café'),
    tea_cup: t('أتاي', 'atay', 'thé'),
    juice: t('جوس', 'jus', 'jus'),
    chorba: t('شوربة', 'chorba', 'chorba'),
    loubia: t('لوبيا', 'loubia', 'loubia (haricots)'),
    garantita: t('قرنطيطة', 'karantita', 'garantita'),
    couscous: t('كسكسي', 'kesksi', 'couscous'),
    paracetamol: t('دوا تاع الراس', 'dwa ta3 ras', 'paracétamol'),
    syrup: t('سيرو', 'sirou', 'sirop'),
    stamp: t('تمبر', 'timbre', 'timbre'),
    envelope: t('لونفلوب', 'l\'enveloppe', 'enveloppe'),
    bus_ticket: t('تيكي', 'tiki', 'ticket de bus'),
    taxi_ride: t('كورسة', 'course', 'course en taxi'),
    registration: t('تسجيل', 'tasjil', 'inscription'),
    notebook: t('كراس', 'kerras', 'cahier'),
    tire_repair: t('تصليح البنو', 'tsli7 lpnou', 'réparation du pneu'),
    account: t('كونط', 'compte', 'compte'),
    coffee_gift: t('قهوة', 'qahwa', 'café offert'),
  },
  locations: {
    home: t('الدار', 'eddar', 'la maison'), bakery: t('البولونجري', 'la boulangerie', 'la boulangerie'), grocery: t('الحانوت', 'l7anout', 'l\'épicerie'),
    cafe: t('القهوة', 'lqahwa', 'le café'), market: t('المارشي', 'lmarché', 'le marché'), station: t('لاستاسيون', 'la station', 'la station'),
    school: t('المدرسة', 'lmadrasa', 'l\'école'), pharmacy: t('الفارماسي', 'la pharmacie', 'la pharmacie'), post: t('البوسطة', 'lbosta', 'la poste'),
    garage: t('الڨاراج', 'lgarage', 'le garage'), gargote: t('الرستورون', 'restaurant ta3 Lakhdar', 'la gargote'), park: t('الجنينة', 'ljnina', 'le jardin'),
  },
  intents: {
    greet: ['السلام', 'سلام', 'صباح الخير', 'صباح النور', 'مسا الخير', 'اهلا', 'salam', 'slm', 'sbah', 'msa lkhir', 'bonjour', 'bonsoir', 'ahlan', 'salut', 'cc', 'coucou'],
    how_are_you: ['واش راك', 'واش راكي', 'لاباس', 'كي راك', 'كيراك', 'واش حوالك', 'wesh rak', 'wech rak', 'wesh raki', 'labas', 'kirak', 'ki rak', 'ca va', 'cava', 'wesh 7walek', 'lahwal', 'الحمد لله', 'لاباس عليا', 'مليح', 'hamdoulah', 'hamdoullah', 'el hamdoulillah', 'mli7', 'bien'],
    introduce_self: ['اسمي', 'سميتي', 'انا اسمي', 'ismi', 'esmi', 'smiti', 'je m appelle', 'moi c est', 'ana jdid', 'انا جديد', 'انا جديدة', 'ana jdida', 'jit jdid', 'جيت جديد'],
    ask_price: ['بشحال', 'شحال', 'قداش', 'السومة', 'b chhal', 'chhal', 'bchhal', 'kadash', '9adash', 'gadash', 'combien', 'prix', 'souma'],
    order: ['عطيني', 'اعطيني', 'نحب', 'حاب', 'نشري', 'جيبلي', 'ديرلي', '3tini', 'a3tini', 'atini', 'nheb', 'n7eb', 'hab', '7ab', 'nechri', 'jibli', 'dirli', 'je veux', 'donne moi', 'donnez moi', 'je voudrais', 'b9it'],
    thanks: ['صحيت', 'صحة', 'يعطيك الصحة', 'شكرا', 'بارك الله فيك', 'يعيشك', 'sahit', 'saha', 'ya3tik saha', 'yaatik saha', 'chokran', 'choukran', 'merci', 'barak allah', 'y3ichek', 'y3ayshek'],
    goodbye: ['بسلامة', 'بالسلامة', 'تهلا', 'الله يسلمك', 'bslama', 'beslama', 'bsslama', 'thalla', 'au revoir', 'ciao', 'a plus', 'bye'],
    yes: ['ايه', 'واه', 'نعم', 'اي', 'بالطبع', 'wah', 'iyeh', 'ih', 'ey', 'oui', 'ouais', 'na3am', 'wakha', 'واخا', 'd accord', 'ok'],
    no: ['لا', 'لالا', 'ماشي', 'والو', 'la', 'non', 'machi', 'walou', 'lala'],
    ask_direction: ['وين', 'فين', 'شفت', 'ما شفتش', 'الطريق', 'win', 'wein', 'fin', 'chouft', 'shuft', 'ma choftch', 'trig', 'ou est', 'vu'],
    ask_time: ['الساعة', 'ساعة', 'شحال الساعة', 'وقتاش', 'sa3a', 'ch7al sa3a', 'w9tach', 'quelle heure', 'l heure'],
    repeat: ['عاود', 'عاودلي', 'ما فهمتش', 'بالشوية', 'شوية شوية', '3awed', '3awedli', 'ma fhamtch', 'bechwiya', 'chwiya chwiya', 'repete', 'pardon', 'lentement'],
    haggle: ['نقص', 'غالي', 'ديرلي برية', 'ديرلي سومة', 'خليها', 'n9es', 'naqqes', 'ghali', 'ghalia', 'dirli prix', 'khalliha', 'reduction', 'moins cher', 'trop cher'],
    pay: ['خلص', 'نخلص', 'دراهم', 'هاك', 'تفضل', 'كاش', 'khlass', 'nkhalles', 'drahem', 'hak', 'tfadel', 'tfaddal', 'cash', 'voila', 'payer'],
    smalltalk: ['الجو', 'سخون', 'البرد', 'الحال', 'jaw', 'skhoun', 'lbard', 'temps', 'chaud', 'froid', 'chta', 'شتا'],
    football: ['الماتش', 'كورة', 'الخضرا', 'match', 'foot', 'koura', 'lmatch', 'equipe', 'khadra', 'but', 'goal', 'club'],
    symptoms: ['راسي', 'يوجعني', 'وجع', 'مريض', 'سخانة', 'كرشي', 'rasi', 'rassi', 'youja3ni', 'wja3', 'mrid', 'marid', 'mal a la tete', 'j ai mal', 'fievre', 'skhana', 'krchi', 'malade'],
    car_problem: ['البنو', 'بنو', 'طوموبيل', 'الموطور', 'كريفي', 'pneu', 'pnou', 'creve', 'tomobil', 'moteur', 'panne', 'roue', 'mtorne', 'mqoub', 'مقوب'],
    destination: ['نروح', 'وصلني', 'ديني', 'nrouh', 'wesselni', 'dini', 'je vais', 'emmene', 'aller a', 'البحر', 'lbahr', 'la mer', 'الجنينة', 'jnina'],
    stop_here: ['نزل', 'نزلني', 'حبس', 'هنا', 'nzel', 'nzelni', 'hbes', 'hna', 'arrete', 'ici'],
    register: ['نسجل', 'تسجيل', 'نتسجل', 'الكور', 'nsajjel', 'tasjil', 'nitsajjel', 'inscription', 'inscrire', 'cours', 'دروس'],
    send_letter: ['نبعث', 'برية', 'كولي', 'nb3at', 'bra', 'lettre', 'colis', 'envoyer'],
    open_account: ['كونط', 'حساب', 'نفتح', 'compte', 'hsab', '7sab', 'nfte7', 'ouvrir', 'banque', 'ccp'],
    buy_sim: ['لابيس', 'بيس', 'نيميرو', 'فليكسي', 'puce', 'numero', 'flexy', 'sim', 'carte sim', 'puci'],
    ask_new: ['واش جديد', 'wesh jdid', 'quoi de neuf'],
  },
  topics: {
    bread: ['خبز', 'خبزة', 'baguette', 'khobz', 'khobza', 'pain', 'msemen', 'croissant'],
    groceries: ['حليب', 'سكر', 'زيت', 'عظم', 'حانوت', '7lib', 'sokkar', 'zit', '3dham', 'lait', 'sucre', 'huile', 'oeufs'],
    coffee: ['قهوة', 'اتاي', 'qahwa', 'kahwa', 'cafe', 'atay', 'the'],
    food: ['شوربة', 'لوبيا', 'ماكلة', 'كسكسي', 'chorba', 'loubia', 'makla', 'manger', 'couscous', 'karantita', 'جيعان', 'ji3an'],
    vegetables: ['طماطيش', 'بطاطا', 'بصل', 'خضرة', 'tomatich', 'batata', 'bsal', 'khodra', 'legumes', 'tomates'],
    transport: ['طاكسي', 'طوبيس', 'كورسة', 'taxi', 'bus', 'tobis', 'course', 'station'],
    school: ['مدرسة', 'قراية', 'madrasa', 'ecole', '9raya', 'cours', 'prof'],
    health: ['دوا', 'طبيب', 'فارماسي', 'dwa', 'tbib', 'medicament', 'pharmacie', 'docteur'],
    post: ['بوسطة', 'تمبر', 'bosta', 'poste', 'timbre', 'lettre'],
    bank: ['بنكة', 'كونط', 'banque', 'compte', 'ccp'],
    car: ['طوموبيل', 'موطور', 'tomobil', 'voiture', 'moteur', 'mecanicien', 'garage', 'frein'],
    tires: ['بنو', 'pneu', 'pnou', 'roue', 'creve'],
    phone: ['لابيس', 'فليكسي', 'puce', 'flexy', 'telephone', 'tilifoun'],
    housing: ['كرا', 'appartement', 'kra', 'loyer'],
    football: ['ماتش', 'كورة', 'match', 'foot', 'koura'],
    weather: ['الجو', 'شتا', 'jaw', 'chta', 'soleil', 'pluie'],
  },
  itemPatterns: {
    baguette: ['خبزة', 'خبزات', 'خبز', 'باقات', 'khobza', 'khobzat', 'khobz', 'baguette', 'pain'],
    khobz_eddar: ['خبز الدار', 'khobz eddar', 'khobz dar', 'pain maison', 'matlou3', 'مطلوع'],
    msemen: ['مسمن', 'msemen', 'msemmen'],
    croissant: ['كرواسون', 'croissant'],
    milk: ['حليب', 'شكارة', '7lib', 'hlib', 'lait', 'chkara'],
    sugar: ['سكر', 'sokkar', 'sucre'],
    coffee_pack: ['باكية قهوة', 'باكية', 'pakiya', 'paquet de cafe', 'paquet'],
    eggs: ['عظم', 'بيض', '3dham', 'oeufs', 'oeuf', 'bid'],
    oil: ['زيت', 'zit', 'huile'],
    water: ['ماء', 'لما', 'قرعة', 'lma', 'gar3a', 'eau'],
    sim_card: ['لابيس', 'بيس', 'puce', 'carte sim', 'sim'],
    phone_credit: ['فليكسي', 'flexy', 'credit', 'recharge'],
    tomatoes: ['طماطيش', 'طماطم', 'tomatich', 'tmatem', 'tomate', 'tomates'],
    potatoes: ['بطاطا', 'batata', 'pommes de terre', 'patate'],
    onions: ['بصل', 'bsal', 'oignon'],
    oranges: ['تشينة', 'برتقال', 'tchina', 'orange'],
    dates: ['تمر', 'دقلة', 'tmer', 'dattes', 'deglet'],
    mint: ['نعناع', 'na3na3', 'menthe'],
    sardines: ['سردين', 'حوت', 'sardine', '7out', 'hout', 'poisson'],
    coffee_cup: ['قهوة', 'كافي', 'qahwa', 'kahwa', 'cafe', 'noss noss', 'نص نص'],
    tea_cup: ['اتاي', 'تاي', 'atay', 'tay', 'the'],
    juice: ['جوس', 'عصير', 'jus', '3assir'],
    chorba: ['شوربة', 'chorba', 'chorba frik'],
    loubia: ['لوبيا', 'loubia'],
    garantita: ['قرنطيطة', 'كرنتيكا', 'karantita', 'garantita', 'calentica'],
    couscous: ['كسكسي', 'كسكس', 'kesksi', 'couscous', 'ta3am', 'طعام'],
    paracetamol: ['دوا', 'دوليبران', 'dwa', 'doliprane', 'paracetamol', 'medicament'],
    syrup: ['سيرو', 'sirou', 'sirop'],
    stamp: ['تمبر', 'timbre'],
    envelope: ['لونفلوب', 'enveloppe'],
    bus_ticket: ['تيكي', 'tiki', 'ticket'],
    taxi_ride: ['كورسة', 'course'],
    registration: ['تسجيل', 'tasjil', 'inscription'],
    notebook: ['كراس', 'kerras', 'cahier'],
    tire_repair: ['بنو', 'pnou', 'pneu', 'reparation'],
    account: ['كونط', 'compte', 'hsab'],
  },
  numberWords: NUMBER_WORDS,
  generic: {
    price: [t('{item} بـ{price}.', '{item} b {price}.', '{item} : {price}.'), t('{item}؟ {price} برك.', '{item} ? {price} berk.', '{item} ? Seulement {price}.')],
    priceUnknown: [t('واش حبيت بالضبط؟ عندي: {item}.', 'wesh 7abit bedhabt ? 3andi : {item}.', 'Tu veux quoi exactement ? J\'ai : {item}.')],
    orderOk: [t('هاك، {qty} {item}.', 'hak, {qty} {item}.', 'Tiens, {qty} × {item}.'), t('صحة! {qty} {item}، تفضل.', 'sa7a ! {qty} {item}, tfaddal.', 'Avec plaisir ! {qty} × {item}, voilà.')],
    total: [t('يكون {price} في كلش.', 'ykoun {price} f koulech.', 'Ça fait {price} en tout.')],
    notEnoughMoney: [t('ما عندكش الدراهم بزاف… معليش، جيب غدوة.', 'ma 3andekch drahem bezzaf… ma3lich, jib ghodwa.', 'Tu n\'as pas assez d\'argent… Pas grave, reviens demain.')],
    paid: [t('صحة! بالصحة.', 'sa7a ! bessa7a.', 'Merci ! Bon appétit / profites-en.'), t('يعطيك الصحة. ربي يخليك.', 'ya3tik sa7a. rabbi ykhallik.', 'Merci. Que Dieu te garde.')],
    thanksReply: [t('بلا مزية!', 'bla mziya !', 'De rien !'), t('الله يسلمك.', 'allah ysalmek.', 'Que Dieu te protège (de rien).')],
    notUnderstood: [t('سمحلي، ما فهمتش. عاود؟', 'smahli, ma fhemtch. 3awed ?', 'Pardon, je n\'ai pas compris. Tu répètes ?'), t('هاه؟ واش قلت؟', 'hah ? wesh goult ?', 'Hein ? Qu\'est-ce que tu as dit ?')],
    simplify: [t('شوية شوية… قولي غير: « {hint} »', 'chwiya chwiya… goulli ghir : « {hint} »', 'Doucement… dis-moi juste : « {hint} »')],
    yesReply: [t('مليح!', 'mli7 !', 'Bien !'), t('واخا.', 'wakha.', 'D\'accord.')],
    noReply: [t('معليش.', 'ma3lich.', 'Pas grave.'), t('كيما تحب.', 'kima t7eb.', 'Comme tu veux.')],
    timeReply: [t('راهي {time}.', 'rahi {time}.', 'Il est {time}.')],
    directionReply: [t('{place}؟ روح طول، من بعد دور على ليمين. ساهلة!', '{place} ? rou7 toul, men ba3d dour 3la limin. sahla !', '{place} ? Va tout droit, puis tourne à droite. Facile !')],
    redirect: [t('روح لـ{place}، تما يعاونوك.', 'rou7 l {place}, temma y3awnouk.', 'Va à {place}, là-bas ils t\'aideront.')],
    haggleOk: [t('واخا، على خاطرك: {price}. ما تقولش لحد!', 'wakha, 3la khatrek : {price}. ma tgoulch l7ad !', 'D\'accord, pour toi : {price}. Ne le dis à personne !')],
    haggleNo: [t('لا لا، هادي هي السومة. ما نقدرش ننقص كثر.', 'la la, hadi hiya souma. ma n9derch nn9es kter.', 'Non non, c\'est le prix. Je ne peux pas baisser plus.')],
    introReply: [t('أهلا {name}! مرحبا بيك في الحومة.', 'ahlan {name} ! marhba bik f l7ouma.', 'Enchanté {name} ! Bienvenue dans le quartier.')],
    askName: [t('واش سميتك؟', 'wesh smitek ?', 'Comment tu t\'appelles ?')],
    askNew: [t('جديد في الحومة؟', 'jdid f l7ouma ?', 'Nouveau dans le quartier ?')],
    whatElse: [t('حاجة أخرى؟', '7aja okhra ?', 'Autre chose ?'), t('واش تحب زيادة؟', 'wesh t7eb zyada ?', 'Tu veux quelque chose d\'autre ?')],
    outOfStock: [t('ما بقاتش {item}، خلاص.', 'ma b9atch {item}, khlas.', 'Il n\'y a plus de {item}, c\'est fini.')],
    rideOk: [t('يا الله! نحركو. الكورسة بـ{price}.', 'ya allah ! n7arkou. la course b {price}.', 'Allez ! On démarre. La course coûte {price}.')],
    stopHere: [t('وصلنا! بسلامة.', 'wselna ! bslama.', 'On est arrivés ! Au revoir.')],
    closed: [t('راني مسكر، ارجع غدوة.', 'rani msakker, arja3 ghodwa.', 'C\'est fermé, reviens demain.')],
    footballReply: [t('الخضرا راهي مليحة هاد العام، إن شاء الله نربحو!', 'lkhadra rahi mli7a had l3am, inchallah nerb7ou !', 'Les Verts sont bons cette année, on va gagner inchallah !')],
  },
  help: {
    greet: [t('السلام عليكم', 'salam 3likoum', 'Bonjour'), t('صباح الخير', 'sbah lkhir', 'Bonjour (matin)')],
    how_are_you: [t('واش راك؟ لاباس؟', 'wesh rak ? labas ?', 'Comment ça va ?')],
    introduce_self: [t('أنا اسمي {name}.', 'ana ismi {name}.', 'Je m\'appelle {name}.'), t('أنا جديد في الحومة.', 'ana jdid f l7ouma.', 'Je suis nouveau dans le quartier.')],
    ask_price: [t('بشحال {item}؟', 'b chhal {item} ?', 'Combien coûte {item} ?')],
    order: [t('عطيني {item}، يعيشك.', '3tini {item}, y3ayshek.', 'Donne-moi {item}, s\'il te plaît.'), t('نحب زوج {item}.', 'n7eb zouj {item}.', 'Je voudrais deux {item}.')],
    thanks: [t('صحيت، يعطيك الصحة!', 'sahit, ya3tik sa7a !', 'Merci beaucoup !')],
    goodbye: [t('بسلامة!', 'bslama !', 'Au revoir !')],
    yes: [t('واه.', 'wah.', 'Oui.')],
    no: [t('لا، صحيت.', 'la, sahit.', 'Non, merci.')],
    ask_direction: [t('وين راهي {place}؟', 'wein rahi {place} ?', 'Où est {place} ?')],
    ask_time: [t('شحال راهي الساعة؟', 'ch7al rahi sa3a ?', 'Quelle heure est-il ?')],
    repeat: [t('عاود شوية، ما فهمتش.', '3awed chwiya, ma fhemtch.', 'Répète un peu, je n\'ai pas compris.')],
    haggle: [t('غالي بزاف! ديرلي سومة.', 'ghali bezzaf ! dirli souma.', 'C\'est trop cher ! Fais-moi un prix.')],
    pay: [t('هاك، تفضل.', 'hak, tfaddal.', 'Tiens, voilà.')],
    football: [t('شكون ربح البارح؟', 'chkoun reb7 lbare7 ?', 'Qui a gagné hier ?')],
    smalltalk: [t('الجو شباب اليوم!', 'ljaw chbab lyoum !', 'Il fait super beau aujourd\'hui !')],
    symptoms: [t('راسي يوجعني بزاف.', 'rassi youja3ni bezzaf.', 'J\'ai très mal à la tête.')],
    car_problem: [t('الطاكسي تاع قادر عندو بنو كريفي.', 'taxi ta3 Kader 3andou pnou crevé.', 'Le taxi de Kader a un pneu crevé.')],
    destination: [t('نحب نروح للبحر.', 'n7eb nrou7 l lbahr.', 'Je voudrais aller à la mer.')],
    stop_here: [t('نزلني هنا، يعيشك.', 'nzelni hna, y3ayshek.', 'Dépose-moi ici, s\'il te plaît.')],
    register: [t('نحب نسجل في الكور.', 'n7eb nsajjel f les cours.', 'Je voudrais m\'inscrire aux cours.')],
    send_letter: [t('نحب نبعث برية.', 'n7eb nb3at bra.', 'Je voudrais envoyer une lettre.')],
    open_account: [t('نحب نفتح كونط.', 'n7eb nfte7 compte.', 'Je voudrais ouvrir un compte.')],
    buy_sim: [t('عندك لابيس؟', '3andek la puce ?', 'Tu as une carte SIM ?')],
    ask_new: [t('واش جديد؟', 'wesh jdid ?', 'Quoi de neuf ?')],
  },
  npcs: NPC_LINES_DZ,
  quests: QUEST_LINES_DZ,
  phone: PHONE_DZ,
  ambient: AMBIENT_DZ,
  social: [...SOCIAL_DZ, ...VENDORS_DZ],
  socialBye: SOCIAL_BYE_DZ,
  socialSkip: SOCIAL_SKIP_DZ,
  chatter: CHATTER_DZ,
  signs: { ...SIGNS_DZ, ...SHOP_SIGNS_DZ },
  culture: CULTURE_DZ,
  grammar: GRAMMAR_DZ,
  roleLabels: ROLE_LABEL_DZ,
};
