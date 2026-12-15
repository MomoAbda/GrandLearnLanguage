/**
 * Rendu 2D de la carte du quartier (partagé par la minimap et l'écran Carte) :
 * rues, blocs, front de mer, lieux clés (icônes), joueur, itinéraire GPS.
 */
import { GRID, ROAD_LINES, HERO_PLACEMENTS } from '../world/CityLayout';

export interface MapView { cx: number; cz: number; scale: number; rotate?: number }

export const WORLD_MIN = GRID.origin - 30;
export const WORLD_MAX = -GRID.origin + 60;

export function drawCityMap(
  c: CanvasRenderingContext2D, w: number, hgt: number, view: MapView,
  player: { x: number; z: number; yaw: number }, path: { x: number; z: number }[] | null,
  target: { x: number; z: number } | null, opts: { labels?: boolean; icons?: boolean } = {},
): void {
  c.save();
  c.fillStyle = '#e9dcc0';
  c.fillRect(0, 0, w, hgt);
  c.translate(w / 2, hgt / 2);
  if (view.rotate !== undefined) c.rotate(view.rotate);
  c.scale(view.scale, view.scale);
  c.translate(-view.cx, -view.cz);

  // mer et plage
  c.fillStyle = '#3f8fb5';
  c.fillRect(-600, GRID.seaZ, 1200, 600);
  c.fillStyle = '#e8d19a';
  c.fillRect(-600, GRID.promenadeZ + 12, 1200, GRID.seaZ - GRID.promenadeZ - 12);
  c.fillStyle = '#d8c7a6';
  c.fillRect(-600, -GRID.origin + GRID.roadHalf, 1200, 15);
  // blocs
  const L = GRID.lotHalf + GRID.sidewalk;
  for (let i = 0; i < GRID.blocks; i++) for (let j = 0; j < GRID.blocks; j++) {
    const x = GRID.origin + GRID.spacing / 2 + i * GRID.spacing;
    const z = GRID.origin + GRID.spacing / 2 + j * GRID.spacing;
    c.fillStyle = i === 0 && j === 0 ? '#f6f1e6' : '#f4ead6';
    c.fillRect(x - L, z - L, L * 2, L * 2);
  }
  // rues
  c.fillStyle = '#6d6a66';
  for (const r of ROAD_LINES) {
    c.fillRect(r - GRID.roadHalf, GRID.origin - 40, GRID.roadHalf * 2, -GRID.origin * 2 + 80);
    c.fillRect(GRID.origin - 40, r - GRID.roadHalf, -GRID.origin * 2 + 80, GRID.roadHalf * 2);
  }
  // lieux
  for (const p of HERO_PLACEMENTS) {
    c.fillStyle = p.loc.kind === 'outdoor' ? (p.loc.theme === 'park' ? '#7fb069' : '#e0b860') : p.loc.color;
    const [sw, , sd] = p.loc.size;
    c.save();
    c.translate(p.x, p.z);
    c.rotate(-p.rotY);
    c.fillRect(-sw / 2, -sd / 2, sw, sd);
    c.restore();
  }
  // itinéraire GPS
  if (path && path.length > 1) {
    c.strokeStyle = '#f2c14e';
    c.lineWidth = 3 / view.scale * 1.6;
    c.setLineDash([6 / view.scale * 2, 4 / view.scale * 2]);
    c.beginPath();
    path.forEach((p, i) => (i ? c.lineTo(p.x, p.z) : c.moveTo(p.x, p.z)));
    c.stroke();
    c.setLineDash([]);
  }
  if (target) {
    c.fillStyle = '#e23b5a';
    c.beginPath(); c.arc(target.x, target.z, 7 / view.scale * 1.4, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2 / view.scale; c.stroke();
  }
  // icônes et noms
  if (opts.icons !== false) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const p of HERO_PLACEMENTS) {
      c.save();
      c.translate(p.door.x, p.door.z);
      if (view.rotate !== undefined) c.rotate(-view.rotate);
      c.scale(1 / view.scale, 1 / view.scale);
      c.font = '16px sans-serif';
      c.fillText(p.loc.icon, 0, 0);
      if (opts.labels) {
        c.font = '600 12px Cairo, sans-serif';
        c.fillStyle = '#2a2420';
        c.fillText(p.loc.fr, 0, 16);
      }
      c.restore();
    }
  }
  // joueur (flèche)
  c.save();
  c.translate(player.x, player.z);
  c.rotate(-player.yaw + Math.PI);
  c.scale(1 / view.scale, 1 / view.scale);
  c.fillStyle = '#1f6f8b';
  c.strokeStyle = '#fff';
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke();
  c.restore();
  c.restore();
}
