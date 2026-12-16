/**
 * Pack de langue : arabe littéral moderne (Fusha / MSA).
 * Les répliques sont vocalisées (harakat) ; l'UI peut masquer les voyelles.
 */
import { GRAMMAR_MSA } from './grammar';
import type { LanguagePack } from '../types';
import type { Triple } from '../../data/schemas';
import { t } from '../util';
import { SOCIAL_MSA, SOCIAL_BYE_MSA, SOCIAL_SKIP_MSA } from './social';
import { VENDORS_MSA, SHOP_SIGNS_MSA } from './vendors';
import { VOCAB_MSA } from './vocab';
import { NPC_LINES_MSA, QUEST_LINES_MSA, PHONE_MSA, AMBIENT_MSA, CHATTER_MSA, SIGNS_MSA, CULTURE_MSA, ROLE_LABEL_MSA } from './content';

// Formes « en pause » (sans désinence casuelle), usuelles à l'oral soutenu.
const UNITS: [string, string][] = [
  ['صِفْر', 'ṣifr'], ['وَاحِد', 'wāḥid'], ['اِثْنَان', 'ithnān'], ['ثَلَاثَة', 'thalātha'], ['أَرْبَعَة', 'arbaʿa'], ['خَمْسَة', 'khamsa'],
  ['سِتَّة', 'sitta'], ['سَبْعَة', 'sabʿa'], ['ثَمَانِيَة', 'thamāniya'], ['تِسْعَة', 'tisʿa'], ['عَشَرَة', 'ʿashara'],
  ['أَحَدَ عَشَرَ', 'aḥada ʿashar'], ['اِثْنَا عَشَرَ', 'ithnā ʿashar'], ['ثَلَاثَةَ عَشَرَ', 'thalāthata ʿashar'], ['أَرْبَعَةَ عَشَرَ', 'arbaʿata ʿashar'],
  ['خَمْسَةَ عَشَرَ', 'khamsata ʿashar'], ['سِتَّةَ عَشَرَ', 'sittata ʿashar'], ['سَبْعَةَ عَشَرَ', 'sabʿata ʿashar'], ['ثَمَانِيَةَ عَشَرَ', 'thamāniyata ʿashar'], ['تِسْعَةَ عَشَرَ', 'tisʿata ʿashar'],
];
const TENS: [string, string][] = [['', ''], ['', ''], ['عِشْرُون', 'ʿishrūn'], ['ثَلَاثُون', 'thalāthūn'], ['أَرْبَعُون', 'arbaʿūn'], ['خَمْسُون', 'khamsūn'], ['سِتُّون', 'sittūn'], ['سَبْعُون', 'sabʿūn'], ['ثَمَانُون', 'thamānūn'], ['تِسْعُون', 'tisʿūn']];
const HUNDREDS: [string, string][] = [['', ''], ['مِئَة', 'miʾa'], ['مِئَتَان', 'miʾatān'], ['ثَلَاثُمِئَة', 'thalāthumiʾa'], ['أَرْبَعُمِئَة', 'arbaʿumiʾa'], ['خَمْسُمِئَة', 'khamsumiʾa'], ['سِتُّمِئَة', 'sittumiʾa'], ['سَبْعُمِئَة', 'sabʿumiʾa'], ['ثَمَانِمِئَة', 'thamānimiʾa'], ['تِسْعُمِئَة', 'tisʿumiʾa']];

function below100(n: number): [string, string] {
  if (n < 20) return UNITS[n];
  const u = n % 10, d = Math.floor(n / 10);
  if (u === 0) return TENS[d];
  return [`${UNITS[u][0]} وَ${TENS[d][0]}`, `${UNITS[u][1]} wa-${TENS[d][1]}`];
}
function below1000(n: number): [string, string] {
  if (n < 100) return below100(n);
  const h = Math.floor(n / 100), r = n % 100;
  if (r === 0) return HUNDREDS[h];
  const [ra, rt] = below100(r);
  return [`${HUNDREDS[h][0]} وَ${ra}`, `${HUNDREDS[h][1]} wa-${rt}`];
}
function numberMsa(n: number): Triple {
  n = Math.max(0, Math.round(n));
  let ar: string, tr: string;
  if (n < 1000) [ar, tr] = below1000(n);
  else {
    const th = Math.floor(n / 1000), r = n % 1000;
    const head: [string, string] = th === 1 ? ['أَلْف', 'alf'] : th === 2 ? ['أَلْفَان', 'alfān'] : th <= 10 ? [`${below100(th)[0]} آلَاف`, `${below100(th)[1]} ālāf`] : [`${below1000(th)[0]} أَلْف`, `${below1000(th)[1]} alf`];
    if (r === 0) [ar, tr] = head;
    else { const [ra, rt] = below1000(r); ar = `${head[0]} وَ${ra}`; tr = `${head[1]} wa-${rt}`; }
  }
  return { ar, tr, fr: String(n) };
}

