/**
 * Petit backend Madina (Express). Seul endroit qui détient les clés API.
 *
 *  GET  /api/health  → { llm, tts, stt } : services réellement configurés
 *  POST /api/npc     → cerveau PNJ (Claude, sortie structurée NpcReply)
 *  POST /api/tts     → synthèse vocale (Azure Neural ar-DZ / ar-SA, ou ElevenLabs) → audio/mpeg
 *  POST /api/stt     → transcription (API compatible Whisper) → { text, confidence }
 *
 * Sécurité : le client n'envoie que des données de contexte validées par Zod ;
 * le prompt système est reconstruit ici à partir de l'id du PNJ. Limitation de
 * débit par IP. Aucune clé n'est jamais renvoyée au navigateur.
 */
import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { z } from 'zod';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { NpcRequestSchema, buildSystemPrompt, buildUserMessage } from '../src/ai/PromptBuilder';
import { NpcReplySchema, EmotionSchema, IntentSchema, ACTION_TYPES } from '../src/data/schemas';
import { NPC_BY_ID } from '../src/data/npcs';
import { PACKS } from '../src/language/registry';

const env = process.env;
const PORT = Number(env.PORT ?? 8787);
const MODEL = env.CLAUDE_MODEL || 'claude-opus-5-5';
const RATE = Number(env.RATE_LIMIT_PER_MIN ?? 40);

// ---------------------------------------------------------------- client Claude
// Le client sans argument lit ANTHROPIC_API_KEY, ou le profil créé par `ant auth login`.
let anthropic: Anthropic | null = null;
try { anthropic = new Anthropic(); } catch { anthropic = null; }
const llmConfigured = (): boolean => !!anthropic && (!!env.ANTHROPIC_API_KEY || !!env.ANTHROPIC_AUTH_TOKEN || env.MADINA_LLM === 'on');
let llmAvailable = llmConfigured();

const ttsProvider = env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION ? 'azure' : env.ELEVENLABS_API_KEY ? 'elevenlabs' : null;
const sttAvailable = !!env.WHISPER_API_KEY;

/**
 * Schéma envoyé au modèle pour la sortie structurée : même forme que NpcReplySchema,
 * sans les bornes numériques/longueurs (validées ensuite côté serveur ET client).
 */
const TripleLoose = z.object({ ar: z.string(), tr: z.string(), fr: z.string() });
const NpcReplyOutput = z.object({
  npc_reply_target: z.string(),
  npc_reply_translit: z.string(),
  npc_reply_fr: z.string(),
  emotion: EmotionSchema,
  player_understood: z.boolean(),
  comprehension_score: z.number(),
  detected_intent: IntentSchema,
  game_actions: z.array(z.object({
    type: z.enum(ACTION_TYPES),
    item: z.string().optional(),
    qty: z.number().int().optional(),
    amount: z.number().optional(),
    target: z.string().optional(),
  })),
  language_feedback: z.object({ errors: z.array(z.string()), correction: z.string(), word_to_remember: z.string() }),
  suggested_replies: z.array(TripleLoose),
});

// ---------------------------------------------------------------- app
const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: env.CORS_ORIGIN ? env.CORS_ORIGIN.split(',') : true }));

/** Limitation de débit simple, fenêtre glissante d'une minute par IP. */
const hits = new Map<string, number[]>();
function rateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip ?? 'unknown';
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (list.length >= RATE) { res.status(429).json({ error: 'Trop de requêtes, réessaie dans un instant.' }); return; }
  list.push(now);
  hits.set(ip, list);
  next();
}
setInterval(() => { const now = Date.now(); for (const [ip, l] of hits) if (!l.some((t) => now - t < 60_000)) hits.delete(ip); }, 120_000).unref();

app.get('/api/health', (_req, res) => {
  res.json({ llm: llmAvailable, tts: !!ttsProvider, stt: sttAvailable, model: llmAvailable ? MODEL : null });
});

