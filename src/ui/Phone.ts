/**
 * Téléphone (P) : messages des PNJ, carnet de vocabulaire (SRS), révision par
 * cartes, notes culturelles, progression (compétences, badges, stats),
 * mode photo et paramètres complets.
 */
import { Modal } from './Modal';
import { h, clear } from './dom';
import { getState, setState, defaultSettings, type Settings } from '../state/store';
import { getPack, PACKS } from '../language/registry';
import { dueWords, learnWord } from '../state/progression';
import { tts } from '../speech/Tts';
import { llm } from '../ai/LlmClient';
import { arDisplay } from '../language/display';

type Tab = 'messages' | 'carnet' | 'revision' | 'culture' | 'progres' | 'reglages';

export interface PhoneHooks { onPhoto(): void; onLangChange(): void; onSave(): void; onQuitToTitle(): void }

export class Phone {
  modal: Modal;
  private tab: Tab = 'messages';
  private card: { id: string; revealed: boolean } | null = null;

  constructor(parent: HTMLElement, private hooks: PhoneHooks) {
    this.modal = new Modal(parent, 'Téléphone', 'التيليفون');
  }

  open(tab?: Tab): void {
    if (tab) this.tab = tab;
    this.render();
    this.modal.open();
    // messages lus
    setState((s) => ({ messages: s.messages.map((m) => ({ ...m, read: true })) }));
  }

  private render(): void {
    const unread = getState().messages.filter((m) => !m.read).length;
    const due = dueWords(50).length;
    this.modal.setTabs([
      { id: 'messages', label: `💬 Messages${unread ? ` (${unread})` : ''}` },
      { id: 'carnet', label: '📒 Carnet' },
      { id: 'revision', label: `🃏 Révision${due ? ` (${due})` : ''}` },
      { id: 'culture', label: '🕌 Culture' },
      { id: 'progres', label: '📈 Progrès' },
      { id: 'reglages', label: '⚙️ Réglages' },
    ], this.tab, (id) => { this.tab = id as Tab; this.card = null; this.render(); });
    const b = this.modal.body;
    switch (this.tab) {
      case 'messages': this.messages(b); break;
      case 'carnet': this.carnet(b); break;
      case 'revision': this.revision(b); break;
      case 'culture': this.culture(b); break;
      case 'progres': this.progres(b); break;
      case 'reglages': this.reglages(b); break;
    }
  }

  private messages(b: HTMLElement): void {
    const s = getState();
    clear(b,
      h('div', { style: 'display:flex;gap:8px;margin-bottom:12px' },
        h('button', { class: 'btn small teal', onclick: () => { this.modal.close(); this.hooks.onPhoto(); } }, '📷 Mode photo (F2)'),
        h('button', { class: 'btn small', onclick: () => this.hooks.onSave() }, '💾 Sauvegarder'),
        h('button', { class: 'btn small ghost', onclick: () => { this.modal.close(); this.hooks.onQuitToTitle(); } }, '🏠 Écran titre')),
      s.messages.length ? null : h('p', {}, 'Pas encore de messages. Achète une puce chez Rachid !'),
      ...s.messages.map((m) => h('div', { class: `msg${m.read ? '' : ' unread'}` },
        h('div', { class: 'from' }, m.from),
        h('div', { class: 'ar' }, arDisplay(m)),
        s.settings.showTranslit ? h('div', { class: 'tr' }, m.tr) : null,
        s.settings.helpLevel !== 'immersion' ? h('div', { class: 'fr' }, m.fr) : null,
        h('button', { class: 'btn small ghost', style: 'margin-top:4px', onclick: () => void tts.speak(m.ar) }, '🔊 Écouter'))));
  }

  private carnet(b: HTMLElement): void {
    const s = getState();
    const pack = getPack();
    const known = pack.vocab.filter((v) => v.id in s.vocab);
    const themes = [...new Set(known.map((v) => v.theme))];
    clear(b,
      h('p', { class: 'fr' }, `${known.length} mots appris sur ${pack.vocab.length}. Les mots entendus et dits s'ajoutent automatiquement. Les cases dorées indiquent la boîte de révision (Leitner).`),
      ...themes.map((th) => h('div', {},
        h('h3', { style: 'color:var(--gold);margin:14px 0 4px;text-transform:capitalize' }, th),
        ...known.filter((v) => v.theme === th).map((v) => {
          const c = s.vocab[v.id];
          return h('div', { class: 'vocab-row' },
            h('span', { class: 'ar' }, arDisplay({ ar: v.arVoc ?? v.ar, tr: v.tr })),
            h('span', { class: 'tr' }, v.tr),
            h('span', { class: 'fr' }, v.fr, v.note ? h('small', { style: 'display:block;opacity:.7' }, v.note) : null),
            h('span', { style: 'display:flex;gap:6px;align-items:center' },
              h('span', { class: 'box' }, ...[1, 2, 3, 4, 5].map((i) => h('i', { class: c.box >= i ? 'on' : '' }))),
              h('button', { class: 'btn small ghost', onclick: () => void tts.speak(v.ar) }, '🔊')));
        }))));
  }

