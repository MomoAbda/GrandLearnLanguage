/**
 * Marchands ambulants (charrettes, étals, kiosque, vendeur de ballons) et
 * commerçants sur le pas de leur porte. Chacun a ses horaires, son cri pour
 * attirer le client, et une mini-scène d'achat (pack « social », scènes v_*).
 * Aucun visage : ce sont les mêmes personnages sans traits que le reste de la ville.
 */
import * as THREE from 'three';
import { Character, randomLook } from '../entities/CharacterBuilder';
import { randomName, type Person } from '../data/people';
import type { Triple } from '../data/schemas';
import type { Talker } from './Crowd';
import { Batch, paint, rng } from '../world/GeoUtils';
import { MAT } from '../world/Materials';
import { signTexture } from '../world/Textures';
import { clothWeights, windSway } from '../world/Wind';
import { physics } from '../core/Physics';
import { getPack } from '../language/registry';
import type { Particles } from '../world/Particles';
import type { ShopFront, ShopType } from '../world/FacadeDetails';
import { arDisplay } from '../language/display';

export type CartKind = 'garantita' | 'oranges' | 'the' | 'jus' | 'msemen' | 'naanaa' | 'flexy' | 'ballons';

interface Spot { kind: CartKind; x: number; z: number; rot: number; hours: [number, number] }

/** Emplacements des marchands ambulants (front de mer, jardin, marché, station). */
const SPOTS: Spot[] = [
  { kind: 'the', x: -34, z: 97.6, rot: Math.PI, hours: [7, 23.5] },
  { kind: 'jus', x: -8, z: 97.6, rot: Math.PI, hours: [9, 21] },
  { kind: 'garantita', x: 18, z: 97.6, rot: Math.PI, hours: [10, 22] },
  { kind: 'ballons', x: 47, z: 97.8, rot: Math.PI, hours: [10, 20] },
  { kind: 'oranges', x: -60, z: 97.6, rot: Math.PI, hours: [8, 19] },
  { kind: 'msemen', x: 13, z: 77, rot: Math.PI, hours: [7, 13] },
  { kind: 'oranges', x: 32, z: 55.5, rot: 0, hours: [8, 19] },
  { kind: 'naanaa', x: -35.5, z: 33.5, rot: Math.PI / 2, hours: [7, 14] },
  { kind: 'flexy', x: -54.5, z: 30.5, rot: -Math.PI / 2, hours: [8, 22] },
  { kind: 'garantita', x: -61, z: 12.8, rot: 0, hours: [10, 21] },
];

const CART_SCENE: Record<CartKind, string | null> = {
  garantita: 'v_garantita', oranges: 'v_oranges', the: 'v_the', jus: 'v_jus', msemen: 'v_msemen', naanaa: 'v_naanaa', flexy: 'v_flexy', ballons: null,
};
const CART_ROLE: Record<CartKind, string> = {
  garantita: 'Marchand de garantita', oranges: 'Marchand d\'oranges', the: 'Vendeur de thé', jus: 'Marchand de jus', msemen: 'Vendeuse de msemen',
  naanaa: 'Vendeur de menthe', flexy: 'Kiosque à recharges', ballons: 'Vendeur de ballons',
};
const SHOP_SCENE: Record<ShopType, string> = {
  fruits: 'v_oranges', epices: 'v_naanaa', patisserie: 'v_patisserie', taxiphone: 'v_flexy',
  tapis: 'v_boutique', poterie: 'v_boutique', vetements: 'v_boutique', coiffeur: 'v_boutique', librairie: 'v_boutique', quincaillerie: 'v_boutique',
};
const SHOP_ROLE: Record<ShopType, string> = {
  fruits: 'Primeur', epices: 'Herboriste', patisserie: 'Pâtissier·e', taxiphone: 'Taxiphone', tapis: 'Marchand de tapis', poterie: 'Potier',
  vetements: 'Boutique de vêtements', coiffeur: 'Barbier', librairie: 'Libraire', quincaillerie: 'Quincaillier',
};

