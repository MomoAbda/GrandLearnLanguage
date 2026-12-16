/**
 * Tableau de progrès : où j'en suis, ce que je fais chaque jour, ce qu'il reste
 * à travailler. Affiché dans Réviser (onglet Progrès) et dans le téléphone.
 * Graphiques simples à une seule teinte (barres), avec infobulle au survol ou
 * au toucher et les chiffres disponibles en tableau.
 */
import { h } from './dom';
import { getState, XP_PER_LEVEL, type Cefr } from '../state/store';
import { getPack } from '../language/registry';
import { dueWords, todayKey } from '../state/progression';
import { LETTERS } from '../language/alphabet';

const THEMES: Record<string, string> = {
  greetings: 'Salutations', politeness: 'Politesse', shopping: 'Achats', food: 'Nourriture', numbers: 'Nombres', directions: 'Directions',
  time: 'Temps et heure', family: 'Famille', health: 'Santé', admin: 'Démarches', work: 'Travail', transport: 'Transports', opinions: 'Opinions', places: 'Lieux',
};
const BADGES: Record<string, string> = {
  first_quest: 'Premier pas dans la Casbah', five_quests: 'Enfant du quartier', no_help: 'Sans les petites roues', sociable: 'Sociable', papillon: 'Papillon social',
  streak7: 'Une semaine en ville', study5: 'Élève assidu·e', alphabet: 'Alphabet maîtrisé', oral90: 'Accent du quartier', grammar: 'Grammairien·ne du quartier', bilingue: 'Bilingue',
};
/** Premier niveau de jeu de chaque palier CECRL (même règle que la progression). */
const CEFR_START: [Cefr, number][] = [['A1', 1], ['A2', 4], ['B1', 7], ['B2', 11], ['C1', 16]];
const DAYS = ['di', 'lu', 'ma', 'me', 'je', 've', 'sa'];

const cumXp = (level: number) => { let x = 0; for (let l = 1; l < level; l++) x += XP_PER_LEVEL(l); return x; };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Barre horizontale à une teinte, valeur lisible à droite (texte en encre, jamais en couleur). */
function hbar(label: string, value: number, max: number, text: string, cls = ''): HTMLElement {
  return h('div', { class: 'dash-hbar', title: `${label} : ${text}` },
    h('span', { class: 'lbl' }, label),
    h('span', { class: 'track' }, h('i', { class: cls, style: `width:${max ? Math.max(value > 0 ? 3 : 0, (value / max) * 100) : 0}%` })),
    h('span', { class: 'val' }, text));
}

function tile(value: string | number, label: string, sub?: string): HTMLElement {
  return h('div', { class: 'dash-tile' }, h('b', {}, String(value)), h('span', {}, label), sub ? h('small', {}, sub) : null);
}

/** Histogramme des 14 derniers jours (XP gagnés), infobulle au survol / toucher. */
function activityChart(): HTMLElement {
  const act = getState().activity;
  const days: { key: string; label: string; xp: number; reviews: number; talk: number; today: boolean }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    const k = todayKey(d);
    const a = act[k] ?? { xp: 0, reviews: 0, talk: 0 };
    days.push({ key: k, label: i === 0 ? 'auj.' : DAYS[d.getDay()], ...a, today: i === 0 });
  }
  const max = Math.max(20, ...days.map((d) => d.xp));
  const tip = h('div', { class: 'dash-tip hidden' });
  const fmt = (d: typeof days[number]) => `${d.key.slice(8)}/${d.key.slice(5, 7)} : ${d.xp} XP · ${d.reviews} exercice(s) · ${Math.round(d.talk / 60)} min de parole`;
  const plot = h('div', { class: 'dash-plot' }, ...days.map((d) => {
    const col = h('div', { class: `dash-col${d.today ? ' today' : ''}`, tabindex: 0, 'aria-label': fmt(d) },
      h('div', { class: 'bar-area' }, h('i', { style: `height:${d.xp ? Math.max(4, (d.xp / max) * 100) : 0}%` })),
      h('small', {}, d.label));
    const show = () => { tip.textContent = fmt(d); tip.classList.remove('hidden'); col.classList.add('hover'); };
    const hide = () => { tip.classList.add('hidden'); col.classList.remove('hover'); };
    col.addEventListener('pointerenter', show);
    col.addEventListener('pointerleave', hide);
    col.addEventListener('focus', show);
    col.addEventListener('blur', hide);
    col.addEventListener('click', show);
    return col;
  }));
  const total = days.reduce((a, d) => a + d.xp, 0);
  const active = days.filter((d) => d.xp > 0 || d.reviews > 0).length;
  const table = h('details', { class: 'dash-table' }, h('summary', {}, 'Voir les chiffres'),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Jour'), h('th', {}, 'XP'), h('th', {}, 'Exercices'), h('th', {}, 'Parole (min)'))),
      h('tbody', {}, ...days.slice().reverse().map((d) => h('tr', {}, h('td', {}, `${d.key.slice(8)}/${d.key.slice(5, 7)}`), h('td', {}, String(d.xp)), h('td', {}, String(d.reviews)), h('td', {}, String(Math.round(d.talk / 60))))))));
  return h('div', { class: 'dash-card wide' },
    h('h4', {}, '📅 Mes 14 derniers jours'),
    h('div', { class: 'fr dash-sub' }, `${total} XP gagnés, ${active} jour(s) actif(s) sur 14. Survole ou touche une barre pour le détail.`),
    h('div', { class: 'dash-chart' }, h('div', { class: 'dash-y' }, h('small', {}, `${max} XP`), h('small', {}, '0')), plot),
    tip, table);
}

