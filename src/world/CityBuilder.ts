/**
 * Générateur du quartier : procédural (rues, immeubles de remplissage, mobilier)
 * + lieux clés placés « à la main » (data/locations.ts).
 * Les immeubles sont fusionnés par bloc (chunks) pour limiter les draw calls.
 */
import * as THREE from 'three';
import { GRID, ROAD_LINES, blockCenter, HERO_PLACEMENTS, type HeroPlacement, streetSignKey } from './CityLayout';
import { MAT, WALL_COLORS } from './Materials';
import { Batch, facadeBox, paint, place, rng } from './GeoUtils';
import { decorateFacade, SHOP_COLORS, type FacadeBatches, type ShopFront } from './FacadeDetails';
import { PropSet } from './Props';
import { physics } from '../core/Physics';
import { signTexture, graffitiTexture, labelTexture } from './Textures';
import { getPack } from '../language/registry';
import { arDisplay } from '../language/display';

export interface SignInfo { mesh: THREE.Mesh; key: string }
export interface DoorInfo { locationId: string; x: number; z: number; rotY: number }

interface Rect { x0: number; x1: number; z0: number; z1: number }
const overlaps = (a: Rect, b: Rect, m = 0.3) => a.x0 < b.x1 - m && a.x1 > b.x0 + m && a.z0 < b.z1 - m && a.z1 > b.z0 + m;

export class CityBuilder {
  root = new THREE.Group();
  chunks: THREE.Group[] = [];
  signs: SignInfo[] = [];
  doors: DoorInfo[] = [];
  props = new PropSet();
  /** Points d'apparition de chats/pigeons (cours, places). */
  animalSpots: THREE.Vector3[] = [];
  /** Boutiques générées dans les rez-de-chaussée (enseigne + place du commerçant). */
  shopFronts: ShopFront[] = [];
  private shopSignMats = new Map<string, THREE.MeshStandardMaterial>();
  /** Toutes les enseignes de boutique (pour la loupe ; une seule par type est régénérée). */
  shopSigns: SignInfo[] = [];
  /** Emplacement du bateau/mobilier dynamique etc. */
  private rand = rng(1962);

  build(scene: THREE.Scene): void {
    this.root.name = 'city';
    scene.add(this.root);
    this.buildGround();
    this.buildStreets();
    const occupied = new Map<string, Rect[]>();
    for (const hp of HERO_PLACEMENTS) this.buildHero(hp, occupied);
    for (let bx = 0; bx < GRID.blocks; bx++) for (let bz = 0; bz < GRID.blocks; bz++) this.buildBlock(bx, bz, occupied.get(`${bx},${bz}`) ?? []);
    this.buildOuterRing();
    this.buildSeafront();
    this.buildBackdrop();
    this.buildStreetProps();
    this.props.build(this.root);
    this.refreshSigns();
  }

  // ------------------------------------------------------------ sol et rues