  private revision(b: HTMLElement): void {
    const pack = getPack();
    const due = dueWords(50);
    if (!this.card && due.length) this.card = { id: due[0], revealed: false };
    if (!this.card) {
      clear(b, h('div', { class: 'flash' }, h('h3', {}, '✨ Rien à réviser pour l\'instant'), h('p', { class: 'fr' }, 'Les mots reviennent selon la répétition espacée. Les PNJ les réutiliseront aussi dans leurs phrases.')));
      return;
    }
    const v = pack.vocab.find((x) => x.id === this.card!.id);
    if (!v) { this.card = null; this.revision(b); return; }
    const answer = (ok: boolean) => { learnWord(v.id, ok, true); this.card = null; this.render(); };
    clear(b, h('div', { class: 'flash' },
      h('div', { class: 'fr', style: 'margin-bottom:10px' }, `${due.length} carte(s) à réviser`),
      h('div', { class: 'ar' }, arDisplay({ ar: v.arVoc ?? v.ar, tr: v.tr })),
      h('button', { class: 'btn small ghost', style: 'margin:8px', onclick: () => void tts.speak(v.ar) }, '🔊 Écouter'),
      this.card.revealed
        ? h('div', {}, h('div', { class: 'tr', style: 'font-size:1.3em' }, v.tr), h('div', { class: 'fr', style: 'font-size:1.2em;margin:6px 0 16px' }, v.fr),
          h('div', { style: 'display:flex;gap:10px;justify-content:center' },
            h('button', { class: 'btn terra', onclick: () => answer(false) }, '😅 À revoir'),
            h('button', { class: 'btn gold', onclick: () => answer(true) }, '✅ Je savais')))
        : h('button', { class: 'btn teal', style: 'margin-top:12px', onclick: () => { this.card!.revealed = true; this.render(); } }, 'Retourner la carte')));
  }

  private culture(b: HTMLElement): void {
    const pack = getPack();
    clear(b, ...pack.culture.map((c) => h('div', { class: 'quest' },
      h('h3', {}, c.title),
      h('p', { class: 'fr', style: 'color:var(--cream)' }, c.body),
      ...c.examples.map((e) => h('div', { style: 'padding:4px 0' }, h('span', { class: 'ar', style: 'font-size:1.2em' }, arDisplay(e)), ' — ', h('span', { class: 'tr' }, e.tr), ' — ', h('span', { class: 'fr' }, e.fr))))));
  }

