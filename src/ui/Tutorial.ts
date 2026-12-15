/**
 * Tutoriel intégré, piloté par les événements : chaque bulle disparaît dès que
 * le joueur a fait l'action demandée.
 */
import { h, clear } from './dom';
import { bus } from '../core/EventBus';
import { getState, setState } from '../state/store';

interface Step { id: string; title: string; text: string; until: (resolve: () => void) => () => void }

export class Tutorial {
  private el = h('div', { class: 'tutorial panel zellige-border hidden' });
  private i = 0;
  private off: (() => void) | null = null;
  private steps: Step[];

  constructor(parent: HTMLElement, isTouch: boolean, private moved: () => boolean) {
    parent.append(this.el);
    this.steps = [
      { id: 'move', title: 'Bienvenue à Madina !', text: isTouch ? 'Utilise le joystick pour marcher. Glisse sur l\'écran pour tourner la caméra.' : 'Marche avec ZQSD (ou WASD / flèches). Clique dans le jeu pour orienter la caméra à la souris. Maintiens Maj pour courir.', until: (r) => { const id = setInterval(() => { if (this.moved()) r(); }, 300); return () => clearInterval(id); } },
      { id: 'talk', title: 'Ta voisine t\'attend', text: 'Approche-toi de Khalti Fatiha (le losange doré « ! ») et appuie sur E pour lui parler.', until: (r) => bus.on('dialogue:open', () => r()) },
      { id: 'speak', title: 'Parle à voix haute', text: 'Maintiens Espace (ou le bouton micro) et dis bonjour, puis relâche. Pas de micro ? Écris en arabe ou en arabizi (ex. « salam, ana ismi … »). Clique sur une suggestion pour l\'utiliser comme modèle.', until: (r) => bus.on('dialogue:intent', () => r()) },
      { id: 'help', title: 'Coincé ?', text: 'Le bouton 💡 Aide (touche H) propose la phrase exacte à dire. 🔁 répète, 🐢 répète lentement. Plus tu parles sans aide, plus tu gagnes d\'XP !', until: (r) => { const t = setTimeout(r, 9000); return () => clearTimeout(t); } },
      { id: 'gps', title: 'Suis le GPS', text: 'La ligne dorée au sol et la minimap te guident. M ouvre la carte, J le journal des quêtes, P ton téléphone (carnet de vocabulaire !), L la loupe pour lire les panneaux.', until: (r) => { const t = setTimeout(r, 12000); return () => clearTimeout(t); } },
    ];
  }

  start(): void {
    const done = getState().quests.flags['tutorial:done'];
    if (done) return;
    this.i = 0;
    this.show();
  }

  private show(): void {
    this.off?.();
    const st = this.steps[this.i];
    if (!st) {
      this.el.classList.add('hidden');
      setState((s) => ({ quests: { ...s.quests, flags: { ...s.quests.flags, 'tutorial:done': true } } }));
      return;
    }
    clear(this.el, h('h4', {}, st.title), h('div', {}, st.text), h('button', { class: 'btn small ghost', style: 'margin-top:8px', onclick: () => this.next() }, 'Compris'));
    this.el.classList.remove('hidden');
    this.off = st.until(() => this.next());
  }

  private next(): void { this.i++; this.show(); }
}
