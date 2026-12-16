/**
 * Export du carnet de vocabulaire (onglet Carnet du téléphone) :
 * - fiche à imprimer ou à enregistrer en PDF (classée par thème, avec une version
 *   « entraînement » où la colonne français est laissée vide) ;
 * - fichier Anki (texte tabulé avec en-têtes : paquet, étiquettes, HTML) ;
 * - tableur CSV (Excel, LibreOffice, Google Sheets).
 * Tout est généré dans le navigateur : aucune donnée ne quitte l'appareil.
 */
import { h } from './dom';
import { getState } from '../state/store';
import { getPack } from '../language/registry';
import { arDisplayFor } from '../language/display';
import { THEME_FR } from '../language/themes';
import { todayKey } from '../state/progression';
import { bus } from '../core/EventBus';
import type { VocabEntry } from '../language/types';
import type { LangId } from '../data/schemas';

export type Scope = 'carnet' | 'revoir' | 'tout';

export interface ExportRow {
  v: VocabEntry;
  /** Boîte de Leitner (null si le mot n'est pas encore dans le carnet). */
  box: number | null;
  /** Même mot dans l'autre variété (darija ↔ arabe standard). */
  other?: VocabEntry;
}

const OTHER: Record<string, LangId> = { 'ar-dz': 'ar-msa', 'ar-msa': 'ar-dz' };
const LANG_FR: Record<string, string> = { 'ar-dz': 'darija', 'ar-msa': 'arabe standard' };
const THEME_ORDER = Object.keys(THEME_FR);

/** Mots à exporter, triés par thème puis par niveau. */
export function exportRows(scope: Scope, withOther: boolean): ExportRow[] {
  const s = getState();
  const pack = getPack();
  const otherId = OTHER[pack.id];
  const otherPack = withOther && otherId ? getPack(otherId) : null;
  const rows: ExportRow[] = [];
  for (const v of pack.vocab) {
    const card = s.vocab[v.id];
    if (scope === 'carnet' && !card) continue;
    if (scope === 'revoir' && (!card || card.box > 2)) continue;
    const o = otherPack?.vocab.find((x) => x.id === v.id);
    rows.push({ v, box: card ? card.box : null, other: o && o.ar !== v.ar ? o : undefined });
  }
  const rank = (t: string) => { const i = THEME_ORDER.indexOf(t); return i < 0 ? 99 : i; };
  return rows.sort((a, b) => rank(a.v.theme) - rank(b.v.theme) || a.v.level.localeCompare(b.v.level));
}

const arOf = (v: VocabEntry, lang: LangId) => arDisplayFor({ ar: v.arVoc ?? v.ar, tr: v.tr }, lang);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Isole chaque mot arabe dans un texte français (sinon « 3 = ع, 7 = ح » se mélange). */
const bidi = (s: string) => s.replace(/[\u0600-\u06FF]+/g, '<bdi>$&</bdi>');
/** Une cellule de fichier texte : ni tabulation ni retour à la ligne. */
const cell = (s: string) => s.replace(/[\t\r\n]+/g, ' ').trim();
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase();

function fileBase(): string {
  return `madina-carnet-${slug(LANG_FR[getPack().id] ?? getPack().id)}-${todayKey()}`;
}

// ------------------------------------------------------------------ Anki
/**
 * Format « texte brut » d'Anki (2.1.55+ lit les en-têtes #). Recto : l'arabe et sa
 * lecture ; verso : le français, la note et l'autre variété. Troisième colonne : étiquettes.
 */