  private progres(b: HTMLElement): void {
    const s = getState();
    const sk = s.skills;
    const skill = (label: string, v: number) => h('div', { class: 'skill' }, h('div', {}, `${label} — ${Math.round(v)}`), h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, v)}%` })));
    const stat = (label: string, v: string | number) => h('div', { class: 'stat' }, h('b', {}, String(v)), label);
    clear(b,
      h('div', { class: 'stats' },
        stat('Niveau', s.level), stat('Niveau CECRL', s.cefr), stat('Mots appris', Object.keys(s.vocab).length), stat('Quêtes terminées', s.quests.completed.length),
        stat('Conversations', s.stats.conversations), stat('Réponses parfaites', s.stats.perfectReplies), stat('Meilleur combo', s.bestCombo), stat('Série (jours)', s.streak.count)),
      h('h3', { style: 'color:var(--gold)' }, 'Compétences'),
      skill('Compréhension orale', sk.listening), skill('Expression orale', sk.speaking), skill('Vocabulaire', sk.vocabulary), skill('Prononciation', sk.pronunciation),
      h('h3', { style: 'color:var(--gold)' }, 'Badges'),
      s.badges.length ? h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, ...s.badges.map((x) => h('span', { class: 'badge', style: 'font-size:.9em;padding:4px 12px' }, `🏅 ${x}`))) : h('p', { class: 'fr' }, 'Aucun badge pour l\'instant.'),
      h('h3', { style: 'color:var(--gold)' }, 'Amitiés'),
      h('div', { class: 'fr' }, Object.entries(s.friendship).map(([k, v]) => `${k} : ${v}`).join(' · ') || '—'));
  }

  private reglages(b: HTMLElement): void {
    const s = getState().settings;
    const set = <K extends keyof Settings>(k: K, v: Settings[K]) => { setState((st) => ({ settings: { ...st.settings, [k]: v } })); if (k === 'textScale') document.documentElement.style.setProperty('--scale', String(v)); if (k === 'colorblind') document.body.classList.toggle('colorblind', !!v); };
    const row = (label: string, sub: string, control: HTMLElement) => h('div', { class: 'setting' }, h('label', {}, label, h('small', {}, sub)), control);
    const toggle = (k: keyof Settings) => { const el = h('input', { type: 'checkbox' }); el.checked = !!s[k]; el.addEventListener('change', () => set(k, el.checked as never)); return el; };
    const range = (k: keyof Settings, min: number, max: number, step: number) => { const el = h('input', { type: 'range', min, max, step }); el.value = String(s[k]); el.addEventListener('input', () => set(k, parseFloat(el.value) as never)); return el; };
    const select = <K extends keyof Settings>(k: K, opts: [string, string][]) => { const el = h('select', {}, ...opts.map(([v, l]) => h('option', { value: v }, l))); el.value = String(s[k]); el.addEventListener('change', () => set(k, el.value as never)); return el; };
    const langSel = h('select', {}, ...PACKS.map((p) => h('option', { value: p.id }, `${p.label} — ${p.labelNative}`)));
    langSel.value = getState().lang;
    langSel.addEventListener('change', () => { setState({ lang: langSel.value }); this.hooks.onLangChange(); });
    clear(b,
      h('h3', { style: 'color:var(--gold)' }, 'Langue et aide'),
      row('Langue cible', 'Change la langue de tous les PNJ, panneaux et menus.', langSel),
      row('Niveau d\'aide', 'Complète : arabe + translittération + français. Partielle : traduction à la demande. Immersion : arabe seul.', select('helpLevel', [['full', 'Complète'], ['partial', 'Partielle'], ['immersion', 'Immersion']])),
      row('Translittération', 'Arabizi (darija) ou translittération savante (MSA).', toggle('showTranslit')),
      row('Traduction française', '', toggle('showTranslation')),
      row('Harakat (voyelles)', 'Voyelles courtes pour bien lire (en darija, ajoutées d\'après la prononciation). Recommandé aux débutants.', toggle('showHarakat')),
      row('Utiliser le cerveau IA (Claude)', llm.status.llm ? 'Serveur détecté : PNJ improvisés.' : 'Aucun serveur IA détecté : répliques scriptées hors-ligne.', toggle('useLlm')),
      h('h3', { style: 'color:var(--gold)' }, 'Voix et micro'),
      row('Vitesse de la voix', '', range('ttsRate', 0.6, 1.3, 0.05)),
      row('Sensibilité du micro', '', range('micSensitivity', 0, 1, 0.05)),
      row('Reconnaissance vocale', llm.status.stt ? 'Whisper disponible sur le serveur.' : 'Whisper indisponible : Web Speech du navigateur.', select('sttEngine', [['auto', 'Automatique'], ['webspeech', 'Navigateur (Web Speech)'], ['whisper', 'Serveur (Whisper)']])),
      h('h3', { style: 'color:var(--gold)' }, 'Audio'),
      row('Musique', '', range('musicVolume', 0, 1, 0.05)), row('Effets', '', range('sfxVolume', 0, 1, 0.05)), row('Voix', '', range('voiceVolume', 0, 1, 0.05)), row('Ambiance', '', range('ambienceVolume', 0, 1, 0.05)),
      row('Appel à la prière lointain', 'Désactivé par défaut. Nécessite un fichier fourni (voir README).', toggle('adhan')),
      row('Fréquence des interpellations', 'Les passants qui te parlent spontanément.', range('ambientFrequency', 0, 1, 0.05)),
      h('h3', { style: 'color:var(--gold)' }, 'Affichage et contrôles'),
      row('Qualité graphique', 'Auto : détection + ajustement si les FPS chutent.', select('quality', [['auto', 'Auto'], ['low', 'Basse'], ['medium', 'Moyenne'], ['ultra', 'Ultra']])),
      row('Taille du texte', '', range('textScale', 0.8, 1.5, 0.05)),
      row('Mode daltonien', 'Couleurs de retour adaptées.', toggle('colorblind')),
      row('Sensibilité souris', '', range('mouseSensitivity', 0.3, 2.5, 0.05)),
      row('Inverser l\'axe vertical', '', toggle('invertY')),
      row('Vitesse du temps', 'Minutes de jeu par seconde réelle.', range('timeScale', 0, 4, 0.25)),
      h('div', { style: 'margin-top:14px' }, h('button', { class: 'btn small ghost', onclick: () => { setState({ settings: { ...defaultSettings } }); this.render(); } }, 'Réinitialiser les réglages')));
  }
}
