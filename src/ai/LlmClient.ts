/**
 * Client du cerveau LLM : appelle le petit backend (/api/npc), qui seul détient
 * la clé API. En cas d'absence de serveur, d'erreur, de délai dépassé ou de refus,
 * on renvoie null et le DialogueManager bascule sur le cerveau scripté.
 */
import { NpcReplySchema, type NpcReply } from '../data/schemas';
import type { NpcRequest } from './PromptBuilder';

export interface ServerStatus { llm: boolean; tts: boolean; stt: boolean }

class LlmClient {
  status: ServerStatus = { llm: false, tts: false, stt: false };
  private checked = false;

  /** Interroge /api/health une fois (et à la demande) pour savoir ce qui est disponible. */
  async health(force = false): Promise<ServerStatus> {
    if (this.checked && !force) return this.status;
    this.checked = true;
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 2500);
      const r = await fetch('/api/health', { signal: ctrl.signal });
      clearTimeout(to);
      if (r.ok) {
        const j = (await r.json()) as Partial<ServerStatus>;
        this.status = { llm: !!j.llm, tts: !!j.tts, stt: !!j.stt };
      }
    } catch {
      this.status = { llm: false, tts: false, stt: false };
    }
    return this.status;
  }

  async reply(req: NpcRequest, timeoutMs = 15000): Promise<NpcReply | null> {
    if (!this.status.llm) return null;
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch('/api/npc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req), signal: ctrl.signal });
      if (!r.ok) {
        if (r.status === 503) this.status.llm = false;
        return null;
      }
      const parsed = NpcReplySchema.safeParse(await r.json());
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    } finally {
      clearTimeout(to);
    }
  }
}

export const llm = new LlmClient();
