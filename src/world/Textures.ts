/**
 * Textures procédurales (canvas) : aucune dépendance à des assets externes.
 * Façades méditerranéennes (fenêtres, volets bleus, balcons en fer forgé),
 * pavés, asphalte, zellige, enseignes en arabe.
 */
import * as THREE from 'three';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

function toTexture(c: HTMLCanvasElement, srgb = true, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  return t;
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, alpha = 0.08): void {
  for (let i = 0; i < amount; i++) {
    const v = Math.random() * 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}

/**
 * Tuile de façade : 1 travée (4 m) × 1 étage (3 m). Blanc cassé (teinté par vertex color),
 * fenêtre à volets bleus, garde-corps en fer forgé, corniche.
 */
export function facadeTextures(): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const W = 256, H = 192;
  const [c, x] = canvas(W, H);
  x.fillStyle = '#f2ede4'; x.fillRect(0, 0, W, H);
  noise(x, W, H, 2500, 0.05);
  // corniche
  x.fillStyle = '#e2dbcf'; x.fillRect(0, 0, W, 10);
  x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(0, 10, W, 3);
  // fenêtre (encadrement)
  const fx = 78, fy = 42, fw = 100, fh = 112;
  x.fillStyle = '#e8e2d6'; x.fillRect(fx - 8, fy - 8, fw + 16, fh + 12);
  // vitre sombre
  x.fillStyle = '#2b3440'; x.fillRect(fx, fy, fw, fh);
  x.fillStyle = 'rgba(160,200,230,0.25)'; x.fillRect(fx + 6, fy + 6, fw / 2 - 9, fh - 12);
  // volets bleu faïence
  x.fillStyle = '#2f6fa3';
  x.fillRect(fx - 34, fy, 30, fh); x.fillRect(fx + fw + 4, fy, 30, fh);
  x.strokeStyle = '#255a85'; x.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const yy = fy + 6 + i * 9;
    x.beginPath(); x.moveTo(fx - 32, yy); x.lineTo(fx - 6, yy); x.stroke();
    x.beginPath(); x.moveTo(fx + fw + 6, yy); x.lineTo(fx + fw + 32, yy); x.stroke();
  }
  // balcon fer forgé
  const by = fy + fh - 34;
  x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(fx - 20, by + 36, fw + 40, 8);
  x.strokeStyle = '#1d1d1f'; x.lineWidth = 3;
  x.strokeRect(fx - 18, by, fw + 36, 34);
  x.lineWidth = 2;
  for (let i = 0; i <= 12; i++) {
    const xx = fx - 18 + i * ((fw + 36) / 12);
    x.beginPath(); x.moveTo(xx, by); x.lineTo(xx, by + 34); x.stroke();
    if (i < 12) { x.beginPath(); x.arc(xx + (fw + 36) / 24, by + 17, 5, 0, Math.PI * 2); x.stroke(); }
  }
  // salissures en bas
  const grad = x.createLinearGradient(0, H - 30, 0, H);
  grad.addColorStop(0, 'rgba(120,100,80,0)'); grad.addColorStop(1, 'rgba(120,100,80,0.15)');
  x.fillStyle = grad; x.fillRect(0, H - 30, W, 30);

  // carte émissive : vitre éclairée (jaune chaud) — modulée par l'intensité nuit
  const [e, ex] = canvas(W, H);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, W, H);
  ex.fillStyle = '#ffc77a'; ex.fillRect(fx, fy, fw, fh);
  ex.fillStyle = 'rgba(255,240,200,0.7)'; ex.fillRect(fx + 10, fy + 10, fw - 20, fh - 50);
  return { map: toTexture(c), emissive: toTexture(e) };
}

export function asphaltTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#4a4a4e'; x.fillRect(0, 0, 256, 256);
  noise(x, 256, 256, 9000, 0.09);
  for (let i = 0; i < 6; i++) {
    x.strokeStyle = 'rgba(30,30,30,0.25)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(Math.random() * 256, Math.random() * 256);
    for (let k = 0; k < 4; k++) x.lineTo(Math.random() * 256, Math.random() * 256);
    x.stroke();
  }
  return toTexture(c);
}

export function paverTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#cfc4b0'; x.fillRect(0, 0, 256, 256);
  const s = 32;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const off = (j % 2) * 16;
    const shade = 190 + Math.random() * 30;
    x.fillStyle = `rgb(${shade},${shade - 10},${shade - 28})`;
    x.fillRect(i * s + off + 1, j * s + 1, s - 2, s - 2);
  }
  noise(x, 256, 256, 3000, 0.06);
  return toTexture(c);
}

export function cobbleTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#8f8a80'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    const r = 8 + Math.random() * 8;
    const shade = 120 + Math.random() * 60;
    x.fillStyle = `rgb(${shade},${shade - 6},${shade - 14})`;
    x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, r, r * 0.8, Math.random() * 3, 0, Math.PI * 2); x.fill();
  }
  return toTexture(c);
}

