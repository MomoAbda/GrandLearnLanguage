/**
 * Mer animée (shader Water de three/addons) avec normal map procédurale.
 * En qualité Basse : simple plan animé bon marché.
 */
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { waterNormals } from './Textures';
import { GRID } from './CityLayout';

export class Sea {
  private water?: Water;
  private cheap: THREE.Mesh;
  private normals = waterNormals();

  constructor(private scene: THREE.Scene) {
    const geo = new THREE.PlaneGeometry(2400, 1200);
    this.cheap = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#2b7fa8', roughness: 0.15, metalness: 0.2, normalMap: this.normals, normalScale: new THREE.Vector2(0.4, 0.4) }));
    this.cheap.rotation.x = -Math.PI / 2;
    this.cheap.position.set(0, -0.9, GRID.seaZ + 600);
    scene.add(this.cheap);
  }

  setQuality(useShader: boolean, sunDir: THREE.Vector3): void {
    if (useShader && !this.water) {
      this.water = new Water(new THREE.PlaneGeometry(2400, 1200), {
        textureWidth: 512, textureHeight: 512, waterNormals: this.normals,
        sunDirection: sunDir.clone(), sunColor: 0xffffff, waterColor: 0x0f5a7a, distortionScale: 2.2, fog: true,
      });
      this.water.rotation.x = -Math.PI / 2;
      this.water.position.set(0, -0.85, GRID.seaZ + 600);
      this.scene.add(this.water);
    }
    if (this.water) this.water.visible = useShader;
    this.cheap.visible = !useShader;
  }

  update(dt: number, sunDir: THREE.Vector3, sunColor: THREE.Color): void {
    if (this.water?.visible) {
      const u = this.water.material.uniforms;
      u.time.value += dt * 0.6;
      u.sunDirection.value.copy(sunDir);
      u.sunColor.value.copy(sunColor);
    } else {
      this.normals.offset.x += dt * 0.01;
      this.normals.offset.y += dt * 0.006;
    }
  }
}
