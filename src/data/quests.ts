/**
 * Quêtes (data-driven). Les répliques associées sont dans les packs de langue,
 * sous la clé « <questId>.<successLine> ».
 */
import type { Quest } from './schemas';

export const QUESTS: Quest[] = [
  {
    id: 'premier_matin', titleFr: 'Le premier matin', type: 'main', level: 'A1', giver: 'fatiha', requires: [],
    summaryFr: 'Ta voisine Khalti Fatiha t\'accueille dans l\'immeuble et t\'envoie chercher du pain.',
    steps: [
      { id: 'intro', objectiveFr: 'Présente-toi à Khalti Fatiha dans l\'escalier', completion: { event: 'intent', npc: 'fatiha', intent: 'introduce_self' }, waypoint: 'fatiha', practice: ['greet', 'introduce_self'], successLine: 'ask_bread', npcInitiates: true },
      { id: 'goto', objectiveFr: 'Va à la boulangerie d\'Ammi Salah', completion: { event: 'location', location: 'bakery' }, waypoint: 'bakery', practice: [] },
      { id: 'buy', objectiveFr: 'Achète 3 baguettes (salue, commande, paie)', completion: { event: 'buy', npc: 'salah', item: 'baguette', qty: 3 }, waypoint: 'salah', practice: ['greet', 'order', 'ask_price', 'pay'], successLine: 'baker_new' },
      { id: 'chat', objectiveFr: 'Réponds au boulanger : tu es nouveau dans le quartier', completion: { event: 'intent', npc: 'salah', intent: 'yes' }, waypoint: 'salah', practice: ['yes', 'introduce_self'], successLine: 'baker_welcome' },
      { id: 'back', objectiveFr: 'Rapporte les 3 baguettes à Khalti Fatiha', completion: { event: 'deliver', npc: 'fatiha', item: 'baguette', qty: 3 }, waypoint: 'fatiha', practice: ['thanks'], successLine: 'coffee' },
    ],
    rewards: { xp: 120, money: 200, words: ['salam', 'ana_ismi', 'khobz', 'baguette', 'chhal', 'aatini', 'sahit', 'jdid', 'jar', 'qahwa'], friendship: { fatiha: 15, salah: 10 }, items: [{ item: 'coffee_gift', qty: 1 }] },
    unlocks: ['le_marche', 'puce_telephone', 'pain_avant_9h'],
  },
  {
    id: 'le_marche', titleFr: 'Le marché de Nadia', type: 'main', level: 'A1', giver: 'fatiha', requires: ['premier_matin'],
    summaryFr: 'Fatiha veut des tomates pour sa chakhchoukha. Marchande comme un vrai Algérois !',
    steps: [
      { id: 'goto', objectiveFr: 'Va au marché couvert', completion: { event: 'location', location: 'market' }, waypoint: 'market', practice: [] },
      { id: 'haggle', objectiveFr: 'Demande le prix des tomates à Nadia et marchande', completion: { event: 'haggle', npc: 'nadia' }, waypoint: 'nadia', practice: ['ask_price', 'haggle'] },
      { id: 'buy', objectiveFr: 'Achète 1 kilo de tomates', completion: { event: 'buy', npc: 'nadia', item: 'tomatoes', qty: 1 }, waypoint: 'nadia', practice: ['order', 'pay'] },
      { id: 'back', objectiveFr: 'Rapporte les tomates à Khalti Fatiha', completion: { event: 'deliver', npc: 'fatiha', item: 'tomatoes', qty: 1 }, waypoint: 'fatiha', practice: ['thanks'], successLine: 'thanks' },
    ],
    rewards: { xp: 150, money: 150, words: ['tamatim', 'kilo', 'ghali', 'naqqes', 'souq'], friendship: { fatiha: 10, nadia: 10 }, items: [] },
    unlocks: ['inscription_ecole', 'chat_mimi'],
  },
  {
    id: 'puce_telephone', titleFr: 'Une puce pour le téléphone', type: 'main', level: 'A1', giver: 'fatiha', requires: ['premier_matin'],
    summaryFr: 'Sans numéro local, personne ne peut t\'écrire. Rachid vend des puces au hanout.',
    steps: [
      { id: 'goto', objectiveFr: 'Va au hanout de Rachid', completion: { event: 'location', location: 'grocery' }, waypoint: 'grocery', practice: [] },
      { id: 'buy', objectiveFr: 'Demande et achète une puce téléphonique', completion: { event: 'buy', npc: 'rachid', item: 'sim_card', qty: 1 }, waypoint: 'rachid', practice: ['buy_sim', 'pay'], successLine: 'activated' },
    ],
    rewards: { xp: 90, money: 0, words: ['puce', 'telephone', 'raqm', 'flexy'], friendship: { rachid: 10 }, items: [{ item: 'phone_credit', qty: 1 }] },
    unlocks: ['compte_poste'],
  },
  {
    id: 'inscription_ecole', titleFr: 'Inscription à l\'école Ennour', type: 'main', level: 'A2', giver: 'meriem', requires: ['le_marche'],
    summaryFr: 'Inscris-toi aux cours de langue et présente-toi à la classe.',
    steps: [
      { id: 'goto', objectiveFr: 'Va à l\'école de langue Ennour', completion: { event: 'location', location: 'school' }, waypoint: 'school', practice: [] },
      { id: 'register', objectiveFr: 'Demande à t\'inscrire auprès de Meriem et paie les frais', completion: { event: 'buy', npc: 'meriem', item: 'registration', qty: 1 }, waypoint: 'meriem', practice: ['register', 'pay'] },
      { id: 'present', objectiveFr: 'Présente-toi à l\'Ustadha Amina', completion: { event: 'intent', npc: 'amina', intent: 'introduce_self' }, waypoint: 'amina', practice: ['greet', 'introduce_self'], successLine: 'welcome' },
    ],
    rewards: { xp: 200, money: 0, words: ['madrasa', 'ustadh', 'dars', 'tasjil', 'kitab'], friendship: { amina: 15, meriem: 10 }, items: [{ item: 'notebook', qty: 1 }] },
    unlocks: ['mal_de_tete'],
  },
  {
    id: 'mal_de_tete', titleFr: 'Un sacré mal de tête', type: 'main', level: 'A2', giver: 'amina', requires: ['inscription_ecole'],
    summaryFr: 'Trop de vocabulaire d\'un coup ! Va expliquer tes symptômes au pharmacien.',
    steps: [
      { id: 'goto', objectiveFr: 'Va à la Pharmacie du Port', completion: { event: 'location', location: 'pharmacy' }, waypoint: 'pharmacy', practice: [] },
      { id: 'symptoms', objectiveFr: 'Décris tes symptômes au Docteur Lamine', completion: { event: 'intent', npc: 'lamine', intent: 'symptoms' }, waypoint: 'lamine', practice: ['symptoms'] },
      { id: 'buy', objectiveFr: 'Achète le médicament conseillé', completion: { event: 'buy', npc: 'lamine', item: 'paracetamol', qty: 1 }, waypoint: 'lamine', practice: ['order', 'pay'], successLine: 'advice' },
    ],
    rewards: { xp: 160, money: 0, words: ['ras', 'wjaa', 'dwa', 'tbib', 'marid'], friendship: { lamine: 10 }, items: [] },
    unlocks: [],
  },
  {
    id: 'chat_mimi', titleFr: 'Où est passée Mimi ?', type: 'side', level: 'A2', giver: 'fatiha', requires: ['le_marche'],
    summaryFr: 'Mimi, la chatte aux petites lunettes de Khalti Fatiha, a encore disparu.',
    steps: [
      { id: 'ask', objectiveFr: 'Demande à El Hadj Moussa (au café) s\'il a vu la chatte', completion: { event: 'intent', npc: 'moussa', intent: 'ask_direction' }, waypoint: 'moussa', practice: ['ask_direction'], successLine: 'seen_cat' },
      { id: 'buy', objectiveFr: 'Achète des sardines à Ammi Tahar pour l\'appâter', completion: { event: 'buy', npc: 'tahar', item: 'sardines', qty: 1 }, waypoint: 'tahar', practice: ['order', 'haggle'] },
      { id: 'find', objectiveFr: 'Trouve Mimi au jardin (approche-toi et appuie sur E)', completion: { event: 'find', target: 'mimi' }, waypoint: 'mimi', practice: [] },
      { id: 'back', objectiveFr: 'Retourne voir Khalti Fatiha', completion: { event: 'talk', npc: 'fatiha' }, waypoint: 'fatiha', practice: ['thanks'], successLine: 'cat_back' },
    ],
    rewards: { xp: 180, money: 300, words: ['qatt', 'hout', 'jnina', 'shuft', 'wein'], friendship: { fatiha: 20, moussa: 10, tahar: 5 }, items: [] },
    unlocks: [],
  },
  {
    id: 'taxi_front_de_mer', titleFr: 'Taxi pour le front de mer', type: 'side', level: 'A2', giver: 'kader', requires: ['premier_matin'],
    summaryFr: 'Prends le taxi collectif de Kader jusqu\'au front de mer et fais-toi un ami.',
    steps: [
      { id: 'goto', objectiveFr: 'Va à la station de taxis', completion: { event: 'location', location: 'station' }, waypoint: 'station', practice: [] },
      { id: 'ride', objectiveFr: 'Dis à Kader où tu vas, demande le prix et paie', completion: { event: 'ride', target: 'park' }, waypoint: 'kader', practice: ['destination', 'ask_price', 'pay'] },
      { id: 'friend', objectiveFr: 'Présente-toi à Sofiane au jardin', completion: { event: 'intent', npc: 'sofiane', intent: 'introduce_self' }, waypoint: 'sofiane', practice: ['greet', 'introduce_self', 'football'], successLine: 'friends' },
    ],
    rewards: { xp: 170, money: 0, words: ['taxi', 'bahr', 'nzel', 'hna', 'sahbi'], friendship: { kader: 10, sofiane: 20 }, items: [] },
    unlocks: ['pneu_creve'],
  },
  {
    id: 'pneu_creve', titleFr: 'La Princesse a crevé', type: 'side', level: 'B1', giver: 'kader', requires: ['taxi_front_de_mer'],
    summaryFr: 'Le taxi de Kader a un pneu crevé. Explique le problème au mécanicien.',
    steps: [
      { id: 'goto', objectiveFr: 'Va au Garage Mourad', completion: { event: 'location', location: 'garage' }, waypoint: 'garage', practice: [] },
      { id: 'explain', objectiveFr: 'Explique à Mourad que le pneu du taxi est crevé', completion: { event: 'intent', npc: 'mourad', intent: 'car_problem' }, waypoint: 'mourad', practice: ['car_problem'] },
      { id: 'pay', objectiveFr: 'Paie la réparation', completion: { event: 'buy', npc: 'mourad', item: 'tire_repair', qty: 1 }, waypoint: 'mourad', practice: ['ask_price', 'pay'] },
      { id: 'back', objectiveFr: 'Annonce la bonne nouvelle à Kader', completion: { event: 'talk', npc: 'kader' }, waypoint: 'kader', practice: ['thanks'], successLine: 'fixed' },
    ],
    rewards: { xp: 220, money: 700, words: ['pneu', 'tomobil', 'msalah', 'khadma', 'tsaleh'], friendship: { kader: 20, mourad: 10 }, items: [] },
    unlocks: [],
  },
  {
    id: 'compte_poste', titleFr: 'Ouvrir un compte', type: 'main', level: 'B1', giver: 'zohra', requires: ['puce_telephone'],
    summaryFr: 'Pour recevoir ton salaire, il te faut un compte à la poste. Courage face à l\'administration !',
    steps: [
      { id: 'goto', objectiveFr: 'Va à la Poste', completion: { event: 'location', location: 'post' }, waypoint: 'post', practice: [] },
      { id: 'open', objectiveFr: 'Demande à Madame Zohra d\'ouvrir un compte', completion: { event: 'intent', npc: 'zohra', intent: 'open_account' }, waypoint: 'zohra', practice: ['greet', 'open_account'], successLine: 'papers' },
      { id: 'stamp', objectiveFr: 'Achète un timbre pour envoyer le formulaire', completion: { event: 'buy', npc: 'zohra', item: 'stamp', qty: 1 }, waypoint: 'zohra', practice: ['order', 'pay'], successLine: 'done' },
    ],
    rewards: { xp: 200, money: 1000, words: ['bosta', 'hissab', 'waraqa', 'tabaa', 'idara'], friendship: { zohra: 15 }, items: [{ item: 'account', qty: 1 }] },
    unlocks: [],
  },
  {
    id: 'pain_avant_9h', titleFr: 'Quotidienne : le pain avant 9 h', type: 'daily', level: 'A1', giver: 'salah', requires: ['premier_matin'], timeWindow: [5, 9],
    summaryFr: 'Achète 2 baguettes avant 9 h, quand elles sortent du four.',
    steps: [
      { id: 'buy', objectiveFr: 'Achète 2 baguettes chez Ammi Salah avant 9 h', completion: { event: 'buy', npc: 'salah', item: 'baguette', qty: 2 }, waypoint: 'salah', practice: ['order'] },
    ],
    rewards: { xp: 40, money: 0, words: [], friendship: { salah: 5 }, items: [{ item: 'croissant', qty: 1 }] },
    unlocks: [],
  },
  {
    id: 'commande_sans_aide', titleFr: 'Défi : commande sans aide', type: 'challenge', level: 'A2', giver: 'yacine', requires: ['premier_matin'],
    summaryFr: 'Commande un café à Yacine sans utiliser l\'aide ni le clavier.',
    steps: [
      { id: 'order', objectiveFr: 'Commande et paie un café au Café El Bahdja, sans aide', completion: { event: 'buy', npc: 'yacine', item: 'coffee_cup', qty: 1 }, waypoint: 'yacine', practice: ['greet', 'order', 'pay'] },
    ],
    rewards: { xp: 120, money: 0, words: [], friendship: { yacine: 15 }, items: [] },
    unlocks: [],
  },
];

export const QUEST_BY_ID: Record<string, Quest> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