/** Zellige : motif géométrique étoilé (sol des cafés, accents d'UI). */
export function zelligeTexture(colors = ['#1f6f8b', '#f4efe6', '#c96f4a', '#2e8b57']): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  x.fillStyle = colors[1]; x.fillRect(0, 0, 256, 256);
  const cell = 64;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const cx = i * cell + cell / 2, cy = j * cell + cell / 2;
    x.save(); x.translate(cx, cy);
    x.fillStyle = colors[(i + j) % 2 === 0 ? 0 : 2];
    x.beginPath();
    for (let k = 0; k < 16; k++) {
      const r = k % 2 === 0 ? 28 : 14;
      const a = (k / 16) * Math.PI * 2;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.closePath(); x.fill();
    x.fillStyle = colors[3];
    x.beginPath(); x.arc(0, 0, 7, 0, Math.PI * 2); x.fill();
    x.restore();
  }
  x.strokeStyle = 'rgba(0,0,0,0.15)';
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * cell, 0); x.lineTo(i * cell, 256); x.stroke(); x.beginPath(); x.moveTo(0, i * cell); x.lineTo(256, i * cell); x.stroke(); }
  return toTexture(c);
}

export function sandTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#e8d3a2'; x.fillRect(0, 0, 256, 256);
  noise(x, 256, 256, 12000, 0.07);
  return toTexture(c);
}

export function grassTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#6e9a4a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const g = 110 + Math.random() * 70;
    x.fillStyle = `rgba(${g * 0.6},${g},${g * 0.4},0.5)`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 1, 3);
  }
  return toTexture(c);
}

/** Normal map procédurale pour l'eau. */
export function waterNormals(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const h = (x: number, y: number) =>
    Math.sin(x * 0.11) * Math.cos(y * 0.09) + 0.5 * Math.sin((x + y) * 0.23) + 0.25 * Math.sin(x * 0.51 - y * 0.37) + 0.15 * Math.cos(y * 0.83 + x * 0.12);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = h(x + 1, y) - h(x - 1, y);
    const dy = h(x, y + 1) - h(x, y - 1);
    const n = new THREE.Vector3(-dx, -dy, 2).normalize();
    const i = (y * size + x) * 4;
    data[i] = (n.x * 0.5 + 0.5) * 255; data[i + 1] = (n.y * 0.5 + 0.5) * 255; data[i + 2] = (n.z * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Enseigne : texte arabe (police Cairo / Noto Naskh) + sous-titre français.
 * Le navigateur gère nativement la mise en forme contextuelle de l'arabe.
 */
export function signTexture(ar: string, fr: string, opts: { bg?: string; fg?: string; accent?: string; w?: number; h?: number } = {}): THREE.CanvasTexture {
  const W = opts.w ?? 512, H = opts.h ?? 160;
  const [c, x] = canvas(W, H);
  x.fillStyle = opts.bg ?? '#1f6f8b'; x.fillRect(0, 0, W, H);
  x.strokeStyle = opts.accent ?? '#e8c15a'; x.lineWidth = 6; x.strokeRect(6, 6, W - 12, H - 12);
  // petite frise zellige
  x.fillStyle = opts.accent ?? '#e8c15a';
  for (let i = 0; i < W; i += 24) { x.beginPath(); x.moveTo(i, H - 14); x.lineTo(i + 12, H - 22); x.lineTo(i + 24, H - 14); x.fill(); }
  x.fillStyle = opts.fg ?? '#fffaf0';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
  let size = 62;
  x.font = `700 ${size}px Cairo, "Noto Naskh Arabic", sans-serif`;
  while (x.measureText(ar).width > W - 40 && size > 22) { size -= 2; x.font = `700 ${size}px Cairo, "Noto Naskh Arabic", sans-serif`; }
  x.fillText(ar, W / 2, H * 0.4);
  x.direction = 'ltr';
  x.font = `500 ${Math.round(H * 0.16)}px Cairo, sans-serif`;
  x.globalAlpha = 0.9;
  x.fillText(fr, W / 2, H * 0.74);
  const t = toTexture(c, true, false);
  return t;
}

/** Graffiti : lettrage arabe bombé, couleurs vives. */
export function graffitiTexture(ar: string, color = '#e23b5a'): THREE.CanvasTexture {
  const [c, x] = canvas(512, 256);
  x.clearRect(0, 0, 512, 256);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
  x.font = '900 84px Cairo, sans-serif';
  x.lineJoin = 'round';
  x.strokeStyle = '#111'; x.lineWidth = 14; x.strokeText(ar, 256, 128);
  x.fillStyle = color; x.fillText(ar, 256, 128);
  x.fillStyle = 'rgba(255,255,255,0.5)'; x.font = '900 84px Cairo, sans-serif';
  x.save(); x.beginPath(); x.rect(0, 0, 512, 110); x.clip(); x.fillText(ar, 256, 128); x.restore();
  const t = toTexture(c, true, false);
  return t;
}

/** Petite texture de texte générique (étiquettes de prix, menus). */
export function labelTexture(text: string, bg = '#fffaf0', fg = '#222', w = 256, h = 96): THREE.CanvasTexture {
  const [c, x] = canvas(w, h);
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = 40; x.font = `700 ${size}px Cairo, sans-serif`;
  while (x.measureText(text).width > w - 16 && size > 12) { size -= 2; x.font = `700 ${size}px Cairo, sans-serif`; }
  x.fillText(text, w / 2, h / 2);
  return toTexture(c, true, false);
}