/** Conseil personnalisé : le point le plus faible du moment. */
function advice(): string {
  const s = getState();
  const st = s.study;
  const due = dueWords(50).length;
  const known = Object.keys(s.vocab).length;
  if (st.letters.length < 10 && known < 15) return 'Commence par l\'alphabet (onglet أ ب ت) : savoir lire les lettres rend tout le reste plus facile.';
  if (due >= 8) return `Tu as ${due} mots à revoir : une révision du jour de 2 minutes, et ils resteront en mémoire.`;
  if (st.grammar.length < 3) return 'Fais les premières fiches de grammaire (pronoms, présent, « avoir ») : tu construiras tes propres phrases.';
  if (st.oralCount < 5 || s.skills.pronunciation < 15) return 'Entraîne ta prononciation dans l\'onglet 🎙 Répéter, puis parle aux habitants.';
  if (st.dictTotal < 5) return 'Essaie la dictée : écrire ce qu\'on entend muscle la compréhension.';
  if (st.cmpTotal < 10 && known >= 20) return 'Ouvre le comparateur (⚖️ Comparer) : tu verras ce qui change entre la rue et les journaux.';
  if (s.stats.conversations < 15) return 'Le plus efficace reste de parler : va voir les marchands et les passants, chaque échange compte.';
  return 'Tout est équilibré, bravo ! Essaie le mode « Immersion » (réglages) pour te passer de traduction.';
}