export function ankiText(rows: ExportRow[]): string {
  const pack = getPack();
  const lang = pack.id;
  const otherLang = OTHER[lang];
  const lines = [
    '#separator:tab',
    '#html:true',
    `#deck:Madina::${pack.id === 'ar-dz' ? 'Darija' : 'Arabe standard'}`,
    '#tags column:3',
  ];
  for (const r of rows) {
    const front = `<div dir="rtl" style="font-size:2em;font-family:'Noto Naskh Arabic','Amiri',serif">${esc(arOf(r.v, lang))}</div><div style="color:#777"><i>${esc(r.v.tr)}</i></div>`;
    let back = `<b>${esc(r.v.fr)}</b>`;
    if (r.v.note) back += `<br><small>${esc(r.v.note)}</small>`;
    if (r.other && otherLang) back += `<br><small>${otherLang === 'ar-msa' ? 'En arabe standard' : 'En darija'} : <span dir="rtl">${esc(arOf(r.other, otherLang))}</span> (${esc(r.other.tr)})</small>`;
    const tags = ['madina', pack.id === 'ar-dz' ? 'darija' : 'fos7a', slug(THEME_FR[r.v.theme] ?? r.v.theme), r.v.level, r.box !== null ? `boite${r.box}` : 'a_decouvrir'];
    lines.push([cell(front), cell(back), tags.join(' ')].join('\t'));
  }
  return `${lines.join('\n')}\n`;
}

// ------------------------------------------------------------------ CSV
/** Tableur : point-virgule (Excel en français) et BOM pour que l'arabe s'ouvre correctement. */
export function csvText(rows: ExportRow[]): string {
  const lang = getPack().id;
  const otherLang = OTHER[lang];
  const q = (s: string | number | null | undefined) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const head = ['Arabe', 'Arabe sans voyelles', 'Translittération', 'Français', 'Thème', 'Niveau', 'Boîte (0-5)', otherLang ? `En ${LANG_FR[otherLang]}` : '', otherLang ? `Lecture (${LANG_FR[otherLang]})` : '', 'Note'];
  const out = [head.map(q).join(';')];
  for (const r of rows) {
    out.push([
      arOf(r.v, lang), r.v.ar, r.v.tr, r.v.fr, THEME_FR[r.v.theme] ?? r.v.theme, r.v.level, r.box ?? '',
      r.other && otherLang ? arOf(r.other, otherLang) : '', r.other?.tr ?? '', r.v.note ?? '',
    ].map((x) => q(typeof x === 'string' ? cell(x) : x)).join(';'));
  }
  return `﻿${out.join('\r\n')}\r\n`;
}

