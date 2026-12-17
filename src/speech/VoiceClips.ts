/**
 * Voix du joueur pendant les conversations, gardée en mémoire le temps de la partie
 * (jamais envoyée ni enregistrée sur le disque) pour la réécouter dans le journal.
 */
const MAX = 80;
const clips = new Map<string, string>();

export const voiceClips = {
  add(k: string, blob: Blob): void {
    const old = clips.get(k);
    if (old) URL.revokeObjectURL(old);
    clips.set(k, URL.createObjectURL(blob));
    while (clips.size > MAX) {
      const [first, url] = clips.entries().next().value as [string, string];
      URL.revokeObjectURL(url);
      clips.delete(first);
    }
  },
  get(k: string | undefined): string | null {
    return k ? clips.get(k) ?? null : null;
  },
  /** Joue une prise ; se résout à la fin (ou tout de suite en cas d'échec). */
  play(url: string, rate = 1): { done: Promise<void>; stop: () => void } {
    const a = new Audio(url);
    a.playbackRate = rate;
    let stop = () => { a.pause(); };
    const done = new Promise<void>((res) => {
      a.onended = () => res();
      a.onerror = () => res();
      stop = () => { a.pause(); res(); };
      a.play().catch(() => res());
    });
    return { done, stop: () => stop() };
  },
};
