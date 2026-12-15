/**
 * Moteur : renderer, scène, caméra, boucle de jeu, qualité adaptative.
 * Les systèmes (monde, IA, UI…) s'enregistrent via addSystem() et reçoivent update(dt).
 */
import * as THREE from 'three';
import { Input } from './Input';
import { PostFX } from './PostFX';
import { PROFILES, detectQuality, FpsMonitor, type QualityProfile } from './Quality';
import { getState, setState, store } from '../state/store';
import { physics } from './Physics';

export interface System { update(dt: number, elapsed: number): void }

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  input: Input;
  postfx: PostFX;
  profile: QualityProfile;
  fps = new FpsMonitor();
  private systems: System[] = [];
  private lateSystems: System[] = [];
  private clock = new THREE.Clock();
  private elapsed = 0;
  paused = false;
  /** Multiplicateur de temps (ralenti stylé lors d'une réussite de quête). */
  timeScale = 1;
  private slowmoUntil = 0;
  private qualityListeners: ((p: QualityProfile) => void)[] = [];
  private autoQuality = true;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.id = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1200);
    this.camera.position.set(0, 3, 6);
    this.input = new Input(this.renderer.domElement);
    this.postfx = new PostFX(this.renderer, this.scene, this.camera);

    const pref = getState().settings.quality;
    this.autoQuality = pref === 'auto';
    this.profile = PROFILES[pref === 'auto' ? detectQuality(this.renderer) : pref];
    this.applyProfile();

    window.addEventListener('resize', () => this.resize());
    this.resize();

    // changement de préférence de qualité depuis les paramètres
    let lastQ = pref;
    store.subscribe((s) => {
      if (s.settings.quality !== lastQ) {
        lastQ = s.settings.quality;
        this.autoQuality = lastQ === 'auto';
        this.setProfile(lastQ === 'auto' ? detectQuality(this.renderer) : lastQ);
      }
    });
  }

  onQualityChange(fn: (p: QualityProfile) => void): void { this.qualityListeners.push(fn); fn(this.profile); }

  setProfile(name: QualityProfile['name']): void {
    this.profile = PROFILES[name];
    this.applyProfile();
    this.fps.reset();
  }

  private applyProfile(): void {
    this.renderer.setPixelRatio(this.profile.pixelRatio);
    this.renderer.shadowMap.enabled = this.profile.shadows;
    this.postfx.apply(this.profile);
    this.camera.far = this.profile.drawDistance + 200;
    this.camera.updateProjectionMatrix();
    this.resize();
    this.qualityListeners.forEach((fn) => fn(this.profile));
  }

  resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.postfx.setSize(w, h);
  }

  addSystem(s: System, late = false): void { (late ? this.lateSystems : this.systems).push(s); }

  slowMotion(seconds: number, scale = 0.35): void {
    this.timeScale = scale;
    this.slowmoUntil = performance.now() + seconds * 1000;
  }

  start(): void {
    this.clock.start();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private frame(): void {
    const rawDt = Math.min(this.clock.getDelta(), 0.1);
    if (this.slowmoUntil && performance.now() > this.slowmoUntil) { this.timeScale = 1; this.slowmoUntil = 0; }
    const dt = this.paused ? 0 : rawDt * this.timeScale;
    this.elapsed += dt;
    this.input.pollGamepad();

    if (!this.paused) physics.step(dt);
    for (const s of this.systems) s.update(dt, this.elapsed);
    for (const s of this.lateSystems) s.update(dt, this.elapsed);

    if (this.profile.postfx && this.postfx.enabled) this.postfx.render(rawDt);
    else this.renderer.render(this.scene, this.camera);

    this.input.endFrame();
    this.fps.update(rawDt);
    if (this.autoQuality && this.fps.shouldDowngrade() && this.profile.name !== 'low') {
      const next = this.profile.name === 'ultra' ? 'medium' : 'low';
      console.info(`[qualité] ${Math.round(this.fps.fps)} FPS → passage en ${next}`);
      this.setProfile(next);
    }
  }

  /** Avance l'horloge de jeu (minutes). */
  advanceClock(minutes: number): void { setState((s) => ({ clock: s.clock + minutes })); }
}