export interface Vendor {
  kind: CartKind | ShopType;
  scene: string | null;
  role: string;
  person: Person;
  c: Character;
  /** Point d'interaction (devant l'étal). */
  pos: THREE.Vector3;
  rot: number;
  hours: [number, number];
  present: boolean;
  nextCall: number;
  cart?: THREE.Group;
}

interface SignRef { mesh: THREE.Mesh; key: string }

const BALLOON_MAT = windSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }), 'balloon');
const JAR_MAT = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0.6, thickness: 0.2, transparent: true, opacity: 0.55 });

const solid = (g: THREE.BufferGeometry, c: string) => paint(g.index ? g.toNonIndexed() : g, c);

export class Vendors {
  vendors: Vendor[] = [];
  signs: SignRef[] = [];
  private talking: Vendor | null = null;
  private rand = rng(4242);

  constructor(private scene: THREE.Scene, particles: Particles, shops: ShopFront[]) {
    for (const s of SPOTS) this.addCartVendor(s, particles);
    // commerçants : un sur deux environ, espacés, 16 au plus
    const kept: THREE.Vector3[] = [];
    for (const f of shops) {
      if (kept.length >= 16) break;
      if (kept.some((k) => k.distanceToSquared(f.keeper) < 14 * 14)) continue;
      kept.push(f.keeper);
      this.addShopkeeper(f);
    }
    this.refreshSigns();
  }

  private newPerson(kind: 'adult' | 'elder', female?: boolean): { person: Person; c: Character } {
    let look = randomLook(this.rand, kind);
    for (let i = 0; i < 6 && female !== undefined && look.female !== female; i++) look = randomLook(this.rand, kind);
    const c = new Character(look.appearance, { shadows: true });
    return { person: { name: randomName(this.rand, look.female), female: look.female, kid: false }, c };
  }