// ---------------------------------------------------------------- PNJ (Claude)
app.post('/api/npc', express.json({ limit: '32kb' }), rateLimit, async (req, res) => {
  if (!llmAvailable || !anthropic) { res.status(503).json({ error: 'LLM non configuré' }); return; }
  const parsed = NpcRequestSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Requête invalide' }); return; }
  const body = parsed.data;
  const npc = NPC_BY_ID[body.npcId];
  const pack = PACKS.find((p) => p.id === body.lang);
  if (!npc || !pack) { res.status(404).json({ error: 'PNJ ou langue inconnus' }); return; }

  try {
    const message = await anthropic.beta.messages.parse({
      model: MODEL,
      max_tokens: 1500,
      // Repli automatique côté serveur si le modèle principal décline une requête.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // Prompt système stable par (PNJ, langue) → mis en cache entre les tours.
      system: [{ type: 'text', text: buildSystemPrompt(npc, pack), cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: buildUserMessage(body) }],
      output_config: { format: betaZodOutputFormat(NpcReplyOutput), effort: 'low' },
    });
    if (message.stop_reason === 'refusal') { res.status(422).json({ error: 'refus' }); return; }
    const out = NpcReplySchema.safeParse(message.parsed_output ? { ...message.parsed_output, comprehension_score: clamp01(message.parsed_output.comprehension_score), suggested_replies: message.parsed_output.suggested_replies.slice(0, 3) } : null);
    if (!out.success) { res.status(502).json({ error: 'Réponse LLM invalide' }); return; }
    res.json(out.data);
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    console.error('[npc] erreur LLM', status ?? '', e instanceof Error ? e.message : e);
    if (status === 401 || status === 403) llmAvailable = false;
    res.status(502).json({ error: 'LLM indisponible' });
  }
});

const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));

// ---------------------------------------------------------------- TTS
const TtsSchema = z.object({
  text: z.string().min(1).max(600),
  lang: z.string().max(10),
  voice: z.string().max(60).regex(/^[A-Za-z0-9-]+$/).optional(),
  gender: z.enum(['f', 'm']).default('m'),
  pitch: z.number().min(0.5).max(1.5).default(1),
  rate: z.number().min(0.5).max(1.5).default(1),
});
const ttsCache = new Map<string, Buffer>();
const TTS_CACHE_MAX = 400;

const escapeXml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));

