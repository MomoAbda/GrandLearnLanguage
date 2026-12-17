/**
 * Bus d'événements typé : découple les systèmes (quêtes, UI, audio, dialogue).
 */
import type { GameAction, Intent, NpcReply, Triple } from '../data/schemas';

export interface GameEvents {
  'notify': { text: string; kind?: 'xp' | 'word' | 'money' | 'quest' | 'info' | 'warn'; sub?: string };
  'dialogue:open': { npcId: string; initiatedByNpc: boolean };
  'dialogue:close': { npcId: string };
  'dialogue:reply': { npcId: string; reply: NpcReply; playerText: string };
  'dialogue:intent': { npcId: string; intent: Intent; playerText: string; usedHelp: boolean };
  'game:action': { npcId: string; action: GameAction };
  'item:bought': { npcId: string; item: string; qty: number; price: number; noHelp?: boolean };
  'item:given': { npcId: string; item: string; qty: number };
  'haggle:success': { npcId: string };
  'location:enter': { locationId: string };
  'location:exit': { locationId: string };
  'find': { target: string };
  'ride': { target: string };
  'quest:started': { questId: string };
  'quest:step': { questId: string; stepIndex: number };
  'quest:completed': { questId: string };
  'word:learned': { wordId: string };
  'speech:start': Record<string, never>;
  'speech:end': Record<string, never>;
  'ui:modal': { open: boolean };
  /** Une conversation vient d'être enregistrée au journal (réécoutable). */
  'dialogue:logged': { id: string };
  'sfx': { name: SfxName };
  'time:hour': { hour: number };
  /** Un passant anonyme interpelle le joueur (index dans pack.ambient). */
  'ambient:prompt': { index: number; x: number; z: number };
  /** Bribe de conversation entendue à proximité. */
  'chatter': { text: Triple; x: number; z: number };
  /** Effet visuel de réussite (confettis + ralenti). */
  'fx:celebrate': { big: boolean };
  'fade': { on: boolean };
  /** Réplique de quête à faire dire (clé « questId.cle » du pack). */
  'quest:line': { questId: string; npcId: string | null; key: string };
  'waypoint:changed': Record<string, never>;
}
export type SfxName = 'click' | 'open' | 'close' | 'success' | 'fail' | 'coin' | 'xp' | 'word' | 'quest' | 'mic_on' | 'mic_off' | 'combo' | 'door' | 'notify' | 'horn';

type Handler<T> = (payload: T) => void;

class Bus {
  private handlers = new Map<keyof GameEvents, Set<Handler<unknown>>>();

  on<K extends keyof GameEvents>(type: K, fn: Handler<GameEvents[K]>): () => void {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type)!.add(fn as Handler<unknown>);
    return () => this.handlers.get(type)?.delete(fn as Handler<unknown>);
  }

  emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
    this.handlers.get(type)?.forEach((fn) => {
      try { fn(payload); } catch (e) { console.error(`[bus] handler ${String(type)} a échoué`, e); }
    });
  }
}

export const bus = new Bus();
