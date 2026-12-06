// The one place SpareSpot talks to an AI model: Google Gemini, using its free tier.
// Get a free key (no card needed) at https://aistudio.google.com/apikey and set GEMINI_API_KEY in server/.env.
// Every AI feature calls askAI() with a Zod schema, so the answer always comes back as checked JSON.
// The browser never talks to the AI directly: the key stays on the server.
import { z } from 'zod'

export const AI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models'

/** An error the routes can send straight to the browser (status + friendly message). */
export class AiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
    this.expose = true // the message is safe to show users (see app.js error handler)
  }
}

// Zod schema -> JSON Schema that Gemini's structured output accepts.
function toGeminiSchema(schema) {
  const { $schema, ...json } = z.toJSONSchema(schema)
  return json
}

/**
 * Asks the model one question and returns the answer parsed and validated against `schema`.
 * Pass `prompt` for a single question, or `messages` ([{ role: 'user'|'assistant', content }]) for a conversation.
 */
export async function askAI({ system, prompt, messages, schema, maxTokens = 4000 }) {
  const key = process.env.GEMINI_API_KEY
  if (!key) {
    console.error('AI is not configured: set GEMINI_API_KEY in server/.env (free key: https://aistudio.google.com/apikey).')
    throw new AiError('AI features are not set up on this server yet.', 503)
  }

  const contents = (messages ?? [{ role: 'user', content: prompt }]).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }))

  // The free tier is sometimes briefly overloaded (HTTP 500/503): wait a moment and try again, up to 3 tries in all.
  let res
  for (let attempt = 1; ; attempt++) {
  try {
    res = await fetch(`${API_URL}/${AI_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema: toGeminiSchema(schema),
          maxOutputTokens: maxTokens,
          thinkingConfig: { thinkingLevel: 'low' }, // simple jobs: answer fast, keep free-tier usage low
        },
      }),
      signal: AbortSignal.timeout(30_000),
    })
  } catch (err) {
    console.error('AI request failed:', err)
    throw new AiError('Could not reach the AI service. Please try again.', 502)
  }
  if (![500, 503].includes(res.status) || attempt === 3) break
  console.warn(`AI busy (HTTP ${res.status}), retrying (${attempt}/2)…`)
  await new Promise((r) => setTimeout(r, attempt * 1500))
  }

  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw toAiError(res.status, body)

  if (body.promptFeedback?.blockReason) throw new AiError('The AI could not help with that request. Try wording it differently.', 422)
  const candidate = body.candidates?.[0]
  if (['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'RECITATION'].includes(candidate?.finishReason)) {
    throw new AiError('The AI could not help with that request. Try wording it differently.', 422)
  }
  const text = candidate?.content?.parts?.map((p) => p.text ?? '').join('')
  if (candidate?.finishReason === 'MAX_TOKENS' || !text) throw new AiError('The AI gave an incomplete answer. Please try again.', 502)

  let parsed
  try {
    parsed = schema.parse(JSON.parse(text))
  } catch (err) {
    console.error('AI answer did not match the schema:', err.message, text)
    throw new AiError('The AI gave an unexpected answer. Please try again.', 502)
  }
  return parsed
}

function toAiError(status, body) {
  const message = body?.error?.message ?? ''
  if (status === 401 || status === 403 || /api.?key/i.test(message)) {
    console.error('AI is not configured: GEMINI_API_KEY in server/.env was rejected.', message)
    return new AiError('AI features are not set up on this server yet.', 503)
  }
  if (status === 429) return new AiError('The AI is busy right now. Please try again in a minute.', 429)
  console.error(`AI request failed (${status}):`, message)
  // The code (e.g. "503 UNAVAILABLE") is Google's, not secret, and tells us why without digging through server logs.
  const code = [status, body?.error?.status].filter(Boolean).join(' ')
  return new AiError(`The AI could not answer right now (error ${code}). Please try again.`, 502)
}

/*
 * A small per-user limit so one account can't use up the free quota:
 * at most LIMIT AI requests per user in any WINDOW. In memory, so it resets when the server restarts.
 */
const LIMIT = 30
const WINDOW_MS = 10 * 60 * 1000
const recent = new Map() // userId -> timestamps

export function aiRateLimit(req, res, next) {
  const now = Date.now()
  const times = (recent.get(req.user.id) ?? []).filter((t) => now - t < WINDOW_MS)
  if (times.length >= LIMIT) return res.status(429).json({ error: 'You’ve used the AI a lot in the last few minutes. Please wait a little and try again.' })
  times.push(now)
  recent.set(req.user.id, times)
  next()
}
