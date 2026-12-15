/**
 * Post-processing (pmndrs/postprocessing) :
 * occlusion ambiante N8AO (ombres de contact dans les recoins, sous les balcons),
 * bloom léger, étalonnage (saturation/contraste chauds méditerranéens), vignette,
 * profondeur de champ en dialogue (focus PNJ), SMAA, tone mapping ACES.
 * Une seule passe d'effets fusionnés pour limiter le coût GPU.
 */
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, SMAAEffect, ToneMappingEffect, ToneMappingMode,
  HueSaturationEffect, BrightnessContrastEffect, DepthOfFieldEffect,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type { QualityProfile } from './Quality';

export class PostFX {
  composer: EffectComposer;
  private bloom: BloomEffect;
  private dof: DepthOfFieldEffect;
  private dofPass: EffectPass;
  private mainPass: EffectPass;
  enabled = true;
  private dofWanted = false;
  private dofAllowed = false;
  vignette: VignetteEffect;
  private ao: N8AOPostPass;

  constructor(private renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.composer.addPass(new RenderPass(scene, camera));

    this.ao = new N8AOPostPass(scene, camera, 512, 512);
    const c = this.ao.configuration;
    c.aoRadius = 2.2;
    c.distanceFalloff = 1.2;
    c.intensity = 2.6;
    c.color = new THREE.Color('#1a1008'); // ombre chaude, pas grise
    c.gammaCorrection = false; // la tonalité est appliquée plus loin dans la chaîne
    this.ao.enabled = false;
    this.composer.addPass(this.ao);

    this.dof = new DepthOfFieldEffect(camera, { focusDistance: 3, focusRange: 2.5, bokehScale: 2.2, resolutionScale: 0.5 });
    this.dof.target = new THREE.Vector3();
    this.dofPass = new EffectPass(camera, this.dof);
    this.dofPass.enabled = false;
    this.composer.addPass(this.dofPass);

    this.bloom = new BloomEffect({ intensity: 0.55, luminanceThreshold: 0.82, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.6 });
    this.vignette = new VignetteEffect({ offset: 0.32, darkness: 0.42 });
    const grade = new HueSaturationEffect({ saturation: 0.12, hue: 0 });
    const contrast = new BrightnessContrastEffect({ brightness: 0.0, contrast: 0.06 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    const smaa = new SMAAEffect();
    this.mainPass = new EffectPass(camera, this.bloom, grade, contrast, tone, this.vignette, smaa);
    this.composer.addPass(this.mainPass);
  }

  apply(profile: QualityProfile): void {
    this.enabled = profile.postfx;
    this.bloom.intensity = profile.bloom ? 0.55 : 0;
    this.dofAllowed = profile.dof;
    this.ao.enabled = profile.postfx && profile.ao !== 'off';
    if (this.ao.enabled) {
      this.ao.configuration.halfRes = profile.ao === 'half';
      this.ao.setQualityMode(profile.ao === 'full' ? 'Medium' : 'Low');
    }
    this.dofPass.enabled = this.dofAllowed && this.dofWanted;
    // Sans post-FX, le renderer fait lui-même le tone mapping.
    this.renderer.toneMapping = this.enabled ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  }

  /** Active la profondeur de champ centrée sur un point (dialogue). */
  focus(target: THREE.Vector3 | null): void {
    this.dofWanted = !!target;
    if (target) this.dof.target!.copy(target);
    this.dofPass.enabled = this.dofAllowed && this.dofWanted;
  }

  /** Bloom plus fort la nuit (néons, lampadaires). */
  setNight(night: number): void {
    this.bloom.luminanceMaterial.threshold = THREE.MathUtils.lerp(0.82, 0.45, night);
  }

  setSize(w: number, h: number): void { this.composer.setSize(w, h); this.ao.setSize(w, h); }

  /** L'occlusion est plus discrète la nuit (pas de lumière directe à occulter). */
  setAoStrength(k: number): void { this.ao.configuration.intensity = 2.6 * k; }

  render(dt: number): void { this.composer.render(dt); }
}