export function renderDashboard(): HTMLElement {
  const s = getState();
  const st = s.study;
  const pack = getPack();
  const cards = Object.values(s.vocab);
  const known = cards.length;
  const mastered = cards.filter((c) => c.box >= 4).length;
  const due = dueWords(500).length;
  const talkMin = Math.round(Object.values(s.activity).reduce((a, d) => a + d.talk, 0) / 60);

  // vers le palier CECRL suivant
  const idx = CEFR_START.findIndex(([c]) => c === s.cefr);
  const next = CEFR_START[idx + 1];
  const start = CEFR_START[Math.max(0, idx)][1];
  const have = cumXp(s.level) + s.xp - cumXp(start);
  const need = next ? cumXp(next[1]) - cumXp(start) : 1;
  const cefrPct = next ? Math.min(100, pct(have, need)) : 100;

  // mémoire : répartition des mots dans les boîtes de Leitner
  const boxes = [1, 2, 3, 4, 5].map((b) => cards.filter((c) => Math.max(1, c.box) === b).length);
  const boxMax = Math.max(1, ...boxes);
  const BOX_LBL = ['Boîte 1 · fragile', 'Boîte 2', 'Boîte 3', 'Boîte 4', 'Boîte 5 · acquis'];

  // vocabulaire par thème
  const themes = [...new Set(pack.vocab.map((v) => v.theme))].map((th) => {
    const all = pack.vocab.filter((v) => v.theme === th);
    return { th, n: all.filter((v) => v.id in s.vocab).length, total: all.length };
  }).sort((a, b) => b.n / b.total - a.n / a.total);

  const sk = s.skills;

  return h('div', { class: 'dash' },
    h('div', { class: 'dash-tiles' },
      tile(`${known}`, 'mots appris', `sur ${pack.vocab.length}`),
      tile(mastered, 'mots acquis', 'boîte 4 ou 5'),
      tile(due, 'à revoir', due ? 'aujourd\'hui' : 'tout est à jour'),
      tile(`🔥 ${s.streak.count}`, 'jours de suite'),
      tile(`${talkMin} min`, 'de parole', 'micro maintenu'),
      tile(s.cefr, 'niveau CECRL', `niveau de jeu ${s.level}`)),
    h('div', { class: 'dash-advice' }, '🧭 ', h('b', {}, 'Conseil : '), advice()),
    h('div', { class: 'dash-card wide' },
      h('h4', {}, next ? `🎓 Vers le niveau ${next[0]}` : '🎓 Niveau maximal atteint'),
      h('div', { class: 'dash-cefr' }, h('span', {}, s.cefr), h('span', { class: 'track' }, h('i', { style: `width:${cefrPct}%` })), h('span', {}, next ? next[0] : '★')),
      h('div', { class: 'fr dash-sub' }, next ? `${cefrPct} % — encore ${Math.max(0, need - have)} XP. Les habitants parleront un peu plus vite et plus riche.` : 'Tu comprends presque tout le quartier !')),
    activityChart(),
    h('div', { class: 'dash-grid' },
      h('div', { class: 'dash-card' },
        h('h4', {}, '🧠 Mémoire des mots'),
        h('div', { class: 'fr dash-sub' }, 'Chaque bonne réponse fait monter un mot d\'une boîte ; un oubli le renvoie en boîte 1.'),
        ...boxes.map((n, i) => hbar(BOX_LBL[i], n, boxMax, `${n} mot${n > 1 ? 's' : ''}`, `seq${i + 1}`))),
      h('div', { class: 'dash-card' },
        h('h4', {}, '🎯 Compréhension et exercices'),
        hbar('Quiz', st.quizRight, st.quizTotal, st.quizTotal ? `${pct(st.quizRight, st.quizTotal)} % (${st.quizTotal})` : '—'),
        hbar('Dictée', st.dictRight, st.dictTotal, st.dictTotal ? `${pct(st.dictRight, st.dictTotal)} % (${st.dictTotal})` : '—'),
        hbar('Prononciation', st.oralBest, 1, st.oralCount ? `record ${Math.round(st.oralBest * 100)} %` : '—'),
        hbar('Conversations', Math.min(50, s.stats.conversations), 50, `${s.stats.conversations} / objectif 50 · ${s.stats.perfectReplies} parfaites`),
        hbar('Darija ↔ standard', st.cmpRight, st.cmpTotal, st.cmpTotal ? `${pct(st.cmpRight, st.cmpTotal)} % (${st.cmpTotal})` : '—'),
        hbar('Grammaire', st.grammar.length, pack.grammar.length, `${st.grammar.length} / ${pack.grammar.length} fiches`),
        hbar('Alphabet', st.letters.length, LETTERS.length, `${st.letters.length} / ${LETTERS.length} lettres`)),
      h('div', { class: 'dash-card' },
        h('h4', {}, '🗣 Compétences'),
        hbar('Compréhension orale', sk.listening, 100, `${Math.round(sk.listening)} / 100`),
        hbar('Expression orale', sk.speaking, 100, `${Math.round(sk.speaking)} / 100`),
        hbar('Vocabulaire', sk.vocabulary, 100, `${Math.round(sk.vocabulary)} / 100`),
        hbar('Prononciation', sk.pronunciation, 100, `${Math.round(sk.pronunciation)} / 100`)),
      h('div', { class: 'dash-card' },
        h('h4', {}, '📚 Vocabulaire par thème'),
        ...themes.map((x) => hbar(THEMES[x.th] ?? x.th, x.n, x.total, `${x.n} / ${x.total}`)))),
    h('div', { class: 'dash-card wide' },
      h('h4', {}, `🏅 Badges (${s.badges.length})`),
      s.badges.length
        ? h('div', { class: 'dash-badges' }, ...s.badges.map((b) => h('span', { class: 'badge' }, `🏅 ${BADGES[b] ?? b}`)))
        : h('p', { class: 'fr' }, 'Aucun badge pour l\'instant : termine une quête, fais 5 révisions du jour ou parle à 5 passants.'),
      h('div', { class: 'fr dash-sub', style: 'margin-top:8px' }, `Quêtes terminées : ${s.quests.completed.length} · Conversations : ${s.stats.conversations} · Meilleur combo : ×${s.bestCombo}`)));
}
