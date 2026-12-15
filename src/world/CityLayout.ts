/**
 * Plan du quartier « Bab El Bahr » (données pures, sans Three.js) :
 * grille 4×4 de blocs, rues, intersections, emplacements des lieux clés,
 * graphe des trottoirs (piétons + GPS) et voies de circulation.
 */
import { LOCATIONS } from '../data/locations';
import type { LocationDef } from '../data/schemas';

export const GRID = {
  blocks: 4,
  spacing: 44,
  roadHalf: 5,
  sidewalk: 3,
  origin: -88,
  /** Demi-taille constructible d'un bloc (du centre au bord du trottoir). */
  lotHalf: 14,
  seaZ: 122,
  promenadeZ: 96,
};

export const ROAD_LINES = Array.from({ length: GRID.blocks + 1 }, (_, i) => GRID.origin + i * GRID.spacing);

export function blockCenter(bx: number, bz: number): { x: number; z: number } {
  return { x: GRID.origin + GRID.spacing / 2 + bx * GRID.spacing, z: GRID.origin + GRID.spacing / 2 + bz * GRID.spacing };
}

export interface HeroPlacement {
  loc: LocationDef;
  /** Centre du bâtiment. */
  x: number; z: number;
  /** Rotation Y : la façade (local +z) fait face à la rue. */
  rotY: number;
  /** Point devant la porte (sur le trottoir). */
  door: { x: number; z: number };
  /** Étendue le long du côté du bloc occupé [min, max] (coordonnée le long de la façade). */
  span: [number, number];
}

const SIDE_ROT: Record<string, number> = { south: 0, north: Math.PI, east: Math.PI / 2, west: -Math.PI / 2 };

export function placeLocation(loc: LocationDef): HeroPlacement {
  const c = blockCenter(loc.block[0], loc.block[1]);
  const [w, , d] = loc.size;
  const L = GRID.lotHalf;
  if (loc.side === 'center') {
    return { loc, x: c.x, z: c.z, rotY: 0, door: { x: c.x, z: c.z + d / 2 + 1 }, span: [-L, L] };
  }
  const along = loc.offset * (L - w / 2);
  const rotY = SIDE_ROT[loc.side];
  let x = c.x, z = c.z, door = { x: 0, z: 0 };
  switch (loc.side) {
    case 'south': x += along; z += L - d / 2; door = { x, z: c.z + L + 1.2 }; break;
    case 'north': x -= along; z -= L - d / 2; door = { x, z: c.z - L - 1.2 }; break;
    case 'east': x += L - d / 2; z -= along; door = { x: c.x + L + 1.2, z }; break;
    case 'west': x -= L - d / 2; z += along; door = { x: c.x - L - 1.2, z }; break;
  }
  const centerAlong = loc.side === 'south' || loc.side === 'north' ? x - c.x : z - c.z;
  return { loc, x, z, rotY, door, span: [centerAlong - w / 2, centerAlong + w / 2] };
}

export const HERO_PLACEMENTS: HeroPlacement[] = LOCATIONS.map(placeLocation);
export const PLACEMENT_BY_ID: Record<string, HeroPlacement> = Object.fromEntries(HERO_PLACEMENTS.map((p) => [p.loc.id, p]));

/** Origine des intérieurs (zone hors carte, reliée par fondu). */
export function interiorOrigin(index: number): { x: number; z: number } {
  return { x: 600 + (index % 4) * 50, z: -150 + Math.floor(index / 4) * 50 };
}

// ------------------------------------------------------------------ Graphe des trottoirs

export interface NavNode { id: number; x: number; z: number; links: number[] }

/**
 * Nœuds aux coins de trottoir de chaque intersection (4 par intersection),
 * reliés le long des trottoirs et par des passages piétons.
 */
