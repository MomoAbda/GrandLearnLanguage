/**
 * Intérieurs modélisés des lieux clés. Ils sont construits hors de la carte
 * (x ≥ 600) et reliés aux portes extérieures par un fondu stylisé.
 * Un seul intérieur est visible à la fois (économie de draw calls).
 */
import * as THREE from 'three';
import { LOCATIONS } from '../data/locations';
import type { LocationDef } from '../data/schemas';
import { interiorOrigin } from './CityLayout';
import { MAT } from './Materials';
import { physics } from '../core/Physics';
import { labelTexture, signTexture, zelligeTexture } from './Textures';
import { getPack } from '../language/registry';
import { arDisplay } from '../language/display';

export interface Room {
  loc: LocationDef;
  group: THREE.Group;
  origin: THREE.Vector3;
  spawn: THREE.Vector3;
  exit: THREE.Vector3;
  size: { w: number; d: number; h: number };
  /** Points chauds (vapeur de café, four…) pour les particules. */
  steam: THREE.Vector3[];
  signs: { mesh: THREE.Mesh; key: string }[];
}

const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D, shadow = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
};

export class Interiors {
  rooms = new Map<string, Room>();
  active: Room | null = null;

  build(scene: THREE.Scene): void {
    LOCATIONS.filter((l) => l.kind === 'interior').forEach((loc, i) => {
      const o = interiorOrigin(i);
      const room = this.buildRoom(loc, new THREE.Vector3(o.x, 0, o.z));
      room.group.visible = false;
      scene.add(room.group);
      this.rooms.set(loc.id, room);
    });
  }

  setActive(id: string | null): void {
    for (const r of this.rooms.values()) r.group.visible = r.loc.id === id;
    this.active = id ? this.rooms.get(id) ?? null : null;
  }

  /** Coordonnées monde d'un point local de la pièce. */
  toWorld(id: string, local: [number, number, number]): THREE.Vector3 {
    const r = this.rooms.get(id)!;
    return new THREE.Vector3(local[0], local[1], local[2]).add(r.origin);
  }

  refreshSigns(): void {
    const pack = getPack();
    for (const r of this.rooms.values()) for (const s of r.signs) {
      const txt = pack.signs[s.key];
      if (!txt) continue;
      const mat = s.mesh.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.map = signTexture(arDisplay(txt), txt.fr, { bg: '#2a2420', w: 512, h: 160 });
      mat.needsUpdate = true;
    }
  }