  private addCartVendor(s: Spot, particles: Particles): void {
    const g = new THREE.Group();
    g.position.set(s.x, s.z > 90 ? 0.2 : 0, s.z); // le front de mer est surélevé
    g.rotation.y = s.rot;
    const b = new Batch();
    const smoke: THREE.Vector3[] = [];
    let seller = new THREE.Vector3(0.9, 0, -0.55); // position locale du vendeur
    let anim: 'idle' | 'serve' | 'sit' | 'count' | 'wait' = 'idle';
    const wood = '#8a6a42', woodL = '#b58a55';
    const wheel = (x: number) => b.add(MAT.vertexColor, solid(new THREE.TorusGeometry(0.32, 0.05, 6, 16).rotateY(Math.PI / 2).translate(x, 0.32, 0), '#2a2a2a'));
    const parasol = (x: number, z: number, color: string) => {
      b.add(MAT.vertexColor, solid(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6).translate(x, 1.15, z), '#dddddd'));
      b.add(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), solid(new THREE.ConeGeometry(1.3, 0.5, 10, 1, true).translate(x, 2.35, z), color));
    };
    const cartBody = (w: number) => {
      b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(w, 0.12, 0.9).translate(0, 0.75, 0), woodL));
      b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(w, 0.3, 0.05).translate(0, 0.95, 0.43), wood));
      b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(w, 0.3, 0.05).translate(0, 0.95, -0.43), wood));
      b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.05, 0.3, 0.9).translate(-w / 2, 0.95, 0), wood));
      b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.05, 0.3, 0.9).translate(w / 2, 0.95, 0), wood));
      b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.06, 0.06, 1.2).rotateY(Math.PI / 2).translate(w / 2 + 0.55, 0.75, 0.3), wood));
      b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.06, 0.06, 1.2).rotateY(Math.PI / 2).translate(w / 2 + 0.55, 0.75, -0.3), wood));
      wheel(-w / 4); wheel(w / 4);
      b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.08, 0.75, 0.08).translate(-w / 2 + 0.1, 0.37, 0), wood));
    };
    let signKey: string | null = null;
    let signAt = new THREE.Vector3(0, 0.95, 0.47);
    let signW = 1.2;
    let collider = new THREE.Vector3(0.9, 0.6, 0.5);

    switch (s.kind) {
      case 'garantita': {
        cartBody(1.6);
        // plaque de garantita dorée sous une vitrine
        b.add(MAT.vertexColor, solid(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 20).translate(-0.2, 0.86, 0), '#e0a640'));
        b.add(MAT.glass, solid(new THREE.BoxGeometry(1.3, 0.45, 0.8).translate(-0.05, 1.08, 0), '#ffffff'));
        b.add(MAT.metal, solid(new THREE.BoxGeometry(1.34, 0.04, 0.84).translate(-0.05, 1.32, 0), '#ffffff'));
        smoke.push(new THREE.Vector3(-0.2, 1.4, 0));
        parasol(0.3, -0.2, '#c0392b');
        signKey = 'cart_garantita';
        anim = 'serve';
        break;
      }
      case 'oranges': {
        cartBody(1.7);
        const oc = ['#f08a1c', '#f59a24', '#e57a12'];
        let k = 0;
        for (let layer = 0; layer < 3; layer++) {
          const n = 5 - layer;
          for (let i = 0; i < n; i++) for (let j = 0; j < 3 - (layer > 1 ? 1 : 0); j++) {
            b.add(MAT.vertexColor, solid(new THREE.IcosahedronGeometry(0.1, 1).translate(-0.5 + i * 0.22 + layer * 0.11, 0.9 + layer * 0.16, -0.22 + j * 0.22 + layer * 0.08), oc[k++ % 3]));
          }
        }
        for (let i = 0; i < 4; i++) b.add(MAT.vertexColor, solid(new THREE.IcosahedronGeometry(0.1, 1).translate(0.45 + (i % 2) * 0.2, 0.9, -0.2 + Math.floor(i / 2) * 0.25), '#f2d230'));
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.3, 0.15, 0.2).translate(0.62, 0.9, 0.25), '#2d2d2d'));
        parasol(0, -0.1, '#f2c14e');
        anim = 'wait';
        break;
      }
      case 'the': {
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(1.1, 0.06, 0.6).translate(0, 0.78, 0), '#5a3a22'));
        for (const [x, z] of [[-0.5, -0.25], [0.5, -0.25], [-0.5, 0.25], [0.5, 0.25]]) b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.05, 0.78, 0.05).translate(x, 0.39, z), '#3a2a1a'));
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(1.1, 0.4, 0.03).translate(0, 0.55, 0.3), '#e9d9b0'));
        const brass = MAT.color('#c9a13a', 0.3, 0.85);
        b.add(brass, solid(new THREE.SphereGeometry(0.17, 14, 10).scale(1, 0.85, 1).translate(-0.25, 0.97, 0), '#ffffff'));
        b.add(brass, solid(new THREE.ConeGeometry(0.08, 0.16, 10).translate(-0.25, 1.17, 0), '#ffffff'));
        b.add(brass, solid(new THREE.CylinderGeometry(0.02, 0.03, 0.22, 6).rotateZ(-1.0).translate(-0.08, 1.02, 0), '#ffffff'));
        b.add(brass, solid(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 20).translate(0.2, 0.82, 0), '#ffffff'));
        for (let i = 0; i < 6; i++) b.add(MAT.glass, solid(new THREE.CylinderGeometry(0.035, 0.03, 0.09, 8).translate(0.08 + (i % 3) * 0.12, 0.88, -0.08 + Math.floor(i / 3) * 0.16), '#ffffff'));
        b.add(MAT.vertexColor, solid(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 10).translate(0.45, 1.0, -0.15), '#b83a2a'));
        smoke.push(new THREE.Vector3(-0.05, 1.12, 0));
        signKey = 'cart_the'; signAt = new THREE.Vector3(0, 0.55, 0.32); signW = 1.0;
        seller = new THREE.Vector3(0, 0, -0.75);
        collider = new THREE.Vector3(0.55, 0.5, 0.3);
        anim = 'serve';
        break;
      }
      case 'jus': {
        cartBody(1.6);
        for (const [x, c] of [[-0.4, '#f5a623'], [0.25, '#f2e25a']] as const) {
          b.add(JAR_MAT, solid(new THREE.CylinderGeometry(0.22, 0.2, 0.6, 16).translate(x, 1.12, 0), '#ffffff'));
          b.add(MAT.color(c, 0.2), solid(new THREE.CylinderGeometry(0.19, 0.18, 0.45, 16).translate(x, 1.06, 0), '#ffffff'));
          b.add(MAT.metal, solid(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 16).translate(x, 1.45, 0), '#ffffff'));
        }
        for (let i = 0; i < 5; i++) b.add(MAT.vertexColor, solid(new THREE.IcosahedronGeometry(0.07, 1).translate(0.55 + (i % 2) * 0.12, 0.88, -0.25 + i * 0.12), i % 2 ? '#f2e25a' : '#7fbf3a'));
        parasol(0.1, -0.15, '#2f9ad6');
        signKey = 'cart_jus';
        anim = 'serve';
        break;
      }
      case 'msemen': {
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(1.0, 0.05, 0.6).translate(0, 0.55, 0), '#e8dcc0'));
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.95, 0.5, 0.55).translate(0, 0.27, 0), '#6a4a30'));
        for (let i = 0; i < 7; i++) b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.28, 0.02, 0.28).rotateY(i * 0.3).translate(-0.25, 0.59 + i * 0.022, 0), i % 2 ? '#e0b060' : '#d49a48'));
        b.add(MAT.metal, solid(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 14).translate(0.25, 0.63, 0), '#ffffff'));
        b.add(MAT.color('#1a1a1a', 0.5, 0.6), solid(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 16).translate(0.25, 0.7, 0), '#ffffff'));
        b.add(MAT.vertexColor, solid(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 10).translate(0, 0.2, -0.75), '#3a6fa0'));
        smoke.push(new THREE.Vector3(0.25, 0.75, 0));
        seller = new THREE.Vector3(0, 0, -0.75);
        collider = new THREE.Vector3(0.5, 0.35, 0.3);
        anim = 'sit';
        break;
      }
      case 'naanaa': {
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.9, 0.4, 0.6).translate(0, 0.2, 0), '#b58a55'));
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(1.0, 0.02, 0.7).translate(0, 0.41, 0), '#d8c8a0'));
        for (let i = 0; i < 8; i++) {
          const x = -0.35 + (i % 4) * 0.23, z = -0.15 + Math.floor(i / 4) * 0.3;
          b.add(MAT.vertexColor, solid(new THREE.CylinderGeometry(0.02, 0.03, 0.25, 5).translate(x, 0.53, z), '#5a7a2a'));
          b.add(MAT.vertexColor, solid(new THREE.IcosahedronGeometry(0.11, 0).translate(x, 0.7, z), i % 3 ? '#3f8a3a' : '#5aa04a'));
        }
        b.add(MAT.vertexColor, solid(new THREE.CylinderGeometry(0.16, 0.16, 0.35, 10).translate(0, 0.17, -0.7), '#c43d3d'));
        seller = new THREE.Vector3(0, 0, -0.7);
        collider = new THREE.Vector3(0.45, 0.3, 0.3);
        anim = 'sit';
        break;
      }
      case 'flexy': {
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(1.7, 2.3, 1.4).translate(0, 1.15, -0.2), '#16807a'));
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(1.9, 0.12, 1.6).translate(0, 2.36, -0.2), '#0f5a56'));
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(1.3, 0.9, 0.02).translate(0, 1.45, 0.51), '#2a3440'));
        b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(1.5, 0.06, 0.35).translate(0, 0.98, 0.65), '#e9e4da'));
        for (let i = 0; i < 6; i++) b.add(MAT.vertexColor, solid(new THREE.BoxGeometry(0.16, 0.24, 0.01).translate(-0.55 + i * 0.22, 1.5, 0.525), ['#f2c14e', '#d9351f', '#3f9a5a', '#2f6fa3'][i % 4]));
        signKey = 'cart_flexy'; signAt = new THREE.Vector3(0, 2.1, 0.52); signW = 1.5;
        seller = new THREE.Vector3(1.25, 0, 0.3);
        collider = new THREE.Vector3(0.95, 1.2, 0.8);
        anim = 'wait';
        break;
      }
      case 'ballons': {
        // grappe de ballons tenue à la main : ils dansent au vent
        const cols = ['#e23b5a', '#2f9ad6', '#f2c14e', '#3fb06a', '#c25ad6', '#ff8a3a', '#ffffff'];
        for (let i = 0; i < 11; i++) {
          const a = i * 2.4, r = 0.18 + (i % 3) * 0.16;
          const x = 0.55 + Math.cos(a) * r, z = Math.sin(a) * r, y = 2.6 + (i % 4) * 0.22;
          const ball = clothWeights(solid(new THREE.SphereGeometry(0.17, 10, 8).scale(1, 1.18, 1).translate(x, y, z), cols[i % cols.length]), 2.9, 1.6, true);
          b.add(BALLOON_MAT, ball);
          const line = new THREE.CylinderGeometry(0.005, 0.005, y - 0.2 - 1.3, 3);
          const dir = new THREE.Vector3(x - 0.45, y - 0.2 - 1.3, z - 0.1);
          line.translate(0, dir.length() / 2, 0);
          line.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
          line.translate(0.45, 1.3, 0.1);
          b.add(BALLOON_MAT, clothWeights(solid(line, '#e8e8e8'), 2.9, 1.6, true));
        }
        seller = new THREE.Vector3(0.3, 0, 0);
        collider = new THREE.Vector3(0, 0, 0);
        anim = 'wait';
        break;
      }
    }
    b.build(g, { castShadow: true });
    if (signKey) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(signW, signW / 4), new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.05, side: THREE.DoubleSide }));
      mesh.position.copy(signAt);
      mesh.userData.signKey = signKey;
      g.add(mesh);
      this.signs.push({ mesh, key: signKey });
    }
    this.scene.add(g);
    g.updateMatrixWorld(true);
    if (collider.x > 0) {
      const center = new THREE.Vector3(0, collider.y, s.kind === 'flexy' ? -0.2 : 0).applyMatrix4(g.matrixWorld);
      physics.addBox(center, collider, s.rot);
    }
    if (smoke.length) particles.addSmoke(this.scene, smoke.map((p) => p.clone().applyMatrix4(g.matrixWorld)), s.kind === 'garantita' ? '#d9cfc0' : '#f4f4f4');

    const elder = s.kind === 'naanaa' || s.kind === 'the';
    const { person, c } = this.newPerson(elder ? 'elder' : 'adult', s.kind === 'msemen' ? true : s.kind === 'the' || s.kind === 'naanaa' ? false : undefined);
    const sp = seller.clone().applyMatrix4(g.matrixWorld);
    c.root.position.set(sp.x, g.position.y, sp.z);
    c.root.rotation.y = s.rot;
    c.play(anim, 0.01);
    this.scene.add(c.root);
    const front = new THREE.Vector3(0, 0, s.kind === 'flexy' ? 0.9 : 0.7).applyMatrix4(g.matrixWorld);
    this.vendors.push({
      kind: s.kind, scene: CART_SCENE[s.kind], role: CART_ROLE[s.kind], person, c, pos: front, rot: s.rot, hours: s.hours,
      present: true, nextCall: performance.now() + 5000 + Math.random() * 20000, cart: g,
    });
  }

  private addShopkeeper(f: ShopFront): void {
    const { person, c } = this.newPerson(this.rand() < 0.3 ? 'elder' : 'adult', f.type === 'coiffeur' ? false : undefined);
    c.root.position.copy(f.keeper);
    c.root.rotation.y = f.rot;
    c.play(this.rand() < 0.4 ? 'phone' : this.rand() < 0.5 ? 'wait' : 'idle', 0.01);
    this.scene.add(c.root);
    this.vendors.push({
      kind: f.type, scene: SHOP_SCENE[f.type], role: SHOP_ROLE[f.type], person, c, pos: f.keeper.clone(), rot: f.rot,
      hours: f.type === 'patisserie' ? [6.5, 20] : [8.5, 19.5], present: true, nextCall: performance.now() + 10000 + Math.random() * 40000,
    });
  }

  /** Enseignes des charrettes dans la langue courante. */
  refreshSigns(): void {
    const pack = getPack();
    for (const s of this.signs) {
      const txt = pack.signs[s.key];
      if (!txt) continue;
      const mat = s.mesh.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.map = signTexture(arDisplay(txt), txt.fr, { bg: s.key === 'cart_flexy' ? '#0f5a56' : s.key === 'cart_the' ? '#5a3a22' : '#b8452f', w: 384, h: 96 });
      mat.needsUpdate = true;
    }
  }

  /** Marchand présent le plus proche (à portée de conversation). */
  nearest(p: THREE.Vector3, max = 2.6): Vendor | null {
    let best: Vendor | null = null, bd = max * max;
    for (const v of this.vendors) {
      if (!v.present || !v.scene) continue;
      const d = v.pos.distanceToSquared(p);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  /** Démarre la conversation : le marchand se tourne vers le joueur. */
  engage(v: Vendor, player: THREE.Vector3): Talker {
    this.talking = v;
    const d = player.clone().sub(v.c.root.position);
    v.c.root.rotation.y = Math.atan2(d.x, d.z);
    v.c.play('talk', 0.2);
    return { c: v.c, person: v.person, group: false, role: v.role };
  }

  release(): void {
    const v = this.talking;
    if (!v) return;
    this.talking = null;
    v.c.root.rotation.y = v.rot;
    v.c.play(v.kind === 'msemen' || v.kind === 'naanaa' ? 'sit' : 'idle', 0.3);
  }

  /**
   * Mise à jour : horaires, animation des proches, cris de marchands.
   * Retourne un cri à afficher (bulle sous-titrée) quand le joueur passe à portée.
   */
  update(dt: number, player: THREE.Vector3, hour: number, indoors: boolean, busy: boolean): { text: Triple; x: number; z: number } | null {
    let call: { text: Triple; x: number; z: number } | null = null;
    const now = performance.now();
    for (const v of this.vendors) {
      const open = hour >= v.hours[0] && hour < v.hours[1];
      v.present = open;
      const d2 = v.pos.distanceToSquared(player);
      v.c.root.visible = open && !indoors && d2 < 90 * 90;
      if (v.c.root.visible && d2 < 45 * 45) v.c.update(dt);
      if (!call && !busy && open && !indoors && v.scene && now > v.nextCall && d2 < 13 * 13 && d2 > 3.5 * 3.5) {
        const sc = getPack().social.find((s) => s.id === v.scene);
        if (sc) {
          call = { text: sc.steps[0].say, x: v.pos.x, z: v.pos.z };
          v.nextCall = now + 45000 + Math.random() * 30000;
          if (v !== this.talking) v.c.playOnce('wave');
        }
      }
    }
    return call;
  }
}