export function buildSidewalkGraph(): NavNode[] {
  const nodes: NavNode[] = [];
  const off = GRID.roadHalf + GRID.sidewalk / 2;
  const key = new Map<string, number>();
  const add = (x: number, z: number) => {
    const k = `${x.toFixed(1)},${z.toFixed(1)}`;
    if (key.has(k)) return key.get(k)!;
    const id = nodes.length;
    nodes.push({ id, x, z, links: [] });
    key.set(k, id);
    return id;
  };
  const link = (a: number, b: number) => { if (!nodes[a].links.includes(b)) nodes[a].links.push(b); if (!nodes[b].links.includes(a)) nodes[b].links.push(a); };
  const n = ROAD_LINES.length;
  const corner: number[][][] = [];
  for (let i = 0; i < n; i++) {
    corner[i] = [];
    for (let j = 0; j < n; j++) {
      const X = ROAD_LINES[i], Z = ROAD_LINES[j];
      // ordre : NW, NE, SE, SW
      corner[i][j] = [add(X - off, Z - off), add(X + off, Z - off), add(X + off, Z + off), add(X - off, Z + off)];
      const [nw, ne, se, sw] = corner[i][j];
      // passages piétons autour de l'intersection
      link(nw, ne); link(ne, se); link(se, sw); link(sw, nw);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [, ne, se] = corner[i][j];
    if (i + 1 < n) { const [nw2, , , sw2] = corner[i + 1][j]; link(ne, nw2); link(se, sw2); }
    if (j + 1 < n) { const [nw2, ne2] = corner[i][j + 1]; const [, , se1, sw1] = corner[i][j]; link(sw1, nw2); link(se1, ne2); }
  }
  // promenade du front de mer (au sud du boulevard)
  const pz = GRID.promenadeZ;
  let prev = -1;
  for (let i = 0; i < n; i++) {
    const id = add(ROAD_LINES[i], pz);
    link(id, corner[i][n - 1][2]); link(id, corner[i][n - 1][3]);
    if (prev >= 0) link(prev, id);
    prev = id;
  }
  return nodes;
}

export function nearestNode(nodes: NavNode[], x: number, z: number): NavNode {
  let best = nodes[0], bd = Infinity;
  for (const nd of nodes) { const d = (nd.x - x) ** 2 + (nd.z - z) ** 2; if (d < bd) { bd = d; best = nd; } }
  return best;
}

/** A* sur le graphe des trottoirs. */
export function findPath(nodes: NavNode[], from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number }[] {
  const start = nearestNode(nodes, from.x, from.z), goal = nearestNode(nodes, to.x, to.z);
  const open = new Set([start.id]);
  const came = new Map<number, number>();
  const g = new Map<number, number>([[start.id, 0]]);
  const h = (id: number) => Math.hypot(nodes[id].x - goal.x, nodes[id].z - goal.z);
  const f = new Map<number, number>([[start.id, h(start.id)]]);
  while (open.size) {
    let cur = -1, cf = Infinity;
    for (const id of open) { const v = f.get(id) ?? Infinity; if (v < cf) { cf = v; cur = id; } }
    if (cur === goal.id) {
      const path = [{ x: to.x, z: to.z }];
      let c = cur;
      while (c !== undefined) { path.push({ x: nodes[c].x, z: nodes[c].z }); c = came.get(c)!; }
      path.push({ x: from.x, z: from.z });
      return path.reverse();
    }
    open.delete(cur);
    for (const nb of nodes[cur].links) {
      const tg = (g.get(cur) ?? Infinity) + Math.hypot(nodes[cur].x - nodes[nb].x, nodes[cur].z - nodes[nb].z);
      if (tg < (g.get(nb) ?? Infinity)) { came.set(nb, cur); g.set(nb, tg); f.set(nb, tg + h(nb)); open.add(nb); }
    }
  }
  return [from, to];
}

// ------------------------------------------------------------------ Voies de circulation

export interface Lane { id: number; ax: number; az: number; bx: number; bz: number; dir: [number, number]; next: number[]; light: number }
export interface Intersection { id: number; x: number; z: number; i: number; j: number }

/**
 * Chaque tronçon de rue entre deux intersections porte deux voies (une par sens, conduite à droite).
 * light = index de l'intersection à l'arrivée (feu tricolore).
 */
export function buildLanes(): { lanes: Lane[]; intersections: Intersection[] } {
  const lanes: Lane[] = [];
  const intersections: Intersection[] = [];
  const n = ROAD_LINES.length;
  const interId = (i: number, j: number) => i * n + j;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) intersections.push({ id: interId(i, j), x: ROAD_LINES[i], z: ROAD_LINES[j], i, j });
  const lo = 2.4; // décalage de la voie par rapport à l'axe
  const stop = GRID.roadHalf + 1.5;
  const addLane = (i1: number, j1: number, i2: number, j2: number) => {
    const A = intersections[interId(i1, j1)], B = intersections[interId(i2, j2)];
    const dx = Math.sign(B.x - A.x), dz = Math.sign(B.z - A.z);
    // conduite à droite : perpendiculaire droite de (dx,dz) = (-dz, dx)
    const ox = -dz * lo, oz = dx * lo;
    lanes.push({ id: lanes.length, ax: A.x + dx * stop + ox, az: A.z + dz * stop + oz, bx: B.x - dx * stop + ox, bz: B.z - dz * stop + oz, dir: [dx, dz], next: [], light: B.id });
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i + 1 < n) { addLane(i, j, i + 1, j); addLane(i + 1, j, i, j); }
    if (j + 1 < n) { addLane(i, j, i, j + 1); addLane(i, j + 1, i, j); }
  }
  // connexions : une voie qui arrive à l'intersection B peut repartir sur toute voie qui part de B (sauf demi-tour)
  for (const a of lanes) {
    const B = intersections[a.light];
    for (const b of lanes) {
      const startsAtB = Math.abs(b.ax - b.dir[0] * stop - (-b.dir[1] * lo) - B.x) < 0.01 && Math.abs(b.az - b.dir[1] * stop - (b.dir[0] * lo) - B.z) < 0.01;
      const uTurn = b.dir[0] === -a.dir[0] && b.dir[1] === -a.dir[1];
      if (startsAtB && !uTurn) a.next.push(b.id);
    }
  }
  return { lanes, intersections };
}

/** Noms de rues (clés de pack de langue) par ligne de route. */
export function streetSignKey(axis: 'x' | 'z', index: number): string {
  return `street_${((index + (axis === 'x' ? 0 : 2)) % 4) + 1}`;
}