  private buildGround(): void {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), MAT.color('#b9ab90', 1));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.root.add(ground);
  }

  private buildStreets(): void {
    const b = new Batch();
    const ext = GRID.origin - 30, len = -2 * GRID.origin + 60;
    const roadW = GRID.roadHalf * 2;
    // asphalte : bandes N-S et E-O (UV en mètres / 8)
    for (const L of ROAD_LINES) {
      for (const axis of ['x', 'z'] as const) {
        const geo = new THREE.PlaneGeometry(axis === 'x' ? roadW : len, axis === 'x' ? len : roadW);
        geo.rotateX(-Math.PI / 2);
        const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (axis === 'x' ? roadW : len) / 8, uv.getY(i) * (axis === 'x' ? len : roadW) / 8);
        place(geo, axis === 'x' ? L : ext + len / 2, 0.01 + (axis === 'x' ? 0 : 0.002), axis === 'x' ? ext + len / 2 : L);
        b.add(MAT.asphalt, geo);
      }
    }
    // trottoirs : un anneau surélevé autour de chaque bloc
    const sw = GRID.sidewalk;
    for (let bx = -1; bx <= GRID.blocks; bx++) for (let bz = -1; bz <= GRID.blocks; bz++) {
      if (bz === GRID.blocks) continue; // sud du boulevard = promenade
      const c = blockCenter(bx, bz);
      const outer = GRID.spacing / 2 - GRID.roadHalf;
      for (const [w, d, ox, oz] of [[outer * 2, sw, 0, outer - sw / 2], [outer * 2, sw, 0, -outer + sw / 2], [sw, outer * 2 - sw * 2, outer - sw / 2, 0], [sw, outer * 2 - sw * 2, -outer + sw / 2, 0]] as const) {
        const geo = new THREE.BoxGeometry(w, 0.16, d);
        const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(w, d) / 3, uv.getY(i) * Math.min(w, d) / 3);
        place(geo, c.x + ox, 0.08, c.z + oz);
        b.add(MAT.sidewalk, geo);
      }
      // cœur de bloc : pavés (cours intérieures)
      const inner = new THREE.PlaneGeometry(GRID.lotHalf * 2, GRID.lotHalf * 2).rotateX(-Math.PI / 2);
      place(inner, c.x, 0.03, c.z);
      b.add(MAT.cobble, inner);
    }
    // marquages : pointillés centraux et passages piétons
    const marks: THREE.BufferGeometry[] = [];
    for (const L of ROAD_LINES) {
      for (let k = 0; k < ROAD_LINES.length - 1; k++) {
        const a = ROAD_LINES[k] + GRID.roadHalf + 3, bb = ROAD_LINES[k + 1] - GRID.roadHalf - 3;
        for (let s = a; s < bb; s += 4) {
          marks.push(place(new THREE.PlaneGeometry(0.15, 2).rotateX(-Math.PI / 2), L, 0.025, s + 1));
          marks.push(place(new THREE.PlaneGeometry(2, 0.15).rotateX(-Math.PI / 2), s + 1, 0.025, L));
        }
      }
      for (const L2 of ROAD_LINES) {
        // passages piétons (4 par intersection)
        for (let i = -4; i <= 4; i++) {
          const off = GRID.roadHalf + 1.2;
          marks.push(place(new THREE.PlaneGeometry(0.5, 2).rotateX(-Math.PI / 2), L + i * 1.05, 0.026, L2 - off));
          marks.push(place(new THREE.PlaneGeometry(0.5, 2).rotateX(-Math.PI / 2), L + i * 1.05, 0.026, L2 + off));
          marks.push(place(new THREE.PlaneGeometry(2, 0.5).rotateX(-Math.PI / 2), L - off, 0.026, L2 + i * 1.05));
          marks.push(place(new THREE.PlaneGeometry(2, 0.5).rotateX(-Math.PI / 2), L + off, 0.026, L2 + i * 1.05));
        }
      }
    }
    marks.forEach((m) => b.add(MAT.marking, m));
    b.build(this.root, { castShadow: false, receiveShadow: true, name: 'streets' });
  }

  // ------------------------------------------------------------ lieux clés (extérieur)

  private buildHero(hp: HeroPlacement, occupied: Map<string, Rect[]>): void {
    const { loc } = hp;
    const key = `${loc.block[0]},${loc.block[1]}`;
    if (!occupied.has(key)) occupied.set(key, []);
    const [w, h, d] = loc.size;
    const swap = Math.abs(Math.sin(hp.rotY)) > 0.5;
    const ex = swap ? d : w, ez = swap ? w : d;
    occupied.get(key)!.push({ x0: hp.x - ex / 2, x1: hp.x + ex / 2, z0: hp.z - ez / 2, z1: hp.z + ez / 2 });

    if (loc.kind === 'outdoor') {
      if (loc.theme === 'market') this.buildMarket(hp);
      else if (loc.theme === 'transport') this.buildStation(hp);
      else if (loc.theme === 'park') this.buildPark(hp);
      return;
    }

    const g = new THREE.Group();
    g.position.set(hp.x, 0, hp.z);
    g.rotation.y = hp.rotY;
    g.name = `hero-${loc.id}`;
    // corps du bâtiment
    const body = new THREE.Mesh(facadeBox(w, h, d, loc.color), MAT.facade);
    body.position.y = h / 2;
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    // toit-terrasse et acrotère
    const roof = new THREE.Mesh(paint(new THREE.BoxGeometry(w + 0.4, 0.5, d + 0.4), '#e5dccb'), MAT.roof);
    roof.position.y = h + 0.25; roof.castShadow = true;
    g.add(roof);
    // balcons, plantes, linge sur la façade principale (au-dessus de l'enseigne)
    const det: FacadeBatches = { iron: new Batch(), deco: new Batch() };
    const hr = rng(4049 + Math.round(hp.x * 7 + hp.z * 13));
    decorateFacade(det, hr, 0, d / 2, 0, 1, w, h, false, 2);
    decorateFacade(det, hr, w / 2, 0, 1, 0, d, h, false, 1);
    decorateFacade(det, hr, -w / 2, 0, -1, 0, d, h, false, 1);
    det.iron.build(g, { castShadow: true, receiveShadow: false });
    det.deco.build(g, { castShadow: true });
    // rez-de-chaussée commerçant : vitrine, porte, store en toile, enseigne
    const front = d / 2 + 0.02;
    const shopBand = new THREE.Mesh(new THREE.BoxGeometry(w, 3.4, 0.1), MAT.color(loc.theme === 'apartment' ? '#d8cbb6' : '#2a2a2e', 0.6));
    shopBand.position.set(0, 1.7, front);
    g.add(shopBand);
    if (loc.theme !== 'apartment') {
      const vitrine = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, 2.2), MAT.glass);
      vitrine.position.set(-w * 0.18, 1.5, front + 0.07);
      g.add(vitrine);
      // store rayé
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.08, 1.6), new THREE.MeshStandardMaterial({ map: stripes(loc.color), roughness: 0.9 }));
      awning.position.set(0, 3.35, front + 0.75);
      awning.rotation.x = 0.28;
      awning.castShadow = true;
      g.add(awning);
    } else {
      // immeuble : arcade et boîtes aux lettres
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.18, 8, 16, Math.PI), MAT.white);
      arch.position.set(w * 0.22, 2.3, front + 0.1);
      g.add(arch);
    }
    // porte (lumineuse = interactive)
    const doorX = loc.theme === 'apartment' ? w * 0.22 : w * 0.28;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.4), new THREE.MeshStandardMaterial({ color: '#5a3a22', emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 0.15 }));
    door.position.set(doorX, 1.2, front + 0.08);
    g.add(door);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.07, 6, 18, Math.PI), MAT.faience);
    frame.position.set(doorX, 2.35, front + 0.1);
    g.add(frame);
    // enseigne
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - 1, 6.5), 1.6), new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.05 }));
    signMesh.position.set(0, 4.3, front + 0.15);
    signMesh.userData.signKey = loc.id;
    g.add(signMesh);
    this.signs.push({ mesh: signMesh, key: loc.id });
    // jardinières de part et d'autre
    const wp = new THREE.Vector3(-w / 2 + 0.6, 0, front + 0.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), hp.rotY).add(new THREE.Vector3(hp.x, 0, hp.z));
    this.props.add('planter', wp.x, wp.z, 0, 0.9);
    // terrasse du café
    if (loc.theme === 'cafe' || loc.theme === 'restaurant') {
      for (let i = 0; i < 3; i++) {
        const p = new THREE.Vector3(-w / 2 + 2 + i * 2.6, 0, front + 3.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), hp.rotY).add(new THREE.Vector3(hp.x, 0, hp.z));
        this.props.add('table', p.x, p.z, 0, 1, undefined, 0.16, false);
        this.props.add('chair', p.x + 0.6, p.z, -Math.PI / 2, 1, undefined, 0.16, false);
        this.props.add('chair', p.x - 0.6, p.z, Math.PI / 2, 1, undefined, 0.16, false);
      }
    }
    // néon pharmacie
    if (loc.theme === 'pharmacy') {
      const cross = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: '#29c46a', emissive: new THREE.Color('#29e07a'), emissiveIntensity: 1.2 });
      cross.add(new THREE.Mesh(new THREE.BoxGeometry(1, 0.32, 0.15), m), new THREE.Mesh(new THREE.BoxGeometry(0.32, 1, 0.15), m));
      cross.position.set(w / 2 - 0.8, 5.2, front + 0.5);
      g.add(cross);
    }
    this.root.add(g);
    g.updateMatrixWorld(true);
    // collision : boîte du bâtiment (on laisse un renfoncement devant la porte)
    physics.addBox(new THREE.Vector3(hp.x, h / 2, hp.z), new THREE.Vector3(w / 2, h / 2, d / 2), hp.rotY);
    this.doors.push({ locationId: loc.id, x: hp.door.x, z: hp.door.z, rotY: hp.rotY });
  }

  private buildMarket(hp: HeroPlacement): void {
    const [w, , d] = hp.loc.size;
    const g = new THREE.Group();
    g.position.set(hp.x, 0, hp.z);
    g.name = 'market';
    // halle couverte : toit en tuiles sur colonnes
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), MAT.terracotta);
    roof.position.y = 6.2; roof.castShadow = true;
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.01, w * 0.55, 2, 4, 1), MAT.terracotta);
    ridge.rotation.y = Math.PI / 4; ridge.scale.set(1, 1, d / w); ridge.position.y = 7.4; ridge.castShadow = true;
    g.add(roof, ridge);
    for (let i = 0; i <= 5; i++) for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 6, 10), MAT.white);
      const x = -w / 2 + 0.5 + i * ((w - 1) / 5), z = sz * (d / 2 - 0.5);
      col.position.set(x, 3, z); col.castShadow = true;
      g.add(col);
      physics.addCylinder(new THREE.Vector3(hp.x + x, 3, hp.z + z), 3, 0.3);
    }
    // sol zellige
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), MAT.zellige);
    floor.position.y = 0.05; floor.receiveShadow = true;
    (MAT.zellige.map as THREE.Texture).repeat.set(6, 6);
    g.add(floor);
    // étals : deux rangées
    const produce = ['#d8342c', '#e0a030', '#7a4a2a', '#f0e6c0', '#4f8f36', '#ff8c1a', '#8a2be2', '#c0c0c0'];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      const sx = -7.5 + i * 5, sz = r === 0 ? -3 : 4;
      const table = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 1.3), MAT.wood);
      table.position.set(sx, 0.45, sz); table.castShadow = table.receiveShadow = true;
      g.add(table);
      physics.addBox(new THREE.Vector3(hp.x + sx, 0.45, hp.z + sz), new THREE.Vector3(1.9, 0.45, 0.65));
      for (let k = 0; k < 4; k++) {
        const pile = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), MAT.color(produce[(i * 4 + k + r * 3) % produce.length], 0.6));
        pile.scale.set(1, 0.8, 0.9);
        pile.position.set(sx - 1.4 + k * 0.95, 0.9, sz);
        g.add(pile);
      }
      const price = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.25), new THREE.MeshBasicMaterial({ map: labelTexture(`${[120, 70, 60, 30, 200, 400, 600, 90][(i + r * 4) % 8]} DA`) }));
      price.position.set(sx, 1.2, sz + 0.67);
      g.add(price);
    }
    // enseigne d'entrée
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.8), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
    sign.position.set(0, 5.2, d / 2 + 0.05);
    sign.userData.signKey = 'market';
    g.add(sign);
    this.signs.push({ mesh: sign, key: 'market' });
    this.root.add(g);
    for (let i = 0; i < 6; i++) this.props.add('crate', hp.x - w / 2 + 2 + i * 4.3, hp.z + d / 2 - 1.5, this.rand() * 0.5, 1, undefined, 0, false);
    this.animalSpots.push(new THREE.Vector3(hp.x + 9, 0, hp.z + 8), new THREE.Vector3(hp.x - 9, 0, hp.z - 8));
  }

  private buildStation(hp: HeroPlacement): void {
    const [w, , d] = hp.loc.size;
    const g = new THREE.Group();
    g.position.set(hp.x, 0, hp.z);
    g.name = 'station';
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(w + 4, d + 4).rotateX(-Math.PI / 2), MAT.sidewalk);
    plaza.position.y = 0.06; plaza.receiveShadow = true;
    g.add(plaza);
    // abri de bus
    const shelter = new THREE.Group();
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6, 0.15, 2.2), MAT.faience);
    roof.position.y = 2.8;
    const back = new THREE.Mesh(new THREE.BoxGeometry(6, 2.4, 0.08), MAT.glass);
    back.position.set(0, 1.4, -1);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 0.5), MAT.wood);
    bench.position.set(0, 0.5, -0.6);
    for (const x of [-2.9, 2.9]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8), MAT.metal); p.position.set(x, 1.4, 0.9); shelter.add(p); }
    shelter.add(roof, back, bench);
    shelter.position.set(5, 0, -6);
    shelter.rotation.y = -Math.PI / 2;
    shelter.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
    g.add(shelter);
    physics.addBox(new THREE.Vector3(hp.x + 5 + 1, 1.4, hp.z - 6), new THREE.Vector3(0.1, 1.4, 3));
    // panneaux
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.6), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
    sign.position.set(0, 4, -d / 2);
    sign.userData.signKey = 'station';
    const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.8), MAT.iron); post1.position.set(-3.4, 2.4, -d / 2 - 0.05);
    const post2 = post1.clone(); post2.position.x = 3.4;
    g.add(sign, post1, post2);
    this.signs.push({ mesh: sign, key: 'station' });
    const stop = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
    stop.position.set(7.5, 2.6, -2.8); stop.rotation.y = -Math.PI / 2;
    stop.userData.signKey = 'bus_stop';
    g.add(stop);
    this.signs.push({ mesh: stop, key: 'bus_stop' });
    this.root.add(g);
    // véhicules stationnés (décor) : taxis jaunes et un bus
    this.props.add('car', hp.x - 7, hp.z - 3, 0, 1, '#f2c230');
    this.props.add('car', hp.x - 7, hp.z + 3.5, 0, 1, '#f2c230');
    this.props.add('car', hp.x - 2, hp.z + 6, Math.PI / 2, 1, '#f2c230');
    this.props.add('palm', hp.x - 10, hp.z - 8, 0, 0.9);
    this.props.add('palm', hp.x + 10, hp.z + 8, 0, 1);
    this.props.add('bench', hp.x + 1, hp.z + 8, Math.PI, 1);
  }

  private buildPark(hp: HeroPlacement): void {
    const [w, , d] = hp.loc.size;
    const g = new THREE.Group();
    g.position.set(hp.x, 0, hp.z);
    g.name = 'park';
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), MAT.grass);
    (MAT.grass.map as THREE.Texture).repeat.set(8, 8);
    lawn.position.y = 0.05; lawn.receiveShadow = true;
    g.add(lawn);
    // allées en croix
    for (const rot of [0, Math.PI / 2]) {
      const path = new THREE.Mesh(new THREE.PlaneGeometry(3, d).rotateX(-Math.PI / 2), MAT.sidewalk);
      path.rotation.y = rot; path.position.y = 0.07; path.receiveShadow = true;
      g.add(path);
    }
    // fontaine en zellige
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.7, 24), MAT.zellige);
    basin.position.y = 0.35; basin.castShadow = basin.receiveShadow = true;
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.8, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3b8fb8', roughness: 0.05, metalness: 0.3 }));
    water.position.y = 0.66;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 1.6, 12), MAT.white);
    spout.position.y = 1.2;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.4, 0.4, 16), MAT.zellige);
    bowl.position.y = 2.1;
    g.add(basin, water, spout, bowl);
    physics.addCylinder(new THREE.Vector3(hp.x, 0.5, hp.z), 0.5, 3.1);
    // mini-terrain de foot (cages)
    for (const sx of [-1, 1]) {
      const goal = new THREE.Group();
      const m = MAT.white;
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6), m); p1.position.set(-1.5, 0.8, 0);
      const p2 = p1.clone(); p2.position.x = 1.5;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3), m); bar.rotation.z = Math.PI / 2; bar.position.y = 1.6;
      goal.add(p1, p2, bar);
      goal.position.set(8, 0, 6 + sx * 6);
      goal.rotation.y = sx > 0 ? Math.PI : 0;
      g.add(goal);
    }
    this.root.add(g);
    for (const [px, pz] of [[-10, -10], [10, -10], [-10, 10], [-12, 0], [12, 0], [0, -12]]) this.props.add('palm', hp.x + px, hp.z + pz, this.rand() * 6, 0.9 + this.rand() * 0.3);
    for (const [px, pz] of [[-6, -10], [6, -11], [-11, 6]]) this.props.add('olive', hp.x + px, hp.z + pz, this.rand() * 6, 1);
    for (const [px, pz, r] of [[-5, 4, 0], [5, -4, Math.PI], [-4, -5, Math.PI / 2], [4, 5, -Math.PI / 2]]) this.props.add('bench', hp.x + px, hp.z + pz, r, 1);
    this.animalSpots.push(new THREE.Vector3(hp.x - 7, 0, hp.z + 8), new THREE.Vector3(hp.x + 3, 0, hp.z - 6), new THREE.Vector3(hp.x - 3, 0, hp.z + 3));
  }

  // ------------------------------------------------------------ immeubles de remplissage

  private buildBlock(bx: number, bz: number, occupied: Rect[]): void {
    const c = blockCenter(bx, bz);
    const chunk = new THREE.Group();
    chunk.name = `chunk-${bx}-${bz}`;
    chunk.userData.center = new THREE.Vector3(c.x, 0, c.z);
    const centerHero = HERO_PLACEMENTS.find((h) => h.loc.block[0] === bx && h.loc.block[1] === bz && h.loc.side === 'center');
    const casbah = bx === 0 && bz === 0;
    const batch = new Batch();
    const roofs = new Batch();
    const details: FacadeBatches = { iron: new Batch(), deco: new Batch() };
    // générateur séparé : décorer ne décale pas la disposition des immeubles
    const drand = rng(9173 + bx * 131 + bz * 17);
    const L = GRID.lotHalf;
    const rects: Rect[] = [...occupied];

    const tryPlace = (x: number, z: number, w: number, d: number, floors: number, face?: [number, number]) => {
      const r: Rect = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
      if (r.x0 < c.x - L - 0.01 || r.x1 > c.x + L + 0.01 || r.z0 < c.z - L - 0.01 || r.z1 > c.z + L + 0.01) return false;
      if (rects.some((o) => overlaps(o, r))) return false;
      rects.push(r);
      const h = floors * 3 + 0.4;
      const color = casbah ? (this.rand() < 0.8 ? '#f7f4ee' : '#e8e2d2') : WALL_COLORS[Math.floor(this.rand() * WALL_COLORS.length)];
      batch.add(MAT.facade, place(facadeBox(w, h, d, color), x, h / 2, z));
      roofs.add(MAT.roof, place(paint(new THREE.BoxGeometry(w + 0.3, 0.45, d + 0.3), '#e0d7c6'), x, h + 0.22, z));
      // acrotère / détails de toit : parfois un réservoir d'eau ou une parabole
      if (this.rand() < 0.35) roofs.add(MAT.roof, place(paint(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 8), '#cfd3d6'), x + (this.rand() - 0.5) * w * 0.5, h + 1, z + (this.rand() - 0.5) * d * 0.5));
      if (this.rand() < 0.25) roofs.add(MAT.roof, place(paint(new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#f0f0f0'), x, h + 0.45, z, 0, 1, 1, 1));
      physics.addBox(new THREE.Vector3(x, h / 2, z), new THREE.Vector3(w / 2, h / 2, d / 2));
      // décor 3D sur chaque face qui donne sur la rue (périmètre du bloc)
      const faces: [number, number, boolean][] = [
        [1, 0, r.x1 >= c.x + L - 0.05], [-1, 0, r.x0 <= c.x - L + 0.05],
        [0, 1, r.z1 >= c.z + L - 0.05], [0, -1, r.z0 <= c.z - L + 0.05],
      ];
      const shop = !casbah && drand() < 0.45;
      for (const [nx, nz, onStreet] of faces) {
        if (!onStreet) continue;
        const fw = nx !== 0 ? d : w;
        const off = (nx !== 0 ? w : d) / 2;
        const front = decorateFacade(details, drand, x + nx * off, z + nz * off, nx, nz, fw, h, shop && (face ? face[0] === nx && face[1] === nz : true));
        if (front) this.addShopSign(front, chunk);
      }
      return true;
    };

    if (centerHero) {
      // bloc « place » : quelques arbres en bordure
      for (let i = -2; i <= 2; i++) this.props.add(i % 2 === 0 ? 'tree' : 'olive', c.x + i * 6, c.z - L + 0.5, this.rand() * 6, 0.9);
    } else if (casbah) {
      // casbah : petites maisons blanches serrées, ruelles étroites, minaret
      for (let gx = -L + 2.5; gx < L; gx += 5.2) for (let gz = -L + 2.5; gz < L; gz += 5.2) {
        if (Math.abs(gx) < 3 && Math.abs(gz) < 3) continue;
        if (this.rand() < 0.12) continue;
        tryPlace(c.x + gx, c.z + gz, 4 + this.rand() * 0.6, 4 + this.rand() * 0.6, 1 + Math.floor(this.rand() * 3));
      }
      this.buildMinaret(c.x, c.z);
      this.animalSpots.push(new THREE.Vector3(c.x + 2.5, 0, c.z - 6), new THREE.Vector3(c.x - 6, 0, c.z + 2.5));
    } else {
      // rangées sur les 4 côtés
      const sides: ('south' | 'north' | 'east' | 'west')[] = ['south', 'north', 'east', 'west'];
      for (const side of sides) {
        let s = -L;
        while (s < L - 4) {
          const w = 7 + this.rand() * 6;
          const d = 8 + this.rand() * 4;
          const floors = 2 + Math.floor(this.rand() * 4);
          let x = c.x, z = c.z, bw = w, bd = d;
          if (side === 'south') { x = c.x + s + w / 2; z = c.z + L - d / 2; }
          if (side === 'north') { x = c.x + s + w / 2; z = c.z - L + d / 2; }
          if (side === 'east') { x = c.x + L - d / 2; z = c.z + s + w / 2; bw = d; bd = w; }
          if (side === 'west') { x = c.x - L + d / 2; z = c.z + s + w / 2; bw = d; bd = w; }
          const face: [number, number] = side === 'south' ? [0, 1] : side === 'north' ? [0, -1] : side === 'east' ? [1, 0] : [-1, 0];
          if (tryPlace(x, z, Math.min(bw, 2 * L), Math.min(bd, 2 * L), floors, face)) s += w; else s += 1;
        }
      }
      // cour intérieure : un olivier et des chats
      this.props.add('olive', c.x, c.z, this.rand() * 6, 1.1);
      this.animalSpots.push(new THREE.Vector3(c.x + 1.5, 0, c.z + 1.5));
    }
    batch.build(chunk);
    roofs.build(chunk, { castShadow: true });
    details.iron.build(chunk, { castShadow: true, receiveShadow: false, name: 'facade-iron' });
    details.deco.build(chunk, { castShadow: true, name: 'facade-deco' });
    this.root.add(chunk);
    this.chunks.push(chunk);
  }

  private buildMinaret(x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 16, 2.6), MAT.white);
    tower.position.y = 8;
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.2, 2.75), MAT.zellige);
    band.position.y = 13.5;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3, 1.4), MAT.white);
    top.position.y = 17.5;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.color('#3f8a5a', 0.5));
    dome.position.y = 19;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4), MAT.color('#d4a017', 0.3, 0.8));
    finial.position.y = 20.4;
    const cupola = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.white);
    cupola.position.set(3.5, 4, 0);
    const base = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 6), MAT.white);
    base.position.set(3.5, 2, 0);
    for (const m of [tower, band, top, dome, cupola, base]) { m.castShadow = true; m.receiveShadow = true; }
    g.add(tower, band, top, dome, finial, cupola, base);
    this.root.add(g);
    physics.addBox(new THREE.Vector3(x + 2, 4, z), new THREE.Vector3(4.5, 4, 3.2));
  }

  /** Ceinture d'immeubles plus hauts au-delà de la grille (silhouette urbaine). */
  private buildOuterRing(): void {
    const batch = new Batch();
    const roofs = new Batch();
    const chunk = new THREE.Group();
    chunk.name = 'outer-ring';
    chunk.userData.always = true;
    const edge = -GRID.origin + GRID.roadHalf + GRID.sidewalk;
    const addRow = (fixed: number, axis: 'x' | 'z', dir: number) => {
      let s = GRID.origin - 20;
      const sEnd = axis === 'z' ? 84 : -GRID.origin + 20; // ne pas empiéter sur le front de mer
      while (s < sEnd) {
        const w = Math.min(8 + this.rand() * 8, sEnd - s), d = 12 + this.rand() * 6, floors = 4 + Math.floor(this.rand() * 5);
        if (w < 3) break;
        const h = floors * 3 + 0.4;
        const x = axis === 'x' ? s + w / 2 : fixed + dir * d / 2;
        const z = axis === 'x' ? fixed + dir * d / 2 : s + w / 2;
        const bw = axis === 'x' ? w : d, bd = axis === 'x' ? d : w;
        batch.add(MAT.facade, place(facadeBox(bw, h, bd, WALL_COLORS[Math.floor(this.rand() * WALL_COLORS.length)]), x, h / 2, z));
        roofs.add(MAT.roof, place(paint(new THREE.BoxGeometry(bw + 0.3, 0.45, bd + 0.3), '#ddd3c1'), x, h + 0.22, z));
        physics.addBox(new THREE.Vector3(x, h / 2, z), new THREE.Vector3(bw / 2, h / 2, bd / 2));
        s += w;
      }
    };
    addRow(-edge, 'x', -1);
    addRow(-edge, 'z', -1);
    addRow(edge, 'z', 1);
    batch.build(chunk);
    roofs.build(chunk);
    this.root.add(chunk);
  }

  // ------------------------------------------------------------ front de mer

  private buildSeafront(): void {
    const z0 = -GRID.origin + GRID.roadHalf; // bord sud du boulevard (z=93)
    const zP = z0 + 15; // fin de la promenade
    const len = 360;
    const prom = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, zP - z0), MAT.sidewalk);
    const uv = prom.geometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 3, uv.getY(i) * 5);
    prom.position.set(0, 0.1, (z0 + zP) / 2);
    prom.receiveShadow = true;
    this.root.add(prom);
    // balustrade blanche
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 0.25), MAT.white);
    rail.position.set(0, 1.05, zP);
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.4), MAT.white);
    railBase.position.set(0, 0.25, zP);
    this.root.add(rail, railBase);
    const balusters = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, 0.7, 6), MAT.white, Math.floor(len / 0.6));
    for (let i = 0; i < balusters.count; i++) balusters.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-len / 2 + i * 0.6, 0.7, zP));
    balusters.castShadow = true;
    this.root.add(balusters);
    physics.addBox(new THREE.Vector3(0, 1, zP), new THREE.Vector3(len / 2, 1, 0.3));
    // plage en contrebas
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(len, 60).rotateX(-Math.PI / 2), MAT.sand);
    (MAT.sand.map as THREE.Texture).repeat.set(40, 8);
    beach.position.set(0, -0.6, zP + 30);
    beach.receiveShadow = true;
    this.root.add(beach);
    // palmiers et lampadaires de la promenade
    for (let x = -170; x <= 170; x += 14) {
      this.props.add('palm', x, z0 + 9, this.rand() * 6, 0.9 + this.rand() * 0.25);
      if (Math.round(x / 14) % 2 === 0) this.props.add('lamp', x + 7, zP - 1.2, Math.PI, 1);
      if (Math.round(x / 14) % 3 === 0) this.props.add('bench', x + 3, zP - 2, Math.PI, 1);
    }
    // parasols sur la plage
    for (let i = 0; i < 18; i++) this.props.add('umbrella', -120 + i * 14 + this.rand() * 6, zP + 8 + this.rand() * 10, this.rand() * 3, 1, undefined, -0.6, false);
    // phare / jetée au loin
    const jetty = new THREE.Mesh(new THREE.BoxGeometry(6, 1.5, 70), MAT.stone);
    jetty.position.set(140, 0, zP + 60);
    const light = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 14, 12), MAT.white);
    light.position.set(140, 7, zP + 95);
    const lightTop = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1.5, 12), new THREE.MeshStandardMaterial({ color: '#c0392b', emissive: new THREE.Color('#ffcc66'), emissiveIntensity: 0.3 }));
    lightTop.position.set(140, 14.7, zP + 95);
    lightTop.name = 'lighthouse-lamp';
    for (const m of [jetty, light, lightTop]) { m.castShadow = true; this.root.add(m); }
    this.animalSpots.push(new THREE.Vector3(-30, 0, z0 + 6), new THREE.Vector3(40, 0, z0 + 5));
  }

  /** Collines et silhouette lointaine au nord (pas de collision). */
  private buildBackdrop(): void {
    for (let i = 0; i < 14; i++) {
      const r = 50 + this.rand() * 60;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, 30 + this.rand() * 35, 7, 2), i % 3 === 0 ? MAT.hill : MAT.color('#b9a26a', 1));
      hill.position.set(-300 + i * 48 + this.rand() * 20, 5, -220 - this.rand() * 80);
      this.root.add(hill);
    }
    // quelques tours blanches lointaines (Alger « la blanche »)
    const far = new Batch();
    for (let i = 0; i < 40; i++) {
      const w = 6 + this.rand() * 8, h = 10 + this.rand() * 25;
      far.add(MAT.facade, place(facadeBox(w, h, w, '#f6f1e6'), -260 + i * 13 + this.rand() * 5, h / 2 + 8, -170 - this.rand() * 50));
    }
    far.build(this.root, { castShadow: false });
  }

  // ------------------------------------------------------------ mobilier de rue

  private buildStreetProps(): void {
    const off = GRID.roadHalf + 0.6;
    for (let i = 0; i < ROAD_LINES.length; i++) {
      const L = ROAD_LINES[i];
      for (let s = GRID.origin; s <= -GRID.origin; s += 18) {
        if (ROAD_LINES.some((r) => Math.abs(r - s) < 8)) continue;
        // lampadaires en quinconce
        this.props.add('lamp', L + off, s, -Math.PI / 2, 1);
        this.props.add('lamp', s + 9, L - off, Math.PI, 1);
        // ficus d'alignement et voitures garées
        if (this.rand() < 0.5) this.props.add('tree', L - off - 0.2, s + 6, this.rand() * 6, 0.8 + this.rand() * 0.3);
        if (this.rand() < 0.55) this.props.add('car', L - GRID.roadHalf + 1.2, s + 3, 0);
        if (this.rand() < 0.45) this.props.add('car', s + 3, L + GRID.roadHalf - 1.2, Math.PI / 2);
        if (this.rand() < 0.3) this.props.add('bin', L + off, s + 4, 0, 1, undefined, 0.16, false);
      }
    }
    // feux tricolores aux intersections intérieures
    for (let i = 1; i < ROAD_LINES.length - 1; i++) for (let j = 1; j < ROAD_LINES.length - 1; j++) {
      this.props.add('trafficLight', ROAD_LINES[i] + GRID.roadHalf + 0.5, ROAD_LINES[j] + GRID.roadHalf + 0.5, 0, 1, undefined, 0.16, false);
      this.props.add('trafficLight', ROAD_LINES[i] - GRID.roadHalf - 0.5, ROAD_LINES[j] - GRID.roadHalf - 0.5, Math.PI, 1, undefined, 0.16, false);
    }
    // plaques de rue aux coins
    for (let i = 0; i < ROAD_LINES.length - 1; i++) {
      for (const axis of ['x', 'z'] as const) {
        const key = streetSignKey(axis, i);
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.5 }));
        const L = ROAD_LINES[i] + GRID.roadHalf + 3.2;
        if (axis === 'x') { plate.position.set(ROAD_LINES[1] - GRID.roadHalf - 0.1, 3.2, L); plate.rotation.y = -Math.PI / 2; }
        else { plate.position.set(L, 3.2, ROAD_LINES[1] - GRID.roadHalf - 0.1); plate.rotation.y = Math.PI; }
        plate.userData.signKey = key;
        this.root.add(plate);
        this.signs.push({ mesh: plate, key });
      }
    }
    // graffitis traduisibles (secrets)
    const graffiti: [string, number, number, number, string][] = [
      ['graffiti_1', blockCenter(0, 1).x - GRID.lotHalf - 0.06, 2.2, blockCenter(0, 1).z, '#e23b5a'],
      ['graffiti_2', blockCenter(3, 2).x + GRID.lotHalf + 0.06, 2.2, blockCenter(3, 2).z + 4, '#2e8b57'],
      ['graffiti_3', blockCenter(1, 3).x - 6, 2.2, blockCenter(1, 3).z + GRID.lotHalf + 0.06, '#1f6fd0'],
    ];
    for (const [key, x, y, z, color] of graffiti) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.9, color: '#ffffff' }));
      mesh.position.set(x, y, z);
      mesh.rotation.y = x < blockCenter(1, 1).x - 30 ? -Math.PI / 2 : x > 40 ? Math.PI / 2 : 0;
      mesh.userData.signKey = key;
      mesh.userData.graffitiColor = color;
      this.root.add(mesh);
      this.signs.push({ mesh, key });
    }
  }

  /** Enseigne d'une boutique : un matériau partagé par type (une seule texture à régénérer). */
  private addShopSign(f: ShopFront, parent: THREE.Object3D): void {
    const key = `shop_${f.type}`;
    let mat = this.shopSignMats.get(key);
    const first = !mat;
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ roughness: 0.55, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.05 });
      this.shopSignMats.set(key, mat);
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(f.signW, f.signW / 4.2), mat);
    mesh.position.copy(f.sign);
    mesh.rotation.y = f.rot;
    mesh.userData.signKey = key;
    mesh.userData.shopColor = SHOP_COLORS[f.type][0];
    parent.add(mesh);
    this.shopFronts.push(f);
    this.shopSigns.push({ mesh, key });
    if (first) this.signs.push({ mesh, key });
  }

  /** (Re)génère les textures de toutes les enseignes dans la langue courante. */
  refreshSigns(): void {
    const pack = getPack();
    for (const s of this.signs) {
      const txt = pack.signs[s.key];
      if (!txt) continue;
      const mat = s.mesh.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      if (s.key.startsWith('graffiti')) mat.map = graffitiTexture(arDisplay(txt), s.mesh.userData.graffitiColor as string);
      else if (s.key.startsWith('street')) mat.map = signTexture(arDisplay(txt), txt.tr, { bg: '#1f4f8b', accent: '#f4efe6', w: 384, h: 128 });
      else if (s.key === 'bus_stop') mat.map = signTexture(arDisplay(txt), txt.tr, { bg: '#2e8b57', w: 256, h: 128 });
      else if (s.mesh.userData.shopColor) mat.map = signTexture(arDisplay(txt), txt.fr, { bg: s.mesh.userData.shopColor as string, w: 512, h: 122 });
      else mat.map = signTexture(arDisplay(txt), txt.fr, { bg: s.key === 'pharmacy' ? '#1f8b4c' : s.key === 'bakery' ? '#8a4b1f' : s.key === 'cafe' ? '#3a2a1f' : '#1f6f8b' });
      mat.needsUpdate = true;
    }
  }
}

/** Toile de store rayée (couleur de façade + blanc). */
function stripes(color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const x = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f6f1e6' : new THREE.Color(color).offsetHSL(0, 0.2, -0.25).getStyle(); x.fillRect(i * 16, 0, 16, 32); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