// ------------------------------------------------------------------ fiche imprimable
/** Règles @font-face de la page (polices embarquées), avec des adresses absolues. */
function fontFaces(): string {
  const out: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const rule of Array.from(rules)) {
      if (rule.constructor.name !== 'CSSFontFaceRule' && !rule.cssText.startsWith('@font-face')) continue;
      if (!/Cairo|Noto Naskh Arabic/.test(rule.cssText)) continue;
      const base = sheet.href ?? location.href;
      out.push(rule.cssText.replace(/url\((["']?)([^"')]+)\1\)/g, (_m, _q, u: string) => `url("${new URL(u, base).href}")`));
    }
  }
  return out.join('\n');
}

export function printableHtml(rows: ExportRow[], practice: boolean): string {
  const s = getState();
  const pack = getPack();
  const lang = pack.id;
  const otherLang = OTHER[lang];
  const showTr = s.settings.showTranslit;
  const hasOther = rows.some((r) => r.other);
  const date = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const themes: string[] = [];
  for (const r of rows) if (!themes.includes(r.v.theme)) themes.push(r.v.theme);
  const boxes = (b: number | null) => b === null ? '<span class="new">à découvrir</span>' : `<span class="boxes" aria-label="boîte ${b} sur 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${b >= i ? 'on' : ''}"></i>`).join('')}</span>`;
  const title = `Mon carnet de ${LANG_FR[lang] ?? pack.label}`;
  const sections = themes.map((th) => {
    const list = rows.filter((r) => r.v.theme === th);
    return `<section><h2>${esc(THEME_FR[th] ?? th)} <small>${list.length} mot${list.length > 1 ? 's' : ''}</small></h2>
<table><colgroup><col class="w-ar">${showTr ? '<col class="w-tr">' : ''}<col class="w-fr">${hasOther ? '<col class="w-ot">' : ''}<col class="w-box"></colgroup><thead><tr><th class="c-ar">Arabe</th>${showTr ? '<th>Lecture</th>' : ''}<th>Français</th>${hasOther ? `<th class="c-ar">En ${esc(LANG_FR[otherLang] ?? '')}</th>` : ''}<th class="c-box">Mémoire</th></tr></thead><tbody>
${list.map((r) => `<tr><td class="ar">${esc(arOf(r.v, lang))}</td>${showTr ? `<td class="tr">${esc(r.v.tr)}</td>` : ''}<td class="fr">${practice ? '<span class="blank"></span>' : `${esc(r.v.fr)}${r.v.note ? `<small>${esc(r.v.note)}</small>` : ''}`}</td>${hasOther ? `<td class="ot">${r.other ? `<span class="ar small">${esc(arOf(r.other, otherLang))}</span><small class="tr">${esc(r.other.tr)}</small>` : '<small class="same">pareil</small>'}</td>` : ''}<td class="c-box">${boxes(r.box)} <span class="lvl">${r.v.level}</span></td></tr>`).join('\n')}
</tbody></table></section>`;
  }).join('\n');
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} — Madina</title>
<style>
${fontFaces()}
@page { size: A4; margin: 14mm 12mm; }
* { box-sizing: border-box; }
body { -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: 'Cairo', system-ui, sans-serif; color: #2a2018; margin: 0; padding: 18px; font-size: 11pt; background: #fff; }
header { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; border-bottom: 3px solid #c8962e; padding-bottom: 8px; margin-bottom: 10px; }
h1 { margin: 0; font-size: 20pt; color: #2f6f8e; }
header p { margin: 2px 0 0; color: #6b5a44; font-size: 10pt; }
.tools { display: flex; gap: 8px; }
.tools button { font: inherit; font-weight: 700; border: 0; border-radius: 999px; padding: 8px 16px; background: #2f6f8e; color: #fff; cursor: pointer; }
.tools button.ghost { background: #eee3cf; color: #2a2018; }
.intro { font-size: 9.5pt; color: #6b5a44; margin: 0 0 10px; }
section { break-inside: auto; margin-top: 14px; }
h2 { font-size: 13pt; color: #8a5a12; margin: 0 0 4px; break-after: avoid; }
h2 small { font-size: 9pt; color: #8b7b66; font-weight: 400; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
col.w-ar { width: 24%; } col.w-tr { width: 15%; } col.w-fr { width: 31%; } col.w-ot { width: 19%; } col.w-box { width: 11%; }
td.ot { text-align: right; }
td.ot .tr { font-size: 8.5pt; }
th { text-align: left; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .04em; color: #8b7b66; border-bottom: 1px solid #d9ccb5; padding: 3px 6px; }
th.c-ar { text-align: right; }
td { border-bottom: 1px solid #efe6d6; padding: 5px 6px; vertical-align: middle; }
tr { break-inside: avoid; }
.ar { font-family: 'Noto Naskh Arabic', 'Amiri', serif; direction: rtl; text-align: right; font-size: 17pt; line-height: 1.5; overflow-wrap: anywhere; }
.ar.small { font-size: 13pt; display: block; }
.tr { font-style: italic; color: #5d4c37; }
td small { display: block; color: #8b7b66; font-size: 8.5pt; }
.fr { font-weight: 700; }
.blank { display: block; border-bottom: 1px dotted #9b8a72; height: 1.4em; min-width: 9em; }
.c-box { white-space: nowrap; }
.boxes i { display: inline-block; width: 7px; height: 7px; border: 1px solid #c8962e; margin-right: 2px; border-radius: 1px; }
.boxes i.on { background: #c8962e; }
.new { font-size: 8pt; color: #2f6f8e; }
.lvl { font-size: 8pt; color: #8b7b66; margin-left: 4px; }
.same { color: #4c8a5f; }
footer { margin-top: 16px; font-size: 8.5pt; color: #8b7b66; border-top: 1px solid #d9ccb5; padding-top: 6px; }
@media print { body { padding: 0; } .tools { display: none; } }
@media (max-width: 560px) { body { padding: 10px; } header { flex-direction: column; align-items: flex-start; } .ar { font-size: 14pt; white-space: normal; } td { padding: 4px; } }
</style></head>
<body>
<header><div><h1>📒 ${esc(title)}</h1><p>${s.profile.name ? `${esc(s.profile.name)} · ` : ''}${date} · ${rows.length} mot${rows.length > 1 ? 's' : ''}</p></div>
<div class="tools"><button onclick="print()">🖨 Imprimer / PDF</button><button class="ghost" onclick="close()">Fermer</button></div></header>
<p class="intro">${practice
    ? 'Version d\'entraînement : écris le sens en français à côté de chaque mot, puis vérifie dans le jeu.'
    : 'Les carrés dorés indiquent la mémoire de chaque mot (boîte de révision 1 à 5). Pour un PDF, choisis « Enregistrer au format PDF » comme imprimante.'}</p>
${sections}
<footer>Madina — carnet exporté depuis le jeu. ${showTr ? `Lecture : ${bidi(esc(pack.translitName))}.` : ''}</footer>
<script>addEventListener('load', function () { (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () { setTimeout(function () { if (!/[?&]noprint/.test(location.search)) print(); }, 250); }); });</script>
</body></html>`;
}

// ------------------------------------------------------------------ téléchargement / impression
function download(name: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime });
  const file = new File([blob], name, { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  // sur téléphone, la feuille de partage permet d'envoyer directement vers Anki, Drive, mail…
  if (document.body.classList.contains('is-touch') && nav.canShare?.({ files: [file] })) {
    navigator.share({ files: [file], title: name }).catch(() => saveBlob(blob, name));
    return;
  }
  saveBlob(blob, name);
}

function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name, style: 'display:none' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Ouvre la fiche dans un nouvel onglet (impression automatique) ; sinon imprime via un cadre caché. */
function openPrintable(html: string): void {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const w = window.open(url, '_blank');
  if (w) { setTimeout(() => URL.revokeObjectURL(url), 60_000); return; }
  URL.revokeObjectURL(url);
  const frame = h('iframe', { style: 'position:fixed;width:0;height:0;border:0;right:0;bottom:0', 'aria-hidden': 'true' }) as HTMLIFrameElement;
  frame.srcdoc = html.replace(/<script>[\s\S]*?<\/script>/, '');
  frame.addEventListener('load', () => {
    const fw = frame.contentWindow;
    const go = () => { fw?.focus(); fw?.print(); setTimeout(() => frame.remove(), 1000); };
    (fw?.document.fonts?.ready ?? Promise.resolve()).then(() => setTimeout(go, 200));
  });
  document.body.append(frame);
}

// ------------------------------------------------------------------ panneau
interface PanelState { scope: Scope; withOther: boolean; practice: boolean }
const state: PanelState = { scope: 'carnet', withOther: true, practice: false };

/** Panneau « Exporter mon carnet » (repliable), à placer en tête de l'onglet Carnet. */
export function renderExportPanel(): HTMLElement {
  const s = getState();
  const pack = getPack();
  const inBook = pack.vocab.filter((v) => v.id in s.vocab).length;
  const toReview = pack.vocab.filter((v) => s.vocab[v.id] && s.vocab[v.id].box <= 2).length;
  if (inBook === 0 && state.scope !== 'tout') state.scope = 'tout';
  const otherName = LANG_FR[OTHER[pack.id]] ?? '';

  const count = h('span', { class: 'exp-count' });
  const buttons: HTMLButtonElement[] = [];
  const refresh = () => {
    const n = exportRows(state.scope, state.withOther).length;
    count.textContent = `${n} mot${n > 1 ? 's' : ''}`;
    for (const b of buttons) b.disabled = n === 0;
  };

  const radio = (value: Scope, label: string, n: number) => {
    const input = h('input', { type: 'radio', name: 'exp-scope', value }) as HTMLInputElement;
    input.checked = state.scope === value;
    input.disabled = n === 0;
    input.addEventListener('change', () => { state.scope = value; refresh(); });
    return h('label', { class: `exp-opt${n === 0 ? ' off' : ''}` }, input, ` ${label} `, h('small', {}, `(${n})`));
  };
  const check = (key: 'withOther' | 'practice', label: string) => {
    const input = h('input', { type: 'checkbox' }) as HTMLInputElement;
    input.checked = state[key];
    input.addEventListener('change', () => { state[key] = input.checked; refresh(); });
    return h('label', { class: 'exp-opt' }, input, ` ${label}`);
  };
  const action = (label: string, run: () => void) => {
    const b = h('button', { class: 'btn small gold', onclick: () => { run(); bus.emit('sfx', { name: 'click' }); } }, label) as HTMLButtonElement;
    buttons.push(b);
    return b;
  };
  const rows = () => exportRows(state.scope, state.withOther);
  const done = (what: string) => bus.emit('notify', { text: `📤 ${what}`, kind: 'info' });

  const panel = h('details', { class: 'exp-panel' },
    h('summary', {}, h('b', {}, '📤 Exporter mon carnet'), h('small', {}, ' — PDF, Anki, tableur')),
    h('div', { class: 'exp-body' },
      h('div', { class: 'exp-group' }, h('div', { class: 'exp-lbl' }, 'Quels mots ?'),
        radio('carnet', 'Mon carnet', inBook), radio('revoir', 'Seulement ceux à revoir (boîtes 0 à 2)', toReview), radio('tout', 'Tous les mots du jeu', pack.vocab.length)),
      h('div', { class: 'exp-group' }, h('div', { class: 'exp-lbl' }, 'Options'),
        otherName ? check('withOther', `Ajouter l'équivalent en ${otherName}`) : null,
        check('practice', 'Fiche d\'entraînement : français laissé en blanc (PDF)')),
      h('div', { class: 'exp-actions' }, count,
        action('🖨 Fiche PDF', () => { openPrintable(printableHtml(rows(), state.practice)); done('Fiche ouverte : choisis « Enregistrer au format PDF » pour la garder.'); }),
        action('🃏 Anki', () => { download(`${fileBase()}.txt`, ankiText(rows()), 'text/plain;charset=utf-8'); done('Fichier Anki prêt : dans Anki, Fichier → Importer.'); }),
        action('📊 Tableur', () => { download(`${fileBase()}.csv`, csvText(rows()), 'text/csv;charset=utf-8'); done('Tableau prêt (Excel, LibreOffice, Google Sheets).'); })),
      h('p', { class: 'exp-help' },
        h('b', {}, 'Anki : '), 'ouvre Anki sur ordinateur, ', h('i', {}, 'Fichier → Importer'), ', choisis le fichier. Le paquet « Madina » et les étiquettes (thème, niveau, boîte) sont créés tout seuls. Pour réviser dans les deux sens, prends le type de note « Basique (et carte inversée) ». ',
        h('b', {}, 'PDF : '), 'la fiche s\'ouvre dans un nouvel onglet ; choisis « Enregistrer au format PDF » comme imprimante. Sur téléphone, les fichiers passent par la feuille de partage (AnkiDroid, Drive, mail…). Rien n\'est envoyé sur Internet par le jeu.')));
  refresh();
  return panel;
}