/** Accord du nom compté « dinar » (tamyiz) : 1 / 2 / 3-10 (pluriel) / 11-99 (sing. acc.) / 100+ (sing. gén.). */
const ORDINAL_HOURS: [string, string][] = [
  ['الثَّانِيَةَ عَشْرَةَ', 'ath-thāniyata ʿashrata'], ['الوَاحِدَةُ', 'al-wāḥidatu'], ['الثَّانِيَةُ', 'ath-thāniyatu'], ['الثَّالِثَةُ', 'ath-thālithatu'],
  ['الرَّابِعَةُ', 'ar-rābiʿatu'], ['الخَامِسَةُ', 'al-khāmisatu'], ['السَّادِسَةُ', 'as-sādisatu'], ['السَّابِعَةُ', 'as-sābiʿatu'],
  ['الثَّامِنَةُ', 'ath-thāminatu'], ['التَّاسِعَةُ', 'at-tāsiʿatu'], ['العَاشِرَةُ', 'al-ʿāshiratu'], ['الحَادِيَةَ عَشْرَةَ', 'al-ḥādiyata ʿashrata'],
];
function timeMsa(h: number, m: number): Triple {
  const fr = `${h}h${String(m).padStart(2, '0')}`;
  const quarterTo = m >= 38 && m < 53;
  const hour = ORDINAL_HOURS[((quarterTo ? h + 1 : h) % 12)];
  const tail: [string, string] | null = m < 8 || m >= 53 ? null : m < 23 ? ['وَالرُّبْعُ', 'wa-r-rubʿu'] : m < 38 ? ['وَالنِّصْفُ', 'wa-n-niṣfu'] : ['إِلَّا رُبْعًا', 'illā rubʿan'];
  const ar = `السَّاعَةُ ${hour[0]}${tail ? ` ${tail[0]}` : ''}`;
  const tr = `as-sāʿatu ${hour[1]}${tail ? ` ${tail[1]}` : ''}`;
  return { ar, tr, fr };
}

function priceMsa(n: number): Triple {
  const r100 = n % 100;
  if (n === 1) return { ar: 'دِينَارٌ وَاحِدٌ', tr: 'dīnār wāḥid', fr: '1 DA' };
  if (n === 2) return { ar: 'دِينَارَانِ', tr: 'dīnārān', fr: '2 DA' };
  const num = numberMsa(n);
  let noun: [string, string];
  // C'est la dernière partie du nombre qui régit le nom compté.
  if (r100 >= 3 && r100 <= 10) noun = ['دَنَانِيرَ', 'danānīr'];
  else if (r100 >= 11 && r100 <= 99) noun = ['دِينَارًا', 'dīnāran'];
  else noun = ['دِينَارٍ', 'dīnār'];
  return { ar: `${num.ar} ${noun[0]}`, tr: `${num.tr} ${noun[1]}`, fr: `${n} DA` };
}

