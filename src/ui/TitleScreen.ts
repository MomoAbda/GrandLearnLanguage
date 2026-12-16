/**
 * Écran titre : logo, choix de la langue cible, créateur de personnage avec
 * aperçu 3D en direct (sans visage — seules les lunettes), continuer / nouvelle partie.
 * La ville tourne en arrière-plan (caméra cinématique gérée par main.ts).
 */
import * as THREE from 'three';
import { h, clear } from './dom';
import { PACKS } from '../language/registry';
import { Character, randomAppearance } from '../entities/CharacterBuilder';
import { GLASSES_STYLES, HAIR, HEADWEAR, TOPS, BOTTOMS, type Appearance } from '../data/schemas';
import { rng } from '../world/GeoUtils';
import { getState, setState } from '../state/store';
import { bus } from '../core/EventBus';
import { isTouchDevice, goFullscreen } from './TouchControls';

const touch = isTouchDevice();

const SKINS = ['#f1c9a5', '#e0ac82', '#d49a6a', '#c58c5c', '#b47a4e', '#9c6a43', '#7d5236', '#5c3b28'];
const COLORS = ['#2f5d8a', '#8a2f3d', '#3f7a4e', '#e3d6b8', '#f4f1ea', '#2a2a30', '#c96f4a', '#6b4f8a', '#1f6f8b', '#d9a441', '#b84a6a', '#e23b5a'];
const FRAMES = ['#111111', '#6b3f1f', '#c9a227', '#b0306a', '#1f5fa8', '#e23b5a', '#2e8b57', '#ffffff', '#ff6b00'];
const LENSES = ['#e8f4ff', '#dff7e8', '#fff1d6', '#202830', '#3a2a1a', '#ffe3f0', '#7ae0ff'];

const LABELS: Record<string, string> = {
  round: 'Rondes', square: 'Carrées', aviator: 'Aviateur', sun: 'Solaires', cat: 'Papillon', sport: 'Sport', half: 'Demi-cerclage', heart: 'Cœur', goggles: 'Lunettes d\'aviateur',
  none: 'Aucun', short: 'Courts', curly: 'Bouclés', long: 'Longs', bun: 'Chignon', ponytail: 'Queue-de-cheval',
  cap: 'Casquette', hijab: 'Hijab', chech: 'Chèche', chechia: 'Chéchia', beret: 'Béret', baker_hat: 'Toque', headscarf: 'Foulard', helmet: 'Casque',
  tshirt: 'T-shirt', shirt: 'Chemise', jacket: 'Veste', apron: 'Tablier', blouse: 'Blouse', djellaba: 'Djellaba', gandoura: 'Gandoura', football: 'Maillot', suit: 'Costume', overalls: 'Salopette', school: 'Tablier d\'école', hoodie: 'Sweat',
  pants: 'Pantalon', jeans: 'Jean', skirt: 'Jupe', shorts: 'Short', long_skirt: 'Jupe longue',
};