async function azureTts(t: z.infer<typeof TtsSchema>): Promise<Buffer> {
  const fallbackVoice = t.lang.startsWith('ar-DZ')
    ? (t.gender === 'f' ? 'ar-DZ-AminaNeural' : 'ar-DZ-IsmaelNeural')
    : (t.gender === 'f' ? 'ar-SA-ZariyahNeural' : 'ar-SA-HamedNeural');
  const voice = t.voice || fallbackVoice;
  const locale = voice.split('-').slice(0, 2).join('-');
  const pitchPct = Math.round((t.pitch - 1) * 100);
  const ratePct = Math.round((t.rate - 1) * 100);
  const ssml = `<speak version="1.0" xml:lang="${locale}"><voice name="${voice}"><prosody rate="${ratePct >= 0 ? '+' : ''}${ratePct}%" pitch="${pitchPct >= 0 ? '+' : ''}${pitchPct}%">${escapeXml(t.text)}</prosody></voice></speak>`;
  const r = await fetch(`https://${env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': env.AZURE_SPEECH_KEY!,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'madina-game',
    },
    body: ssml,
  });
  if (!r.ok) throw new Error(`Azure TTS ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function elevenTts(t: z.infer<typeof TtsSchema>): Promise<Buffer> {
  const voiceId = t.gender === 'f' ? (env.ELEVENLABS_VOICE_F || 'EXAVITQu4vr4xnSDxMaL') : (env.ELEVENLABS_VOICE_M || 'onwK4e9ZLuTAKqWW03F9');
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': env.ELEVENLABS_API_KEY!, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: t.text, model_id: env.ELEVENLABS_MODEL || 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: t.rate } }),
  });
  if (!r.ok) throw new Error(`ElevenLabs ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

app.post('/api/tts', express.json({ limit: '8kb' }), rateLimit, async (req, res) => {
  if (!ttsProvider) { res.status(503).json({ error: 'TTS non configuré' }); return; }
  const p = TtsSchema.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: 'Requête invalide' }); return; }
  const key = JSON.stringify(p.data);
  try {
    let audio = ttsCache.get(key);
    if (!audio) {
      audio = ttsProvider === 'azure' ? await azureTts(p.data) : await elevenTts(p.data);
      if (ttsCache.size >= TTS_CACHE_MAX) ttsCache.delete(ttsCache.keys().next().value!);
      ttsCache.set(key, audio);
    }
    res.set('Content-Type', 'audio/mpeg').set('Cache-Control', 'private, max-age=86400').send(audio);
  } catch (e) {
    console.error('[tts]', e instanceof Error ? e.message : e);
    res.status(502).json({ error: 'TTS indisponible' });
  }
});

// ---------------------------------------------------------------- STT (Whisper)
const DARIJA_PROMPT = 'Darija algérienne de rue, mélange d\'arabe et de français : salam, wach rak, labas, saha, chhal, khobz, baguette, chwiya, bezzaf, yaatik saha.';
const MSA_PROMPT = 'العربية الفصحى: السلام عليكم، كيف حالك، شكرا، بكم هذا، من فضلك.';

app.post('/api/stt', express.raw({ type: () => true, limit: '6mb' }), rateLimit, async (req, res) => {
  if (!sttAvailable) { res.status(503).json({ error: 'STT non configuré' }); return; }
  const audio = req.body as Buffer;
  if (!Buffer.isBuffer(audio) || audio.length < 400) { res.status(400).json({ error: 'Audio vide' }); return; }
  const lang = String(req.query.lang ?? 'ar').slice(0, 5).replace(/[^a-z-]/gi, '') || 'ar';
  const variant = String(req.query.variant ?? '');
  const type = String(req.headers['content-type'] ?? 'audio/webm').split(';')[0];
  const ext = type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'm4a' : type.includes('wav') ? 'wav' : 'webm';
  try {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(audio)], { type }), `speech.${ext}`);
    form.append('model', env.WHISPER_MODEL || 'whisper-1');
    form.append('language', lang);
    form.append('response_format', 'verbose_json');
    form.append('prompt', variant === 'ar-dz' ? DARIJA_PROMPT : MSA_PROMPT);
    const r = await fetch(env.WHISPER_API_URL || 'https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST', headers: { Authorization: `Bearer ${env.WHISPER_API_KEY}` }, body: form,
    });
    if (!r.ok) throw new Error(`Whisper ${r.status}`);
    const j = (await r.json()) as { text?: string; segments?: { avg_logprob?: number; no_speech_prob?: number }[] };
    const segs = j.segments ?? [];
    const avg = segs.length ? segs.reduce((a, s) => a + (s.avg_logprob ?? -0.5), 0) / segs.length : -0.4;
    const confidence = Math.max(0.05, Math.min(1, Math.exp(avg)));
    res.json({ text: (j.text ?? '').trim(), confidence });
  } catch (e) {
    console.error('[stt]', e instanceof Error ? e.message : e);
    res.status(502).json({ error: 'STT indisponible' });
  }
});

app.listen(PORT, () => {
  console.log(`[madina] API sur http://localhost:${PORT}`);
  console.log(`  LLM : ${llmAvailable ? `oui (${MODEL}, replis automatiques activés)` : 'non — PNJ scriptés (ajoute ANTHROPIC_API_KEY ou lance `ant auth login` puis MADINA_LLM=on)'}`);
  console.log(`  TTS : ${ttsProvider ?? 'non — voix du navigateur'}   STT : ${sttAvailable ? 'Whisper' : 'non — Web Speech du navigateur'}`);
});
