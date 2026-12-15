/**
 * Cycle jour/nuit : ciel atmosphérique (Sky shader), soleil et lune, étoiles,
 * brouillard teinté, lampadaires qui s'allument, fenêtres éclairées (emissive).
 * Ombres : une lumière directionnelle dont la caméra d'ombre suit le joueur,
 * avec accrochage au texel pour éviter le scintillement.
 * Éclairage d'environnement (IBL) : le ciel courant est pré-filtré (PMREM) et
 * sert de lumière ambiante et de reflets aux matériaux PBR ; il est régénéré
 * quand l'heure de jeu avance d'un quart d'heure.
 */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { MAT, nightUniform } from './Materials';
import { getState, setState, gameHour } from '../state/store';
import { bus } from '../core/EventBus';
import type { QualityProfile } from '../core/Quality';

const C = (h: string) => new THREE.Color(h);

/** Palette du ciel et de la lumière selon l'heure (interpolée). */
const KEYS: { h: number; sun: THREE.Color; amb: THREE.Color; ground: THREE.Color; fog: THREE.Color; sunI: number; ambI: number }[] = [
  { h: 0, sun: C('#8fa4dc'), amb: C('#5a6aa8'), ground: C('#3a3446'), fog: C('#1c2440'), sunI: 0.7, ambI: 1.0 },
  { h: 5.5, sun: C('#ff9a6a'), amb: C('#6a6a9a'), ground: C('#4a3a3a'), fog: C('#6a5a70'), sunI: 0.8, ambI: 0.8 },
  { h: 7.5, sun: C('#ffd9a8'), amb: C('#a8c4e0'), ground: C('#a08a6a'), fog: C('#d8c8b0'), sunI: 2.4, ambI: 0.75 },
  { h: 13, sun: C('#fff6e8'), amb: C('#b8d6f0'), ground: C('#b8a080'), fog: C('#cfe0ea'), sunI: 3.0, ambI: 0.85 },
  { h: 18, sun: C('#ffb070'), amb: C('#c0a8c0'), ground: C('#a07a5a'), fog: C('#e8b890'), sunI: 2.0, ambI: 0.7 },
  { h: 19.8, sun: C('#ff6a4a'), amb: C('#7a6a9a'), ground: C('#4a3a3a'), fog: C('#7a5a7a'), sunI: 0.9, ambI: 0.8 },
  { h: 21.5, sun: C('#8fa4dc'), amb: C('#5a6aa8'), ground: C('#3a3446'), fog: C('#1c2440'), sunI: 0.7, ambI: 1.0 },
  { h: 24, sun: C('#8fa4dc'), amb: C('#5a6aa8'), ground: C('#3a3446'), fog: C('#1c2440'), sunI: 0.7, ambI: 1.0 },
];

export class DayNight {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  sky: Sky;
  stars: THREE.Points;
  night = 0;
  private lampLights: THREE.PointLight[] = [];
  private lastHour = -1;
  private sunDir = new THREE.Vector3();
  private target = new THREE.Vector3();
  private shadowSize = 70;
  private lighthouse?: THREE.Mesh;
  private pmrem?: THREE.PMREMGenerator;
  private envScene = new THREE.Scene();
  private envRT?: THREE.WebGLRenderTarget;
  private envHour = -99;
  private envIndoors = false;

  constructor(private scene: THREE.Scene, private lampHeads: THREE.Vector3[]) {
    this.sky = new Sky();
    this.sky.scale.setScalar(4000);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 4; u.rayleigh.value = 1.4; u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.85;
    scene.add(this.sky);
    // copie du ciel (matériau partagé) pour générer la carte d'environnement
    const envSky = new THREE.Mesh(this.sky.geometry, this.sky.material);
    envSky.scale.setScalar(50);
    this.envScene.add(envSky);

    this.hemi = new THREE.HemisphereLight('#b8d6f0', '#b8a080', 0.8);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff6e8', 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    const cam = this.sun.shadow.camera;
    cam.near = 1; cam.far = 400;
    scene.add(this.sun, this.sun.target);

    // étoiles
    const n = 1500;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection();
      v.y = Math.abs(v.y) * 0.9 + 0.1;
      v.normalize().multiplyScalar(1500);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    scene.add(this.stars);

    scene.fog = new THREE.Fog('#cfe0ea', 80, 420);
    this.lighthouse = scene.getObjectByName('lighthouse-lamp') as THREE.Mesh | undefined;
  }

  applyQuality(p: QualityProfile): void {
    this.sun.castShadow = p.shadows;
    this.sun.shadow.mapSize.set(p.shadowMapSize, p.shadowMapSize);
    this.sun.shadow.map?.dispose();
    (this.sun.shadow as { map: THREE.WebGLRenderTarget | null }).map = null;
    this.shadowSize = p.name === 'ultra' ? 90 : 65;
    const cam = this.sun.shadow.camera;
    cam.left = -this.shadowSize; cam.right = this.shadowSize; cam.top = this.shadowSize; cam.bottom = -this.shadowSize;
    cam.updateProjectionMatrix();
    (this.scene.fog as THREE.Fog).far = p.drawDistance + 60;
    // pool de lumières ponctuelles pour les lampadaires proches (nuit)
    this.lampLights.forEach((l) => this.scene.remove(l));
    this.lampLights = [];
    for (let i = 0; i < p.lampLights; i++) {
      const l = new THREE.PointLight('#ffc98a', 0, 16, 1.5);
      this.scene.add(l);
      this.lampLights.push(l);
    }
  }

