/**
 * Score de prononciation approximatif, mot à mot, sans serveur :
 * on compare le squelette consonantique de ce qui a été reconnu avec la phrase
 * modèle (suggestion choisie, phrase d'aide), en tolérant l'arabe ET l'arabizi.
 * Chaque mot modèle reçoit un statut : good (vert) / close (orange) / missing.
 */
import { similarity, skeleton, normalize } from '../language/util';
import type { Triple } from '../data/schemas';

export interface WordScore { word: string; translit: string; status: 'good' | 'close' | 'missing' }
export interface PronunciationResult { score: number; words: WordScore[] }

export function scorePronunciation(model: Triple, heard: string, sttConfidence = 0.8): PronunciationResult {
  const modelAr = model.ar.split(/\s+/).filter(Boolean);
  const modelTr = model.tr.split(/\s+/).filter(Boolean);
  const heardSk = normalize(heard).trim().split(' ').map(skeleton).filter(Boolean);
  const words: WordScore[] = [];
  let total = 0;
  modelAr.forEach((w, i) => {
    const sk = skeleton(w) || skeleton(modelTr[i] ?? '');
    const skTr = skeleton(modelTr[i] ?? '');
    if (!sk) return;
    let best = 0;
    for (const h of heardSk) best = Math.max(best, similarity(sk, h), skTr ? similarity(skTr, h) : 0);
    const status: WordScore['status'] = best >= 0.75 ? 'good' : best >= 0.45 ? 'close' : 'missing';
    total += status === 'good' ? 1 : status === 'close' ? 0.55 : 0;
    words.push({ word: w, translit: modelTr[i] ?? '', status });
  });
  const raw = words.length ? total / words.length : 0;
  return { score: Math.max(0, Math.min(1, raw * (0.75 + sttConfidence * 0.25))), words };
}

/** Sans modèle : coloration des mots entendus selon qu'ils sont reconnus (glossaire/motifs). */
export function colorHeard(heard: string, known: (normWord: string) => boolean): { word: string; ok: boolean }[] {
  return heard.split(/\s+/).filter(Boolean).map((w) => ({ word: w, ok: known(normalize(w).trim()) }));
}