export class TitleScreen {
  root: HTMLElement;
  private box = h('div', { class: 'title-box' });
  private app: Appearance;
  private name = '';
  private lang = getState().lang;
  private preview?: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; char: Character; raf: number };
  private rand = rng(Date.now() % 100000);

  constructor(parent: HTMLElement, private hasSave: boolean, private onStart: (mode: 'continue' | 'new', profile: { name: string; appearance: Appearance; lang: string }) => void) {
    this.root = h('div', { class: 'title' }, this.box);
    parent.append(this.root);
    this.app = getState().profile.appearance ?? { ...randomAppearance(this.rand), height: 1 };
    this.name = getState().profile.name;
    this.home();
  }

  private home(): void {
    this.stopPreview();
    const langCards = PACKS.map((p) => {
      const b = h('button', { class: `lang-card${p.id === this.lang ? ' on' : ''}`, onclick: () => { this.lang = p.id; bus.emit('sfx', { name: 'click' }); this.home(); } },
        h('span', { class: 'ar' }, p.labelNative), h('b', {}, p.label), h('br'),
        h('small', {}, p.id === 'ar-dz' ? 'Parler comme dans les rues d\'Alger : darija + mots français.' : 'L\'arabe commun à tout le monde arabe, avec harakat.'));
      return b;
    });
    clear(this.box,
      h('div', { class: 'logo' }, 'Madina', h('span', { class: 'ar' }, 'مدينة')),
      h('div', { class: 'tagline' }, 'Vis dans un quartier d\'Alger imaginaire. Parle aux habitants — à voix haute — pour vivre ta vie : pain, marché, taxi, école, amis.'),
      h('div', { style: 'font-weight:800;margin-top:6px' }, 'Langue à apprendre'),
      h('div', { class: 'lang-choice' }, ...langCards),
      h('div', { class: 'title-actions' },
        this.hasSave ? h('button', { class: 'btn gold', onclick: () => this.onStart('continue', { name: this.name, appearance: this.app, lang: this.lang }) }, '▶ Continuer') : null,
        h('button', { class: this.hasSave ? 'btn' : 'btn gold', onclick: () => this.creator() }, this.hasSave ? 'Nouvelle partie' : '▶ Nouvelle partie')),
      touch && 'requestFullscreen' in document.documentElement ? h('button', { class: 'btn small ghost', style: 'align-self:flex-start', onclick: () => void goFullscreen() }, '⛶ Plein écran (conseillé sur téléphone)') : null,
      h('div', { class: 'footer-note' }, touch
        ? 'Sur téléphone : tiens-le à l\'horizontale. Joystick à gauche, glisse à droite pour regarder, bouton 🎙 pour parler (micro : site en https). Sans micro, écris en arabe ou en arabizi. Sur iPhone : Partager → « Sur l\'écran d\'accueil » pour jouer en plein écran.'
        : 'Micro recommandé (Chrome/Edge). Sans micro, tu peux écrire en arabe ou en arabizi. ZQSD/WASD, souris, Espace pour parler, R pour réviser.'),
    );
  }

  private creator(): void {
    const field = (label: string, el: HTMLElement) => h('div', {}, h('label', {}, label), el);
    const sel = <T extends string>(opts: readonly T[], cur: T, on: (v: T) => void) => {
      const s = h('select', {}, ...opts.map((o) => h('option', { value: o }, LABELS[o] ?? o)));
      s.value = cur;
      s.addEventListener('change', () => { on(s.value as T); this.updatePreview(); });
      return s;
    };
    const swatches = (cols: string[], cur: string, on: (c: string) => void) => {
      const wrap = h('div', { class: 'swatches' });
      for (const c of cols) {
        const b = h('button', { class: `swatch${c === cur ? ' on' : ''}`, style: `background:${c}`, onclick: () => { on(c); [...wrap.children].forEach((x) => x.classList.remove('on')); b.classList.add('on'); this.updatePreview(); } });
        wrap.append(b);
      }
      return wrap;
    };
    const nameInput = h('input', { type: 'text', placeholder: 'Ton prénom (ex. Sami, Lina)', maxlength: 20 });
    nameInput.value = this.name;
    const nameError = h('div', { class: 'name-error hidden' }, '⚠ Écris d\'abord ton prénom (en haut) pour commencer.');
    const start = () => {
      if (!this.name) {
        // le champ est souvent hors de vue (panneau défilant) : on y remonte et on le signale clairement
        nameError.classList.remove('hidden');
        nameInput.classList.add('invalid');
        nameInput.placeholder = 'Ton prénom ici 🙂';
        nameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        nameInput.focus({ preventScroll: true });
        bus.emit('sfx', { name: 'fail' });
        return;
      }
      this.onStart('new', { name: this.name, appearance: this.app, lang: this.lang });
    };
    nameInput.addEventListener('input', () => {
      this.name = nameInput.value.trim();
      if (this.name) { nameError.classList.add('hidden'); nameInput.classList.remove('invalid'); }
    });
    nameInput.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') start(); });
    const heightInput = h('input', { type: 'range', min: 0.9, max: 1.1, step: 0.01 });
    heightInput.value = String(this.app.height);
    heightInput.addEventListener('input', () => { this.app.height = parseFloat(heightInput.value); this.updatePreview(); });
    const a = this.app;
    const previewHost = h('div', { class: 'preview', style: 'width:100%;height:300px;border-radius:14px;overflow:hidden;background:radial-gradient(circle at 50% 40%, #3a2f26, #15110d)' });
    clear(this.box,
      h('div', { style: 'display:flex;align-items:center;gap:10px' }, h('button', { class: 'btn small ghost', onclick: () => this.home() }, '← Retour'), h('h2', { style: 'margin:0;color:var(--gold)' }, 'Ton personnage')),
      h('div', { class: 'fr', style: 'font-size:.85em' }, 'À Madina, personne n\'a de visage : chacun s\'exprime avec son corps, sa voix… et ses lunettes !'),
      previewHost,
      h('div', { class: 'creator' },
        field('Prénom', nameInput),
        field('Taille', heightInput),
        field('Silhouette', sel(['slim', 'average', 'stocky'] as const, a.body, (v) => { a.body = v; })),
        field('Peau', swatches(SKINS, a.skin, (c) => { a.skin = c; })),
        field('Cheveux', sel(HAIR, a.hair, (v) => { a.hair = v; })),
        field('Couleur des cheveux', swatches(['#1b1410', '#3d2a1c', '#5a3b22', '#8a6a4a', '#c9a227', '#b7b2aa', '#8a2f3d'], a.hairColor, (c) => { a.hairColor = c; })),
        field('Couvre-chef', sel(HEADWEAR, a.headwear, (v) => { a.headwear = v; })),
        field('Couleur du couvre-chef', swatches(COLORS, a.headwearColor, (c) => { a.headwearColor = c; })),
        field('Haut', sel(TOPS, a.top, (v) => { a.top = v; })),
        field('Couleur du haut', swatches(COLORS, a.topColor, (c) => { a.topColor = c; })),
        field('Bas', sel(BOTTOMS, a.bottom, (v) => { a.bottom = v; })),
        field('Couleur du bas', swatches(COLORS, a.bottomColor, (c) => { a.bottomColor = c; })),
        field('Lunettes (ton seul trait du visage !)', sel(GLASSES_STYLES, a.glasses.style, (v) => { a.glasses.style = v; })),
        field('Monture', swatches(FRAMES, a.glasses.frame, (c) => { a.glasses.frame = c; })),
        field('Verres', swatches(LENSES, a.glasses.lens, (c) => { a.glasses.lens = c; })),
      ),
      h('div', { class: 'title-actions' },
        h('button', { class: 'btn', onclick: () => { this.app = { ...randomAppearance(this.rand), height: 1 }; this.creator(); } }, '🎲 Au hasard'),
        h('button', { class: 'btn gold', onclick: start }, 'Commencer ▶'),
        nameError),
    );
    this.box.style.overflowY = 'auto';
    this.box.style.maxHeight = '92vh';
    this.startPreview(previewHost);
  }

  private startPreview(host: HTMLElement): void {
    this.stopPreview();
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.append(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff1dc', '#3a2a1e', 1.6));
    const key = new THREE.DirectionalLight('#ffe2b8', 2.2);
    key.position.set(2, 4, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#7ac8ff', 1.2);
    rim.position.set(-3, 2, -2);
    scene.add(rim);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 1.25, 4.4);
    camera.lookAt(0, 1.0, 0);
    const char = new Character(this.app, { shadows: false });
    scene.add(char.root);
    const resize = () => {
      const w = host.clientWidth || 400, hh = host.clientHeight || 300;
      renderer.setSize(w, hh, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / hh;
      camera.updateProjectionMatrix();
    };
    resize();
    const clock = new THREE.Clock();
    let t = 0;
    const p = { renderer, scene, camera, char, raf: 0 };
    const loop = () => {
      const dt = clock.getDelta();
      t += dt;
      p.char.root.rotation.y = Math.sin(t * 0.6) * 0.7;
      p.char.update(dt);
      renderer.render(scene, camera);
      p.raf = requestAnimationFrame(loop);
    };
    this.preview = p;
    loop();
    // petit salut pour montrer l'expressivité sans visage
    setTimeout(() => { p.char.playOnce('wave'); p.char.setEmotion('happy'); }, 500);
  }

  private updatePreview(): void {
    const p = this.preview;
    if (!p) return;
    p.scene.remove(p.char.root);
    p.char = new Character(this.app, { shadows: false });
    p.scene.add(p.char.root);
    p.char.setEmotion('happy', false);
  }

  private stopPreview(): void {
    if (!this.preview) return;
    cancelAnimationFrame(this.preview.raf);
    this.preview.renderer.dispose();
    this.preview.renderer.forceContextLoss();
    this.preview.renderer.domElement.remove();
    this.preview = undefined;
  }

  hide(): void { this.stopPreview(); this.root.remove(); }
}

export function applyProfile(name: string, appearance: Appearance, lang: string): void {
  setState({ profile: { name, appearance }, lang });
}