export const arMsa: LanguagePack = {
  id: 'ar-msa',
  label: 'Arabe littéral (MSA)',
  labelNative: 'العربية الفصحى',
  sttLocales: ['ar-SA', 'ar-EG', 'ar', 'ar-DZ'],
  whisperLang: 'ar',
  ttsLocale: 'ar-SA',
  hasHarakat: true,
  translitName: 'translittération savante simplifiée (ʿ = ع, ḥ = ح, ṭ = ط)',
  vocab: VOCAB_MSA,
  number: numberMsa,
  price: priceMsa,
  time: timeMsa,
  items: {
    baguette: { ...t('خُبْزٌ فَرَنْسِيٌّ', 'khubz faransī', 'baguette'), plural: t('أَرْغِفَة', 'arghifa', 'baguettes') },
    khobz_eddar: t('خُبْزٌ مَنْزِلِيٌّ', 'khubz manzilī', 'pain maison'),
    msemen: t('مُسَمَّنٌ', 'musamman', 'msemen'),
    croissant: t('كُرْوَاسُون', 'kurwāsūn', 'croissant'),
    milk: t('حَلِيبٌ', 'ḥalīb', 'lait'),
    sugar: t('سُكَّرٌ', 'sukkar', 'sucre'),
    coffee_pack: t('عُلْبَةُ قَهْوَةٍ', 'ʿulbat qahwa', 'paquet de café'),
    eggs: t('بَيْضٌ', 'bayḍ', 'œufs (6)'),
    oil: t('زَيْتٌ', 'zayt', 'huile'),
    water: t('قَارُورَةُ مَاءٍ', 'qārūrat māʾ', 'bouteille d\'eau'),
    sim_card: t('شَرِيحَةُ هَاتِفٍ', 'sharīḥat hātif', 'carte SIM'),
    phone_credit: t('رَصِيدٌ', 'raṣīd', 'crédit téléphonique'),
    tomatoes: t('طَمَاطِمُ', 'ṭamāṭim', 'tomates (kg)'),
    potatoes: t('بَطَاطَا', 'baṭāṭā', 'pommes de terre (kg)'),
    onions: t('بَصَلٌ', 'baṣal', 'oignons (kg)'),
    oranges: t('بُرْتُقَالٌ', 'burtuqāl', 'oranges (kg)'),
    dates: t('تَمْرٌ', 'tamr', 'dattes (kg)'),
    mint: t('نَعْنَاعٌ', 'naʿnāʿ', 'menthe'),
    sardines: t('سَرْدِينٌ', 'sardīn', 'sardines (kg)'),
    coffee_cup: t('فِنْجَانُ قَهْوَةٍ', 'finjān qahwa', 'tasse de café'),
    tea_cup: t('كَأْسُ شَايٍ', 'kaʾs shāy', 'verre de thé'),
    juice: t('عَصِيرٌ', 'ʿaṣīr', 'jus'),
    chorba: t('شُورْبَةٌ', 'shūrba', 'chorba (soupe)'),
    loubia: t('فَاصُولْيَاء', 'fāṣūliyāʾ', 'haricots (loubia)'),
    garantita: t('كَرَنْتِيكَا', 'karantīkā', 'garantita'),
    couscous: t('كُسْكُسٌ', 'kuskus', 'couscous'),
    paracetamol: t('دَوَاءٌ لِلصُّدَاعِ', 'dawāʾ li-ṣ-ṣudāʿ', 'paracétamol'),
    syrup: t('شَرَابٌ لِلسُّعَالِ', 'sharāb li-s-suʿāl', 'sirop'),
    stamp: t('طَابِعٌ بَرِيدِيٌّ', 'ṭābiʿ barīdī', 'timbre'),
    envelope: t('ظَرْفٌ', 'ẓarf', 'enveloppe'),
    bus_ticket: t('تَذْكِرَةُ حَافِلَةٍ', 'tadhkirat ḥāfila', 'ticket de bus'),
    taxi_ride: t('أُجْرَةُ التَّاكْسِي', 'ujrat at-tāksī', 'course en taxi'),
    registration: t('تَسْجِيلٌ', 'tasjīl', 'inscription'),
    notebook: t('دَفْتَرٌ', 'daftar', 'cahier'),
    tire_repair: t('إِصْلَاحُ الْإِطَارِ', 'iṣlāḥ al-iṭār', 'réparation du pneu'),
    account: t('حِسَابٌ', 'ḥisāb', 'compte'),
    coffee_gift: t('قَهْوَةٌ', 'qahwa', 'café offert'),
  },
  locations: {
    home: t('الْعِمَارَة', 'al-ʿimāra', 'l\'immeuble'), bakery: t('الْمَخْبَز', 'al-makhbaz', 'la boulangerie'), grocery: t('الْبَقَّالَة', 'al-baqqāla', 'l\'épicerie'),
    cafe: t('الْمَقْهَى', 'al-maqhā', 'le café'), market: t('السُّوق', 'as-sūq', 'le marché'), station: t('الْمَحَطَّة', 'al-maḥaṭṭa', 'la station'),
    school: t('الْمَدْرَسَة', 'al-madrasa', 'l\'école'), pharmacy: t('الصَّيْدَلِيَّة', 'aṣ-ṣaydaliyya', 'la pharmacie'), post: t('مَكْتَب الْبَرِيد', 'maktab al-barīd', 'la poste'),
    garage: t('الْوَرْشَة', 'al-warsha', 'le garage'), gargote: t('الْمَطْعَم', 'al-maṭʿam', 'le restaurant'), park: t('الْحَدِيقَة', 'al-ḥadīqa', 'le jardin'),
  },
  intents: {
    greet: ['السلام', 'سلام', 'صباح الخير', 'صباح النور', 'مساء الخير', 'اهلا', 'مرحبا', 'salam', 'sabah', 'masa', 'ahlan', 'marhaban', 'bonjour'],
    how_are_you: ['كيف حالك', 'كيف الحال', 'كيف انت', 'kayfa haluk', 'kayfa al hal', 'kaifa', 'kayfa', 'ca va', 'بخير', 'الحمد لله', 'bikhayr', 'bi khayr', 'alhamdulillah', 'al hamdu lillah', 'bien'],
    introduce_self: ['اسمي', 'انا اسمي', 'ismi', 'ana ismi', 'je m appelle', 'انا جديد', 'انا جديده', 'ana jadid', 'وصلت حديثا'],
    ask_price: ['بكم', 'كم الثمن', 'كم السعر', 'كم ثمن', 'ما ثمن', 'ما سعر', 'bikam', 'kam', 'thaman', 'sir', 'combien', 'prix'],
    order: ['اريد', 'اعطني', 'اعطيني', 'من فضلك', 'لو سمحت', 'اشتري', 'urid', 'uridu', 'atini', 'min fadlik', 'law samaht', 'je veux', 'je voudrais'],
    thanks: ['شكرا', 'جزيلا', 'بارك الله فيك', 'shukran', 'choukran', 'jazilan', 'merci'],
    goodbye: ['مع السلامه', 'الى اللقاء', 'وداعا', 'maa salama', 'ila liqa', 'wadaan', 'au revoir'],
    yes: ['نعم', 'اجل', 'بلى', 'حسنا', 'طبعا', 'naam', 'ajal', 'hasanan', 'tabaan', 'oui'],
    no: ['لا', 'كلا', 'la', 'kalla', 'non'],
    ask_direction: ['اين', 'هل رايت', 'هل رأيت', 'الطريق الى', 'ayna', 'hal raayta', 'tarik', 'ou est'],
    ask_time: ['كم الساعه', 'الساعه', 'متى', 'kam as saa', 'saa', 'mata', 'quelle heure'],
    repeat: ['اعد', 'كرر', 'ببطء', 'لم افهم', 'من فضلك اعد', 'aid', 'karrir', 'bibut', 'lam afham', 'repete'],
    haggle: ['غال', 'غالي', 'خفض', 'تخفيض', 'اقل', 'ghali', 'khaffid', 'takhfid', 'akal', 'moins cher', 'trop cher'],
    pay: ['تفضل', 'خذ', 'ادفع', 'النقود', 'tafaddal', 'khudh', 'adfa', 'nuqud', 'voila', 'payer'],
    smalltalk: ['الجو', 'الطقس', 'حار', 'بارد', 'jaw', 'taks', 'har', 'barid', 'temps'],
    football: ['المباراه', 'كره القدم', 'الفريق', 'mubaraa', 'kurat al kadam', 'fariq', 'match', 'foot'],
    symptoms: ['صداع', 'راسي', 'يؤلمني', 'الم', 'مريض', 'حمى', 'sudaa', 'rasi', 'yulimuni', 'alam', 'marid', 'humma', 'j ai mal'],
    car_problem: ['اطار', 'الاطار', 'مثقوب', 'سياره', 'عطل', 'محرك', 'itar', 'mathkub', 'sayyara', 'utl', 'muharrik', 'pneu', 'creve'],
    destination: ['اريد الذهاب', 'خذني', 'الى البحر', 'الى الحديقه', 'adhhab', 'khudhni', 'ila al bahr', 'ila al hadika', 'البحر', 'الحديقه'],
    stop_here: ['انزل', 'هنا', 'توقف', 'anzil', 'huna', 'tawakkaf', 'ici'],
    register: ['اسجل', 'التسجيل', 'دروس', 'usajjil', 'tasjil', 'durus', 'inscription'],
    send_letter: ['ارسل', 'رساله', 'طرد', 'ursil', 'risala', 'tard', 'lettre'],
    open_account: ['حساب', 'افتح', 'ابي', 'hisab', 'aftah', 'compte'],
    buy_sim: ['شريحه', 'رقم', 'رصيد', 'sharihah', 'sharih', 'rakm', 'rasid', 'puce', 'sim'],
    ask_new: ['ما الجديد', 'ma al jadid'],
  },
  topics: {
    bread: ['خبز', 'رغيف', 'khubz', 'raghif', 'pain', 'baguette', 'croissant'],
    groceries: ['حليب', 'سكر', 'زيت', 'بيض', 'halib', 'sukkar', 'zayt', 'bayd'],
    coffee: ['قهوه', 'شاي', 'qahwa', 'kahwa', 'shay', 'cafe'],
    food: ['طعام', 'شوربه', 'كسكس', 'جائع', 'taam', 'shurba', 'kuskus', 'jaii'],
    vegetables: ['طماطم', 'بطاطا', 'بصل', 'خضار', 'tamatim', 'batata', 'basal', 'khudar'],
    transport: ['تاكسي', 'حافله', 'سياره اجره', 'taxi', 'hafila', 'bus'],
    school: ['مدرسه', 'دروس', 'madrasa', 'durus', 'ecole'],
    health: ['دواء', 'طبيب', 'صيدليه', 'dawa', 'tabib', 'saydaliyya'],
    post: ['بريد', 'طابع', 'barid', 'tabi'],
    bank: ['بنك', 'مصرف', 'bank', 'masrif'],
    car: ['سياره', 'محرك', 'ميكانيكي', 'sayyara', 'muharrik', 'voiture'],
    tires: ['اطار', 'itar', 'pneu'],
    phone: ['شريحه', 'هاتف', 'رصيد', 'hatif', 'sharihah'],
    housing: ['شقه', 'ايجار', 'shakka', 'ijar'],
    football: ['مباراه', 'كره', 'mubaraa', 'kura'],
    weather: ['الطقس', 'مطر', 'taks', 'matar'],
  },
  itemPatterns: {
    baguette: ['خبز', 'رغيف', 'ارغفه', 'khubz', 'raghif', 'arghifa', 'baguette', 'pain'],
    khobz_eddar: ['خبز منزلي', 'khubz manzili'],
    msemen: ['مسمن', 'musamman', 'msemen'],
    croissant: ['كرواسون', 'croissant', 'kurwasun'],
    milk: ['حليب', 'halib', 'lait'],
    sugar: ['سكر', 'sukkar'],
    coffee_pack: ['علبه قهوه', 'علبه', 'ulba'],
    eggs: ['بيض', 'bayd', 'oeufs'],
    oil: ['زيت', 'zayt'],
    water: ['ماء', 'قاروره', 'ma', 'karura', 'eau'],
    sim_card: ['شريحه', 'sharihah', 'sharih', 'sim', 'puce'],
    phone_credit: ['رصيد', 'rasid', 'credit'],
    tomatoes: ['طماطم', 'بندوره', 'tamatim', 'banadura', 'tomates'],
    potatoes: ['بطاطا', 'batata'],
    onions: ['بصل', 'basal'],
    oranges: ['برتقال', 'burtukal', 'orange'],
    dates: ['تمر', 'tamr', 'dattes'],
    mint: ['نعناع', 'nana'],
    sardines: ['سردين', 'سمك', 'sardin', 'samak'],
    coffee_cup: ['قهوه', 'فنجان', 'qahwa', 'kahwa', 'finjan', 'cafe'],
    tea_cup: ['شاي', 'shay', 'the'],
    juice: ['عصير', 'asir', 'jus'],
    chorba: ['شوربه', 'حساء', 'shurba', 'hisa'],
    loubia: ['فاصولياء', 'لوبيا', 'fasuliya', 'loubia'],
    garantita: ['كرنتيكا', 'karantika'],
    couscous: ['كسكس', 'kuskus', 'couscous'],
    paracetamol: ['دواء', 'باراسيتامول', 'dawa', 'paracetamol'],
    syrup: ['شراب', 'sharab', 'sirop'],
    stamp: ['طابع', 'tabi', 'timbre'],
    envelope: ['ظرف', 'zarf'],
    bus_ticket: ['تذكره', 'tadhkira', 'ticket'],
    taxi_ride: ['اجره', 'ujra'],
    registration: ['تسجيل', 'tasjil'],
    notebook: ['دفتر', 'daftar'],
    tire_repair: ['اطار', 'اصلاح', 'itar', 'islah'],
    account: ['حساب', 'hisab'],
  },
  numberWords: {
    'واحد': 1, 'واحده': 1, 'اثنان': 2, 'اثنين': 2, 'ثلاثه': 3, 'اربعه': 4, 'خمسه': 5, 'سته': 6, 'سبعه': 7, 'ثمانيه': 8, 'تسعه': 9, 'عشره': 10,
    'wahid': 1, 'ithnan': 2, 'ithnayn': 2, 'thalatha': 3, 'arbaa': 4, 'khamsa': 5, 'sitta': 6, 'saba': 7, 'thamaniya': 8, 'tisa': 9, 'ashara': 10,
    'un': 1, 'deux': 2, 'trois': 3, 'kilo': 1,
  },
  generic: {
    price: [t('{item} بِـ{price}.', '{item} bi-{price}.', '{item} : {price}.'), t('سِعْرُ {item}: {price}.', 'siʿru {item} : {price}.', 'Le prix de {item} : {price}.')],
    priceUnknown: [t('مَاذَا تُرِيدُ بِالضَّبْطِ؟ عِنْدِي: {item}.', 'mādhā turīdu bi-ḍ-ḍabṭ ? ʿindī : {item}.', 'Que veux-tu exactement ? J\'ai : {item}.')],
    orderOk: [t('تَفَضَّلْ: {item}، الْعَدَدُ {qty}.', 'tafaḍḍal : {item}, al-ʿadad {qty}.', 'Voici : {item}, quantité {qty}.')],
    total: [t('الْمَجْمُوعُ {price}.', 'al-majmūʿ {price}.', 'Le total est de {price}.')],
    notEnoughMoney: [t('لَيْسَ مَعَكَ مَا يَكْفِي مِنَ النُّقُودِ. لَا بَأْسَ، عُدْ غَدًا.', 'laysa maʿaka mā yakfī mina n-nuqūd. lā baʾs, ʿud ghadan.', 'Tu n\'as pas assez d\'argent. Pas grave, reviens demain.')],
    paid: [t('شُكْرًا لَكَ! بِالْهَنَاءِ وَالشِّفَاءِ.', 'shukran laka ! bi-l-hanāʾ wa-sh-shifāʾ.', 'Merci ! Bon appétit.')],
    thanksReply: [t('عَفْوًا!', 'ʿafwan !', 'De rien !'), t('لَا شُكْرَ عَلَى وَاجِبٍ.', 'lā shukra ʿalā wājib.', 'Pas de quoi, c\'est normal.')],
    notUnderstood: [t('عُذْرًا، لَمْ أَفْهَمْ. هَلْ يُمْكِنُكَ أَنْ تُعِيدَ؟', 'ʿudhran, lam afham. hal yumkinuka an tuʿīd ?', 'Pardon, je n\'ai pas compris. Peux-tu répéter ?')],
    simplify: [t('بِبُطْءٍ… قُلْ فَقَطْ: « {hint} »', 'bi-buṭʾ… qul faqaṭ : « {hint} »', 'Doucement… dis simplement : « {hint} »')],
    yesReply: [t('جَيِّدٌ!', 'jayyid !', 'Bien !'), t('حَسَنًا.', 'ḥasanan.', 'D\'accord.')],
    noReply: [t('لَا بَأْسَ.', 'lā baʾs.', 'Pas de problème.')],
    timeReply: [t('السَّاعَةُ الْآنَ {time}.', 'as-sāʿatu l-ān {time}.', 'Il est {time}.')],
    directionReply: [t('{place}؟ اِمْشِ إِلَى الْأَمَامِ، ثُمَّ انْعَطِفْ يَمِينًا.', '{place} ? imshi ilā l-amām, thumma nʿaṭif yamīnan.', '{place} ? Va tout droit, puis tourne à droite.')],
    redirect: [t('اِذْهَبْ إِلَى {place}، سَيُسَاعِدُونَكَ هُنَاكَ.', 'idhhab ilā {place}, sa-yusāʿidūnaka hunāk.', 'Va à {place}, on t\'aidera là-bas.')],
    haggleOk: [t('حَسَنًا، مِنْ أَجْلِكَ: {price}.', 'ḥasanan, min ajlika : {price}.', 'D\'accord, pour toi : {price}.')],
    haggleNo: [t('لَا، هَذَا هُوَ السِّعْرُ النِّهَائِيُّ.', 'lā, hādhā huwa s-siʿru n-nihāʾī.', 'Non, c\'est le prix final.')],
    introReply: [t('أَهْلًا وَسَهْلًا يَا {name}! تَشَرَّفْنَا.', 'ahlan wa sahlan yā {name} ! tasharrafnā.', 'Bienvenue {name} ! Enchanté.')],
    askName: [t('مَا اسْمُكَ؟', 'mā smuka ?', 'Comment t\'appelles-tu ?')],
    askNew: [t('هَلْ أَنْتَ جَدِيدٌ فِي الْحَيِّ؟', 'hal anta jadīdun fī l-ḥayy ?', 'Es-tu nouveau dans le quartier ?')],
    whatElse: [t('هَلْ تُرِيدُ شَيْئًا آخَرَ؟', 'hal turīdu shayʾan ākhar ?', 'Veux-tu autre chose ?')],
    outOfStock: [t('نَفِدَ {item}، لِلْأَسَفِ.', 'nafida {item}, li-l-asaf.', 'Il n\'y a plus de {item}, désolé.')],
    rideOk: [t('هَيَّا بِنَا! الْأُجْرَةُ {price}.', 'hayyā binā ! al-ujra {price}.', 'Allons-y ! Le prix est de {price}.')],
    stopHere: [t('وَصَلْنَا! مَعَ السَّلَامَةِ.', 'waṣalnā ! maʿa s-salāma.', 'Nous sommes arrivés ! Au revoir.')],
    closed: [t('الْمَحَلُّ مُغْلَقٌ، عُدْ غَدًا.', 'al-maḥallu mughlaq, ʿud ghadan.', 'C\'est fermé, reviens demain.')],
    footballReply: [t('الْمُنْتَخَبُ قَوِيٌّ هَذَا الْعَامَ، إِنْ شَاءَ اللَّهُ نَفُوزُ!', 'al-muntakhabu qawiyyun hādhā l-ʿām, in shāʾa llāh nafūz !', 'L\'équipe nationale est forte cette année, on va gagner si Dieu le veut !')],
  },
  help: {
    greet: [t('السَّلَامُ عَلَيْكُمْ', 'as-salāmu ʿalaykum', 'Bonjour'), t('صَبَاحُ الْخَيْرِ', 'ṣabāḥu l-khayr', 'Bonjour (matin)')],
    how_are_you: [t('كَيْفَ حَالُكَ؟', 'kayfa ḥāluk ?', 'Comment vas-tu ?')],
    introduce_self: [t('اِسْمِي {name}.', 'ismī {name}.', 'Je m\'appelle {name}.'), t('أَنَا جَدِيدٌ فِي الْحَيِّ.', 'anā jadīdun fī l-ḥayy.', 'Je suis nouveau dans le quartier.')],
    ask_price: [t('بِكَمْ {item}؟', 'bi-kam {item} ?', 'Combien coûte {item} ?')],
    order: [t('أُرِيدُ {item} مِنْ فَضْلِكَ.', 'urīdu {item} min faḍlik.', 'Je voudrais {item}, s\'il te plaît.'), t('أَعْطِنِي {item} لَوْ سَمَحْتَ.', 'aʿṭinī {item} law samaḥt.', 'Donne-moi {item}, s\'il te plaît.')],
    thanks: [t('شُكْرًا جَزِيلًا!', 'shukran jazīlan !', 'Merci beaucoup !')],
    goodbye: [t('مَعَ السَّلَامَةِ!', 'maʿa s-salāma !', 'Au revoir !')],
    yes: [t('نَعَمْ.', 'naʿam.', 'Oui.')],
    no: [t('لَا، شُكْرًا.', 'lā, shukran.', 'Non, merci.')],
    ask_direction: [t('أَيْنَ {place}؟', 'ayna {place} ?', 'Où est {place} ?')],
    ask_time: [t('كَمِ السَّاعَةُ؟', 'kami s-sāʿa ?', 'Quelle heure est-il ?')],
    repeat: [t('أَعِدْ مِنْ فَضْلِكَ، بِبُطْءٍ.', 'aʿid min faḍlik, bi-buṭʾ.', 'Répète s\'il te plaît, lentement.')],
    haggle: [t('هَذَا غَالٍ جِدًّا! خَفِّضِ السِّعْرَ.', 'hādhā ghālin jiddan ! khaffiḍi s-siʿr.', 'C\'est trop cher ! Baisse le prix.')],
    pay: [t('تَفَضَّلْ.', 'tafaḍḍal.', 'Voilà.')],
    football: [t('مَنْ فَازَ فِي الْمُبَارَاةِ؟', 'man fāza fī l-mubārāt ?', 'Qui a gagné le match ?')],
    smalltalk: [t('الْجَوُّ جَمِيلٌ الْيَوْمَ!', 'al-jawwu jamīlun al-yawm !', 'Il fait beau aujourd\'hui !')],
    symptoms: [t('عِنْدِي صُدَاعٌ شَدِيدٌ.', 'ʿindī ṣudāʿun shadīd.', 'J\'ai un fort mal de tête.')],
    car_problem: [t('إِطَارُ سَيَّارَةِ الْأُجْرَةِ مَثْقُوبٌ.', 'iṭāru sayyārati l-ujra mathqūb.', 'Le pneu du taxi est crevé.')],
    destination: [t('أُرِيدُ الذَّهَابَ إِلَى الْبَحْرِ.', 'urīdu dh-dhahāba ilā l-baḥr.', 'Je veux aller à la mer.')],
    stop_here: [t('أَنْزِلُ هُنَا مِنْ فَضْلِكَ.', 'anzilu hunā min faḍlik.', 'Je descends ici, s\'il te plaît.')],
    register: [t('أُرِيدُ التَّسْجِيلَ فِي الدُّرُوسِ.', 'urīdu t-tasjīla fī d-durūs.', 'Je voudrais m\'inscrire aux cours.')],
    send_letter: [t('أُرِيدُ إِرْسَالَ رِسَالَةٍ.', 'urīdu irsāla risāla.', 'Je voudrais envoyer une lettre.')],
    open_account: [t('أُرِيدُ فَتْحَ حِسَابٍ.', 'urīdu fatḥa ḥisāb.', 'Je voudrais ouvrir un compte.')],
    buy_sim: [t('هَلْ عِنْدَكَ شَرِيحَةُ هَاتِفٍ؟', 'hal ʿindaka sharīḥatu hātif ?', 'As-tu une carte SIM ?')],
    ask_new: [t('مَا الْجَدِيدُ؟', 'mā l-jadīd ?', 'Quoi de neuf ?')],
  },
  npcs: NPC_LINES_MSA,
  quests: QUEST_LINES_MSA,
  phone: PHONE_MSA,
  ambient: AMBIENT_MSA,
  social: [...SOCIAL_MSA, ...VENDORS_MSA],
  socialBye: SOCIAL_BYE_MSA,
  socialSkip: SOCIAL_SKIP_MSA,
  chatter: CHATTER_MSA,
  signs: { ...SIGNS_MSA, ...SHOP_SIGNS_MSA },
  culture: CULTURE_MSA,
  grammar: GRAMMAR_MSA,
  roleLabels: ROLE_LABEL_MSA,
};
