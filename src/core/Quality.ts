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

export const PROFILES: Record<Exclude<QualityPreset, 'auto'>, QualityProfile> = {
  low: { name: 'low', pixelRatio: 0.85, shadows: false, shadowMapSize: 1024, cascades: 1, postfx: false, bloom: false, dof: false, smaa: false, crowd: 14, traffic: 6, drawDistance: 170, water: false, particles: 150, lampLights: 0, ao: 'off' },
  medium: { name: 'medium', pixelRatio: 1, shadows: true, shadowMapSize: 2048, cascades: 2, postfx: true, bloom: true, dof: false, smaa: true, crowd: 26, traffic: 10, drawDistance: 260, water: true, particles: 400, lampLights: 4, ao: 'half' },
  ultra: { name: 'ultra', pixelRatio: Math.min(window.devicePixelRatio, 2), shadows: true, shadowMapSize: 4096, cascades: 3, postfx: true, bloom: true, dof: true, smaa: true, crowd: 40, traffic: 14, drawDistance: 380, water: true, particles: 900, lampLights: 8, ao: 'full' },
};

/** Heuristique de départ d'après le GPU déclaré. */
export function detectQuality(renderer: { getContext(): WebGLRenderingContext | WebGL2RenderingContext }): Exclude<QualityPreset, 'auto'> {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
    if (/swiftshader|llvmpipe|software|mali-4|adreno \(tm\) 3/.test(name)) return 'low';
    if (/rtx|radeon rx|apple m[1-9] (pro|max|ultra)|arc a7/.test(name)) return 'ultra';
    if (/mobile|android|iphone|ipad/i.test(navigator.userAgent)) return 'low';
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
