/**
 * Bibliothèque de matériaux partagés (un matériau = un programme shader réutilisé).
 * Palette méditerranéenne : blanc chaux, ocre, bleu faïence, vert olivier, terracotta.
 */
import * as THREE from 'three';
import * as T from './Textures';

export const PALETTE = {
  lime: '#f4efe6', ochre: '#d9a55b', faience: '#2f6fa3', olive: '#6b7d3a', terracotta: '#c96f4a',
  sand: '#e8d3a2', pink: '#e9b8a3', mint: '#bfd8c2', yellow: '#efd27a', sky: '#9cc9e8',
};
export const WALL_COLORS = ['#f4efe6', '#f7f2e8', '#efe6d6', '#ead9bf', '#e9c98f', '#f0d9c4', '#e6d1b5', '#f6ecd9', '#dcc7a5', '#f1e3c8', '#e8b8a0', '#d9e2d4'];

/** Uniform partagé : intensité nocturne (0 = jour, 1 = nuit) pour les fenêtres. */
export const nightUniform = { value: 0 };

function windowShader(mat: THREE.MeshStandardMaterial): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = nightUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform float uNight;\nfloat h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 cell = vec2(floor((vWPos.x + vWPos.z) / 4.0), floor(vWPos.y / 3.0));
        float lit = step(0.45, h21(cell));
        float flick = 0.85 + 0.15 * h21(cell + 7.0);
        totalEmissiveRadiance *= lit * uNight * flick * 1.6;`);
  };
  mat.customProgramCacheKey = () => 'madina-window';
}

class MaterialLib {
  facade!: THREE.MeshStandardMaterial;
  roof!: THREE.MeshStandardMaterial;
  asphalt!: THREE.MeshStandardMaterial;
  sidewalk!: THREE.MeshStandardMaterial;
  cobble!: THREE.MeshStandardMaterial;
  marking!: THREE.MeshStandardMaterial;
  sand!: THREE.MeshStandardMaterial;
  grass!: THREE.MeshStandardMaterial;
  zellige!: THREE.MeshStandardMaterial;
  wood!: THREE.MeshStandardMaterial;
  metal!: THREE.MeshStandardMaterial;
  iron!: THREE.MeshStandardMaterial;
  glass!: THREE.MeshStandardMaterial;
  lampHead!: THREE.MeshStandardMaterial;
  neon!: THREE.MeshStandardMaterial;
  white!: THREE.MeshStandardMaterial;
  terracotta!: THREE.MeshStandardMaterial;
  faience!: THREE.MeshStandardMaterial;
  palmTrunk!: THREE.MeshStandardMaterial;
  palmLeaf!: THREE.MeshStandardMaterial;
  foliage!: THREE.MeshStandardMaterial;
  stone!: THREE.MeshStandardMaterial;
  hill!: THREE.MeshStandardMaterial;
  vertexColor!: THREE.MeshStandardMaterial;
  private cache = new Map<string, THREE.MeshStandardMaterial>();

  init(): void {
    const fac = T.facadeTextures();
    this.facade = new THREE.MeshStandardMaterial({ map: fac.map, vertexColors: true, roughness: 0.92, metalness: 0, emissive: new THREE.Color('#ffcf8a'), emissiveMap: fac.emissive, emissiveIntensity: 1 });
    windowShader(this.facade);
    this.roof = new THREE.MeshStandardMaterial({ color: '#d8cfc0', roughness: 0.95, vertexColors: true });
    const asph = T.asphaltTexture(); asph.repeat.set(1, 1);
    this.asphalt = new THREE.MeshStandardMaterial({ map: asph, roughness: 0.9, color: '#ffffff' });
    this.sidewalk = new THREE.MeshStandardMaterial({ map: T.paverTexture(), roughness: 0.85 });
    this.cobble = new THREE.MeshStandardMaterial({ map: T.cobbleTexture(), roughness: 0.9 });
    this.marking = new THREE.MeshStandardMaterial({ color: '#f4f1e6', roughness: 0.7 });
    this.sand = new THREE.MeshStandardMaterial({ map: T.sandTexture(), roughness: 1 });
    this.grass = new THREE.MeshStandardMaterial({ map: T.grassTexture(), roughness: 1 });
    this.zellige = new THREE.MeshStandardMaterial({ map: T.zelligeTexture(), roughness: 0.35, metalness: 0.05 });
    this.wood = new THREE.MeshStandardMaterial({ color: '#8a5a35', roughness: 0.8 });
    this.metal = new THREE.MeshStandardMaterial({ color: '#8f969c', roughness: 0.4, metalness: 0.7 });
    this.iron = new THREE.MeshStandardMaterial({ color: '#202124', roughness: 0.6, metalness: 0.5 });
    this.glass = new THREE.MeshStandardMaterial({ color: '#30414f', roughness: 0.08, metalness: 0.6, emissive: new THREE.Color('#ffd08a'), emissiveIntensity: 0 });
    this.lampHead = new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: new THREE.Color('#ffd28a'), emissiveIntensity: 0 });
    this.neon = new THREE.MeshStandardMaterial({ color: '#2ad4c8', emissive: new THREE.Color('#2ad4c8'), emissiveIntensity: 0.4 });
    this.white = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.9 });
    this.terracotta = new THREE.MeshStandardMaterial({ color: '#c0643e', roughness: 0.85 });
    this.faience = new THREE.MeshStandardMaterial({ color: '#2f6fa3', roughness: 0.4 });
    this.palmTrunk = new THREE.MeshStandardMaterial({ color: '#8b6a45', roughness: 1 });
    this.palmLeaf = new THREE.MeshStandardMaterial({ color: '#4f7f36', roughness: 0.9, side: THREE.DoubleSide });
    this.foliage = new THREE.MeshStandardMaterial({ color: '#5d7f3a', roughness: 0.95, flatShading: true });
    this.stone = new THREE.MeshStandardMaterial({ color: '#cbbfa8', roughness: 0.9 });
    this.hill = new THREE.MeshStandardMaterial({ color: '#9aa66a', roughness: 1, flatShading: true });
    this.vertexColor = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  }

  /** Matériau uni mis en cache par couleur (évite d'en créer des centaines). */
  color(hex: string, roughness = 0.8, metalness = 0): THREE.MeshStandardMaterial {
    const k = `${hex}|${roughness}|${metalness}`;
    let m = this.cache.get(k);
    if (!m) { m = new THREE.MeshStandardMaterial({ color: hex, roughness, metalness }); this.cache.set(k, m); }
    return m;
  }
}

export const MAT = new MaterialLib();