  /**
   * Met à jour la carte d'environnement si l'heure a assez changé.
   * Appelée après update(), avec le renderer (une génération coûte ~1 ms).
   */
  updateEnvironment(renderer: THREE.WebGLRenderer, indoors: boolean): void {
    const hour = gameHour();
    const dh = Math.abs(hour - this.envHour);
    if (Math.min(dh, 24 - dh) >= 0.25 || indoors !== this.envIndoors) {
      this.pmrem ??= new THREE.PMREMGenerator(renderer);
      const rt = this.pmrem.fromScene(this.envScene, 0.04, 0.1, 200);
      this.envRT?.dispose();
      this.envRT = rt;
      this.scene.environment = rt.texture;
      this.envHour = hour;
      this.envIndoors = indoors;
    }
    // la nuit le ciel est sombre : l'IBL baisse naturellement ; à l'intérieur
    // on la garde faible pour ne pas « voir le ciel » dans les murs.
    this.scene.environmentIntensity = indoors ? 0.25 : THREE.MathUtils.lerp(0.55, 0.9, this.night);
  }

  /** dt en secondes réelles ; fait avancer l'horloge de jeu. */
  update(dt: number, focus: THREE.Vector3, paused: boolean, indoors = false): void {
    if (!paused && getState().started) {
      setState((s) => ({ clock: s.clock + dt * s.settings.timeScale }));
    }
    const hour = gameHour();
    const ih = Math.floor(hour);
    if (ih !== this.lastHour) { this.lastHour = ih; bus.emit('time:hour', { hour: ih }); }

    // interpolation de palette
    let a = KEYS[0], b = KEYS[1];
    for (let i = 0; i < KEYS.length - 1; i++) if (hour >= KEYS[i].h && hour < KEYS[i + 1].h) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    const t = (hour - a.h) / Math.max(0.001, b.h - a.h);
    const sunCol = a.sun.clone().lerp(b.sun, t);
    this.sun.color.copy(sunCol);
    this.hemi.color.copy(a.amb.clone().lerp(b.amb, t));
    this.hemi.groundColor.copy(a.ground.clone().lerp(b.ground, t));
    this.hemi.intensity = THREE.MathUtils.lerp(a.ambI, b.ambI, t);
    (this.scene.fog as THREE.Fog).color.copy(a.fog.clone().lerp(b.fog, t));

    // position du soleil : lever 6h, coucher 20h ; la nuit la « lune » prend le relais
    const dayFrac = (hour - 6) / 14; // 0..1 entre 6h et 20h
    const isDay = dayFrac > 0 && dayFrac < 1;
    const elev = isDay ? Math.sin(dayFrac * Math.PI) * 1.15 : Math.sin(((hour + 24 - 20) % 24) / 10 * Math.PI) * 0.8;
    const azim = isDay ? THREE.MathUtils.lerp(-1.9, 1.9, dayFrac) : THREE.MathUtils.lerp(-1.6, 1.6, ((hour + 24 - 20) % 24) / 10);
    this.sunDir.set(Math.sin(azim) * Math.cos(elev), Math.max(0.08, Math.sin(elev)), -Math.cos(azim) * Math.cos(elev) * 0.6 - 0.3).normalize();
    this.sun.intensity = THREE.MathUtils.lerp(a.sunI, b.sunI, t) * (indoors ? 0.12 : 1);
    this.hemi.intensity *= 0.65; // une partie de l'ambiance vient désormais du ciel (IBL)
    if (indoors) this.hemi.intensity *= 0.5;
    this.sky.material.uniforms.sunPosition.value.copy(isDay ? this.sunDir : this.sunDir.clone().setY(-0.2));
    this.sky.material.uniforms.rayleigh.value = isDay ? 1.4 : 0.2;

    // l'ombre suit le joueur ; accrochage à la grille de texels
    const texel = (this.shadowSize * 2) / this.sun.shadow.mapSize.x;
    this.target.set(Math.round(focus.x / texel) * texel, 0, Math.round(focus.z / texel) * texel);
    this.sun.target.position.copy(this.target);
    this.sun.position.copy(this.target).addScaledVector(this.sunDir, 200);

    // facteur nuit (0..1)
    const night = hour < 5 || hour > 21.5 ? 1 : hour < 7 ? 1 - (hour - 5) / 2 : hour > 19 ? (hour - 19) / 2.5 : 0;
    this.night = THREE.MathUtils.clamp(night, 0, 1);
    nightUniform.value = this.night;
    (this.stars.material as THREE.PointsMaterial).opacity = this.night;
    this.stars.visible = this.night > 0.02;
    MAT.lampHead.emissiveIntensity = this.night * 3;
    MAT.glass.emissiveIntensity = this.night * 0.5;
    MAT.neon.emissiveIntensity = 0.4 + this.night * 2;
    if (this.lighthouse) (this.lighthouse.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + this.night * 4;

    // lampadaires les plus proches -> vraies lumières
    if (this.lampLights.length && this.night > 0.05) {
      const near = this.lampHeads
        .map((p) => ({ p, d: p.distanceToSquared(focus) }))
        .sort((x, y) => x.d - y.d)
        .slice(0, this.lampLights.length);
      this.lampLights.forEach((l, i) => {
        const n = near[i];
        if (!n) { l.intensity = 0; return; }
        l.position.copy(n.p).setY(n.p.y - 0.3);
        l.intensity = this.night * 22;
      });
    } else this.lampLights.forEach((l) => (l.intensity = 0));
  }

  get isNight(): boolean { return this.night > 0.5; }
}