  private buildRoom(loc: LocationDef, origin: THREE.Vector3): Room {
    const w = Math.max(9, loc.size[0]);
    const d = Math.max(8, loc.size[2]);
    const h = loc.theme === 'apartment' ? 8 : 3.8;
    const g = new THREE.Group();
    g.name = `interior-${loc.id}`;
    g.position.copy(origin);
    const steam: THREE.Vector3[] = [];
    const signs: Room['signs'] = [];

    // sol, murs, plafond
    const floorMat = loc.theme === 'cafe' || loc.theme === 'restaurant' || loc.theme === 'apartment'
      ? new THREE.MeshStandardMaterial({ map: (() => { const t = zelligeTexture(loc.theme === 'cafe' ? undefined : ['#7a3b2e', '#efe6d6', '#2f6fa3', '#d9a55b']); t.repeat.set(w / 2, d / 2); return t; })(), roughness: 0.4 })
      : loc.theme === 'garage' ? MAT.color('#8c8c88', 0.95) : MAT.color('#e9e3d6', 0.5);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), floorMat);
    floor.receiveShadow = true;
    g.add(floor);
    const wallColor = loc.theme === 'pharmacy' ? '#f4f8f4' : loc.theme === 'garage' ? '#b9b4a8' : loc.theme === 'cafe' ? '#e8d8b8' : '#f1e9da';
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.9, side: THREE.DoubleSide });
    // soubassement en faïence
    const dado = new THREE.MeshStandardMaterial({ map: (() => { const t = zelligeTexture(['#1f6f8b', '#f4efe6', '#2e8b57', '#c96f4a']); t.repeat.set(w, 0.6); return t; })(), roughness: 0.4 });
    box(w, h, 0.2, wallMat, 0, h / 2, -d / 2, g, false);
    box(0.2, h, d, wallMat, -w / 2, h / 2, 0, g, false);
    box(0.2, h, d, wallMat, w / 2, h / 2, 0, g, false);
    box((w - 2) / 2, h, 0.2, wallMat, -(w + 2) / 4, h / 2, d / 2, g, false);
    box((w - 2) / 2, h, 0.2, wallMat, (w + 2) / 4, h / 2, d / 2, g, false);
    box(2, h - 2.6, 0.2, wallMat, 0, 2.6 + (h - 2.6) / 2, d / 2, g, false);
    if (loc.theme !== 'garage') {
      box(w - 0.4, 1.1, 0.05, dado, 0, 0.55, -d / 2 + 0.13, g, false);
      box(0.05, 1.1, d - 0.4, dado, -w / 2 + 0.13, 0.55, 0, g, false);
      box(0.05, 1.1, d - 0.4, dado, w / 2 - 0.13, 0.55, 0, g, false);
    }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), MAT.color('#f7f3ea', 1));
    ceil.position.y = h;
    g.add(ceil);
    // porte de sortie (lumineuse)
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.5), new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffe2a0'), emissiveIntensity: 0.9 }));
    door.position.set(0, 1.25, d / 2 - 0.12);
    door.rotation.y = Math.PI;
    g.add(door);
    // éclairage
    const lamp = new THREE.PointLight('#ffe6c0', 30, 22, 1.6);
    lamp.position.set(0, h - 0.6, 0);
    lamp.castShadow = false;
    g.add(lamp);
    const fill = new THREE.HemisphereLight('#fff6e8', '#8a7a66', 1.1);
    g.add(fill);
    for (let i = -1; i <= 1; i += 2) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff', emissive: new THREE.Color('#ffe2a0'), emissiveIntensity: 2 }));
      bulb.position.set(i * w / 4, h - 0.35, 0);
      g.add(bulb);
    }

    // colliders des murs
    const wp = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).add(origin);
    physics.addBox(wp(0, h / 2, -d / 2 - 0.1), new THREE.Vector3(w / 2, h / 2, 0.2));
    physics.addBox(wp(-w / 2 - 0.1, h / 2, 0), new THREE.Vector3(0.2, h / 2, d / 2));
    physics.addBox(wp(w / 2 + 0.1, h / 2, 0), new THREE.Vector3(0.2, h / 2, d / 2));
    physics.addBox(wp(0, h / 2, d / 2 + 0.1), new THREE.Vector3(w / 2, h / 2, 0.2));
    const solid = (bw: number, bh: number, bd: number, x: number, z: number) => physics.addBox(wp(x, bh / 2, z), new THREE.Vector3(bw / 2, bh / 2, bd / 2));

    const counter = (cw: number, z: number, x = 0, color = '#8a5a35') => {
      box(cw, 1.05, 0.9, MAT.color(color, 0.7), x, 0.525, z, g);
      box(cw + 0.1, 0.06, 1.0, MAT.color('#e8e0d0', 0.3), x, 1.08, z, g);
      solid(cw, 1.1, 0.9, x, z);
    };
    const shelves = (sw: number, z: number, x: number, colors: string[], rotY = 0) => {
      const sg = new THREE.Group();
      sg.position.set(x, 0, z); sg.rotation.y = rotY;
      box(sw, 2.4, 0.5, MAT.wood, 0, 1.2, 0, sg);
      const items = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.36, 0.25), new THREE.MeshStandardMaterial({ roughness: 0.6 }), Math.floor(sw / 0.34) * 4);
      let k = 0;
      for (let row = 0; row < 4; row++) for (let i = 0; i < Math.floor(sw / 0.34); i++) {
        items.setMatrixAt(k, new THREE.Matrix4().makeTranslation(-sw / 2 + 0.2 + i * 0.34, 0.45 + row * 0.55, 0.15));
        items.setColorAt(k, new THREE.Color(colors[(i + row * 3) % colors.length]));
        k++;
      }
      items.castShadow = true;
      sg.add(items);
      g.add(sg);
    };

    switch (loc.theme) {
      case 'bakery': {
        counter(w - 3, -d / 2 + 2.2);
        shelves(w - 2, -d / 2 + 0.45, 0, ['#d9a55b', '#c48a3a', '#e6c07a', '#b9772f']);
        // four à pain
        const oven = box(2.4, 2.2, 1.2, MAT.color('#a0522d', 0.9), w / 2 - 1.5, 1.1, -d / 2 + 0.8, g);
        oven.name = 'oven';
        const mouth = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: new THREE.Color('#ff6a00'), emissiveIntensity: 2 }));
        mouth.position.set(w / 2 - 1.5, 1.0, -d / 2 + 1.42);
        g.add(mouth);
        steam.push(new THREE.Vector3(w / 2 - 1.5, 2.3, -d / 2 + 1.2).add(origin));
        // baguettes dans des paniers
        const bread = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.07, 0.6, 4, 8), MAT.color('#d29b4a', 0.8), 18);
        for (let i = 0; i < 18; i++) bread.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(-1.5 + (i % 6) * 0.18, 1.3, -d / 2 + 2.1 + Math.floor(i / 6) * 0.05), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 0, 0.1 * (i % 3))), new THREE.Vector3(1, 1, 1)));
        g.add(bread);
        break;
      }
      case 'grocery': {
        counter(3, -d / 2 + 2.2, 1.5, '#2e6b4f');
        shelves(d - 2, 0, -w / 2 + 0.45, ['#e23b3b', '#f2c230', '#2f6fa3', '#ffffff', '#2e8b57', '#ff8c1a'], Math.PI / 2);
        shelves(w - 4, -d / 2 + 0.45, -1, ['#d9a55b', '#c0392b', '#8e44ad', '#16a085', '#f1c40f']);
        const fridge = box(1.4, 2.2, 0.8, MAT.color('#eaeaea', 0.3, 0.2), w / 2 - 1, 1.1, 1, g);
        fridge.name = 'fridge';
        solid(1.4, 2.2, 0.8, w / 2 - 1, 1);
        const flexy = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), new THREE.MeshStandardMaterial({ map: labelTexture('FLEXY ✆', '#f2c230', '#1a1a1a'), emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.15 }));
        flexy.position.set(1.5, 2.3, -d / 2 + 0.12);
        g.add(flexy);
        break;
      }
      case 'cafe': {
        counter(4.5, -d / 2 + 2, 2.5, '#5a3a22');
        // machine à espresso
        box(0.8, 0.6, 0.5, MAT.metal, 3, 1.4, -d / 2 + 2, g);
        steam.push(new THREE.Vector3(3, 1.9, -d / 2 + 2).add(origin));
        // tables + chaises
        for (const [tx, tz] of [[-3, 0], [-3, 2.8], [0, 1.2], [1, 3.2]]) {
          const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 16), MAT.color('#f4f4f0', 0.4));
          t.position.set(tx, 0.75, tz);
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.75), MAT.metal);
          leg.position.set(tx, 0.375, tz);
          g.add(t, leg);
          solid(0.9, 0.8, 0.9, tx, tz);
          for (const [cx, cz] of [[0.75, 0], [-0.75, 0]]) box(0.42, 0.45, 0.42, MAT.color('#2f6fa3', 0.6), tx + cx, 0.225, tz + cz, g);
          steam.push(new THREE.Vector3(tx, 0.9, tz).add(origin));
        }
        // dominos sur la table d'El Hadj Moussa
        const dom = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.02, 0.12), MAT.color('#fafafa', 0.3), 10);
        for (let i = 0; i < 10; i++) dom.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-3.2 + i * 0.08, 0.79, 0.05 * (i % 2)));
        g.add(dom);
        // TV : match en direct
        const tv = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.25), new THREE.MeshStandardMaterial({ map: pitchTexture(), emissive: new THREE.Color('#ffffff'), emissiveMap: pitchTexture(), emissiveIntensity: 0.6 }));
        tv.position.set(-w / 2 + 0.15, 2.5, -1);
        tv.rotation.y = Math.PI / 2;
        tv.name = 'tv';
        g.add(tv);
        const menu = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.8), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
        menu.position.set(2.5, 2.6, -d / 2 + 0.12);
        g.add(menu);
        signs.push({ mesh: menu, key: 'menu_cafe' });
        break;
      }
      case 'restaurant': {
        counter(w - 3, -d / 2 + 2.2, 0, '#7a4a2a');
        for (let i = -1; i <= 1; i++) {
          const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.35, 0.5, 14), MAT.metal);
          pot.position.set(i * 1.2, 1.35, -d / 2 + 2.2);
          g.add(pot);
          steam.push(new THREE.Vector3(i * 1.2, 1.7, -d / 2 + 2.2).add(origin));
        }
        for (const [tx, tz] of [[-2.5, 1], [2.5, 1], [0, 2.8]]) {
          box(1.6, 0.06, 0.9, MAT.color('#e8dcc4', 0.5), tx, 0.75, tz, g);
          box(0.1, 0.75, 0.1, MAT.wood, tx, 0.375, tz, g);
          solid(1.6, 0.8, 0.9, tx, tz);
        }
        const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.1), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
        board.position.set(0, 2.7, -d / 2 + 0.12);
        g.add(board);
        signs.push({ mesh: board, key: 'gargote' });
        break;
      }
      case 'school': {
        const wb = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.6), new THREE.MeshStandardMaterial({ map: whiteboardTexture(), roughness: 0.2 }));
        wb.position.set(0, 2, -d / 2 + 0.12);
        g.add(wb);
        box(1.6, 0.8, 0.8, MAT.wood, 0, 0.4, -d / 2 + 2.3, g);
        solid(1.6, 0.8, 0.8, 0, -d / 2 + 2.3);
        for (let r = 0; r < 2; r++) for (let c = -1; c <= 1; c++) {
          box(1.2, 0.05, 0.6, MAT.color('#c9a46a', 0.6), c * 2.4 - 0.8, 0.72, r * 1.9 + 0.2, g);
          box(0.06, 0.72, 0.06, MAT.metal, c * 2.4 - 0.8, 0.36, r * 1.9 + 0.2, g);
          solid(1.2, 0.75, 0.6, c * 2.4 - 0.8, r * 1.9 + 0.2);
        }
        // bureau de la secrétaire
        box(0.9, 0.8, 2, MAT.color('#2e6b4f', 0.6), w / 2 - 1.4, 0.4, 1.5, g);
        solid(0.9, 0.8, 2, w / 2 - 1.4, 1.5);
        const stamp = box(0.12, 0.15, 0.12, MAT.color('#c0392b', 0.4), w / 2 - 1.4, 0.88, 1.2, g);
        stamp.name = 'stamp';
        break;
      }
      case 'pharmacy': {
        counter(w - 3, -d / 2 + 2.2, 0, '#ffffff');
        shelves(w - 1.5, -d / 2 + 0.45, 0, ['#ffffff', '#29c46a', '#2f6fa3', '#f4f4f4', '#e23b3b']);
        const cross = new THREE.Group();
        const m = new THREE.MeshStandardMaterial({ color: '#29c46a', emissive: new THREE.Color('#29e07a'), emissiveIntensity: 1 });
        cross.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.05), m), new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.05), m));
        cross.position.set(-w / 2 + 0.2, 2.6, 0);
        cross.rotation.y = Math.PI / 2;
        g.add(cross);
        break;
      }
      case 'post': {
        counter(w - 2, -d / 2 + 2.6, 0, '#e0b84a');
        for (let i = -1; i <= 1; i++) {
          const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshStandardMaterial({ color: '#cfe6f0', transparent: true, opacity: 0.35, roughness: 0.05 }));
          glass.position.set(i * 3, 1.75, -d / 2 + 2.6);
          g.add(glass);
        }
        // file d'attente : potelets et cordons
        for (let i = 0; i < 4; i++) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 1), MAT.color('#c9a646', 0.3, 0.8));
          post.position.set(-2 + i * 1.3, 0.5, 0.2);
          g.add(post);
        }
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.9), MAT.color('#8b1e1e'));
        rope.rotation.z = Math.PI / 2; rope.position.set(-0.05, 0.85, 0.2);
        g.add(rope);
        const ticket = box(0.5, 1.4, 0.4, MAT.color('#2f6fa3', 0.4), -w / 2 + 1, 0.7, 2.5, g);
        ticket.name = 'ticket-machine';
        break;
      }
      case 'garage': {
        // voiture sur pont élévateur et pile de pneus
        const lift = box(2.4, 0.2, 4.6, MAT.color('#c0392b', 0.5, 0.3), 2, 1.2, -1, g);
        lift.name = 'lift';
        box(0.25, 1.2, 0.25, MAT.metal, 0.8, 0.6, -3, g); box(0.25, 1.2, 0.25, MAT.metal, 3.2, 0.6, 1, g);
        const car = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, 4), MAT.color('#2a4f86', 0.3, 0.4));
        body.position.y = 0.5;
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2), MAT.glass);
        cabin.position.set(0, 1.2, -0.2);
        car.add(body, cabin);
        car.position.set(2, 1.3, -1);
        car.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
        g.add(car);
        solid(2.6, 2.5, 4.8, 2, -1);
        const tires = new THREE.InstancedMesh(new THREE.TorusGeometry(0.33, 0.14, 8, 16), MAT.color('#1b1b1d', 0.9), 6);
        for (let i = 0; i < 6; i++) tires.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(-w / 2 + 1, 0.15 + i * 0.28, -d / 2 + 1), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)));
        tires.castShadow = true;
        g.add(tires);
        solid(1, 1.8, 1, -w / 2 + 1, -d / 2 + 1);
        box(4, 2, 0.1, MAT.color('#5a5a5a', 0.8), -1, 1.8, -d / 2 + 0.15, g);
        break;
      }
      case 'apartment': {
        // cage d'escalier : marches, portes d'appartements, boîtes aux lettres
        for (let i = 0; i < 12; i++) {
          box(2.2, 0.25, 0.4, MAT.color('#e8e0d2', 0.6), -w / 2 + 1.4, 0.125 + i * 0.25, -d / 2 + 1 + i * 0.4, g);
        }
        solid(2.2, 3, 5, -w / 2 + 1.4, -d / 2 + 3.4);
        box(2.4, 0.15, 3, MAT.color('#e8e0d2', 0.6), -w / 2 + 1.4, 3.05, d / 2 - 3, g);
        for (const [x, z, r] of [[w / 2 - 0.12, -1, -Math.PI / 2], [w / 2 - 0.12, 2, -Math.PI / 2]] as const) {
          const dm = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), MAT.color('#6b3e26', 0.6));
          dm.position.set(x, 1.1, z); dm.rotation.y = r;
          g.add(dm);
        }
        const mail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.3, 0.2), MAT.color('#9aa3a8', 0.4, 0.5), 8);
        for (let i = 0; i < 8; i++) mail.setMatrixAt(i, new THREE.Matrix4().makeTranslation(1 + (i % 4) * 0.45, 1.3 + Math.floor(i / 4) * 0.35, -d / 2 + 0.2));
        g.add(mail);
        const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), MAT.color('#4f7f36', 0.9));
        plant.position.set(w / 2 - 0.8, 1, d / 2 - 1);
        const pot = box(0.6, 0.6, 0.6, MAT.terracotta, w / 2 - 0.8, 0.3, d / 2 - 1, g);
        pot.name = 'pot';
        g.add(plant);
        break;
      }
      default:
        break;
    }

    return {
      loc, group: g, origin,
      spawn: new THREE.Vector3(0, 0, d / 2 - 1.8).add(origin),
      exit: new THREE.Vector3(0, 0, d / 2 - 0.6).add(origin),
      size: { w, d, h }, steam, signs,
    };
  }
}

function pitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 144;
  const x = c.getContext('2d')!;
  x.fillStyle = '#2e8b3e'; x.fillRect(0, 0, 256, 144);
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'; x.fillRect(i * 32, 0, 32, 144); }
  x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(8, 8, 240, 128);
  x.beginPath(); x.moveTo(128, 8); x.lineTo(128, 136); x.stroke();
  x.beginPath(); x.arc(128, 72, 18, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 10; i++) { x.fillStyle = i < 5 ? '#ffffff' : '#c0392b'; x.beginPath(); x.arc(30 + Math.random() * 196, 20 + Math.random() * 104, 3, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(8, 8, 70, 16);
  x.fillStyle = '#fff'; x.font = 'bold 12px Cairo, sans-serif'; x.fillText('DZ 2 - 1', 14, 20);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function whiteboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, 512, 160);
  x.strokeStyle = '#9aa3a8'; x.lineWidth = 8; x.strokeRect(0, 0, 512, 160);
  x.fillStyle = '#1f4f8b'; x.textAlign = 'center'; x.direction = 'rtl';
  x.font = '700 40px "Noto Naskh Arabic", Cairo, serif';
  x.fillText('أَهْلًا وَسَهْلًا — مَرْحَبًا', 256, 60);
  x.fillStyle = '#c0392b'; x.font = '600 30px "Noto Naskh Arabic", Cairo, serif';
  x.fillText('وَاحِد ، اِثْنَان ، ثَلَاثَة', 256, 115);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
