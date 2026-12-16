/**
 * Gestion de la qualité graphique : préréglages Bas / Moyen / Ultra,
 * détection automatique (GPU + mesure de FPS) et adaptation dynamique.
 */
import type { QualityPreset } from '../state/store';

export interface QualityProfile {
  name: Exclude<QualityPreset, 'auto'>;
  pixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
  cascades: number;
  postfx: boolean;
  bloom: boolean;
  dof: boolean;
  smaa: boolean;
  crowd: number;
  traffic: number;
  drawDistance: number;
  water: boolean;
  particles: number;
  lampLights: number;
  /** Occlusion ambiante écran (N8AO) : off / demi-résolution / pleine résolution. */
  ao: 'off' | 'half' | 'full';
}

/** Téléphone ou tablette (y compris iPad qui se déclare « Macintosh »). */
export const IS_MOBILE = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export const PROFILES: Record<Exclude<QualityPreset, 'auto'>, QualityProfile> = {
  // sur téléphone : écran petit mais dense → ratio 1 (net) et moins de passants/voitures/distance
  low: { name: 'low', pixelRatio: IS_MOBILE ? Math.min(window.devicePixelRatio, 1.25) : 0.85, shadows: false, shadowMapSize: 1024, cascades: 1, postfx: false, bloom: false, dof: false, smaa: false, crowd: IS_MOBILE ? 10 : 14, traffic: IS_MOBILE ? 4 : 6, drawDistance: IS_MOBILE ? 150 : 170, water: false, particles: 150, lampLights: 0, ao: 'off' },
  medium: { name: 'medium', pixelRatio: IS_MOBILE ? Math.min(window.devicePixelRatio, 1.5) : 1, shadows: true, shadowMapSize: 2048, cascades: 2, postfx: true, bloom: true, dof: false, smaa: true, crowd: 26, traffic: 10, drawDistance: 260, water: true, particles: 400, lampLights: 4, ao: 'half' },
  ultra: { name: 'ultra', pixelRatio: Math.min(window.devicePixelRatio, 2), shadows: true, shadowMapSize: 4096, cascades: 3, postfx: true, bloom: true, dof: true, smaa: true, crowd: 40, traffic: 14, drawDistance: 380, water: true, particles: 900, lampLights: 8, ao: 'full' },
};

/** Heuristique de départ d'après le GPU déclaré. */
export function detectQuality(renderer: { getContext(): WebGLRenderingContext | WebGL2RenderingContext }): Exclude<QualityPreset, 'auto'> {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
    if (/swiftshader|llvmpipe|software|mali-4|adreno \(tm\) 3/.test(name)) return 'low';
    if (IS_MOBILE) return /apple gpu|adreno \(tm\) (7[3-9]|8)\d\d/.test(name) && Math.min(screen.width, screen.height) >= 700 ? 'medium' : 'low';
    if (/rtx|radeon rx|apple m[1-9] (pro|max|ultra)|arc a7/.test(name)) return 'ultra';
    return 'medium';
  } catch {
    return 'medium';
  }
}

/** Mesure glissante du FPS ; propose de descendre d'un cran si < 45 FPS durablement. */
export class FpsMonitor {
  private samples: number[] = [];
  fps = 60;
  update(dt: number): void {
    this.samples.push(dt);
    if (this.samples.length > 120) this.samples.shift();
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.fps = 1 / Math.max(avg, 1e-4);
  }
  shouldDowngrade(): boolean { return this.samples.length >= 120 && this.fps < 42; }
  reset(): void { this.samples = []; }
}
