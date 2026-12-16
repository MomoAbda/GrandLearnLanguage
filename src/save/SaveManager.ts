/**
 * Sauvegarde / chargement. L'interface StorageAdapter permet de brancher plus tard
 * un backend distant (Supabase, Firebase…) sans toucher au jeu.
 */
import { store, initialState, defaultSettings, type GameState } from '../state/store';

export interface StorageAdapter {
  load(slot: string): Promise<string | null>;
  save(slot: string, data: string): Promise<void>;
  remove(slot: string): Promise<void>;
}

export class LocalStorageAdapter implements StorageAdapter {
  async load(slot: string) { return localStorage.getItem(`madina:${slot}`); }
  async save(slot: string, data: string) { localStorage.setItem(`madina:${slot}`, data); }
  async remove(slot: string) { localStorage.removeItem(`madina:${slot}`); }
}

const SAVE_VERSION = 1;

export class SaveManager {
  private timer = 0;
  constructor(private adapter: StorageAdapter = new LocalStorageAdapter(), private slot = 'slot1') {}

  async hasSave(): Promise<boolean> { return (await this.adapter.load(this.slot)) !== null; }

  async save(): Promise<void> {
    const state = store.getState();
    if (!state.started) return;
    const payload = JSON.stringify({ v: SAVE_VERSION, savedAt: Date.now(), state });
    await this.adapter.save(this.slot, payload);
  }

  async load(): Promise<boolean> {
    const raw = await this.adapter.load(this.slot);
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw) as { v: number; state: Partial<GameState> };
      const base = initialState();
      // fusion défensive : un champ ajouté dans une version future garde sa valeur par défaut
      store.setState({ ...base, ...parsed.state, study: { ...base.study, ...(parsed.state.study ?? {}) }, activity: parsed.state.activity ?? {}, settings: { ...defaultSettings, ...(parsed.state.settings ?? {}) } }, true);
      return true;
    } catch (e) {
      console.warn('[save] sauvegarde illisible, ignorée', e);
      return false;
    }
  }

  async reset(): Promise<void> {
    await this.adapter.remove(this.slot);
    store.setState(initialState(), true);
  }

  /** Sauvegarde automatique périodique + à la fermeture de l'onglet. */
  startAutosave(intervalMs = 20000): void {
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => { void this.save(); }, intervalMs);
    window.addEventListener('beforeunload', () => { void this.save(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.save(); });
  }

  /** Sauvegarde légère des seuls paramètres (avant même le début de partie). */
  saveSettings(): void {
    localStorage.setItem('madina:settings', JSON.stringify(store.getState().settings));
  }
  loadSettings(): void {
    const raw = localStorage.getItem('madina:settings');
    if (!raw) return;
    try { store.setState({ settings: { ...defaultSettings, ...JSON.parse(raw) } }); } catch { /* ignoré */ }
  }
}

export const saveManager = new SaveManager();
