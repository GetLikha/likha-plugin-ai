/**
 * @fileoverview Standalone AI Connector for Likha Web (v0.1.0).
 *
 * Prioritizes Chrome's built-in on-device AI (Gemini Nano via LanguageModel /
 * window.ai) for $0 local website editing, with optional BYOK adapters for
 * OpenAI (ChatGPT), Anthropic (Claude), Google Gemini API, and local Ollama.
 */
// Likha Web — Copyright (c) 2026 Likha / Asensado. AGPL-3.0-only.

export type AiProviderId = 'chrome-nano' | 'openai' | 'anthropic' | 'gemini' | 'ollama'
export type AiFallbackProviderId = 'none' | 'openai' | 'anthropic' | 'gemini' | 'ollama'
export type ChromeNanoAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable'

export interface ChromeNanoStatus {
  availability: ChromeNanoAvailability
  api: 'LanguageModel' | 'window.ai' | 'none'
  message: string
}

export interface EffectiveAiResolution {
  provider: AiProviderId
  usedFallback: boolean
  canRun: boolean
  downloading: boolean
  reason: string
}

interface ChromeDownloadMonitor {
  addEventListener: (event: 'downloadprogress', listener: (ev: { loaded?: number; total?: number }) => void) => void
}
interface ChromeSession { prompt: (input: string) => Promise<string>; destroy?: () => void }
interface ChromeApi {
  availability?: () => Promise<string>
  capabilities?: () => Promise<{ available?: string }>
  create: (opts?: { systemPrompt?: string; monitor?: (m: ChromeDownloadMonitor) => void }) => Promise<ChromeSession>
}

/**
 * Resolves the effective AI provider with graceful hardware degradation:
 * falls back to a cloud/Ollama provider if and only if explicitly linked.
 */
export function resolveEffectiveAiProvider(
  config: { provider: AiProviderId; fallbackProvider: AiFallbackProviderId; apiKey?: string },
  nanoStatus: ChromeNanoStatus,
): EffectiveAiResolution {
  if (config.provider !== 'chrome-nano') {
    const canRun = config.provider === 'ollama' || Boolean(config.apiKey?.trim())
    return { provider: config.provider, usedFallback: false, canRun, downloading: false, reason: canRun ? `Using ${config.provider}.` : `Link your ${config.provider} API key first.` }
  }
  if (nanoStatus.availability !== 'unavailable') {
    return { provider: 'chrome-nano', usedFallback: false, canRun: true, downloading: nanoStatus.availability === 'downloading', reason: nanoStatus.message }
  }
  if (config.fallbackProvider === 'ollama') {
    return { provider: 'ollama', usedFallback: true, canRun: true, downloading: false, reason: 'Local Gemini Nano unavailable — using linked local Ollama fallback.' }
  }
  if (config.fallbackProvider !== 'none' && config.apiKey?.trim()) {
    return { provider: config.fallbackProvider, usedFallback: true, canRun: true, downloading: false, reason: `Local Gemini Nano unavailable — using linked ${config.fallbackProvider} fallback.` }
  }
  return { provider: 'chrome-nano', usedFallback: false, canRun: false, downloading: false, reason: 'Device/browser does not meet Chrome Gemini Nano requirements and no fallback API is linked.' }
}

/** Detects whether Chrome's built-in local AI (Gemini Nano) is ready on-device. */
export async function detectChromeNano(runtime: Record<string, unknown> = globalThis as Record<string, unknown>): Promise<ChromeNanoStatus> {
  const lm = runtime.LanguageModel as ChromeApi | undefined
  if (lm && typeof lm.create === 'function') {
    const raw = typeof lm.availability === 'function' ? await lm.availability() : 'available'
    const availability = raw === 'available' || raw === 'readily' ? 'available' : raw === 'downloadable' || raw === 'after-download' ? 'downloadable' : raw === 'downloading' ? 'downloading' : 'unavailable'
    return { availability, api: 'LanguageModel', message: `Chrome Built-in AI (Gemini Nano): ${availability}` }
  }
  const legacy = (runtime.ai as { languageModel?: ChromeApi } | undefined)?.languageModel
  if (legacy && typeof legacy.create === 'function') {
    const caps = typeof legacy.capabilities === 'function' ? await legacy.capabilities() : { available: 'readily' }
    const raw = String(caps?.available || 'no')
    const availability = raw === 'readily' || raw === 'available' ? 'available' : raw === 'after-download' ? 'downloadable' : 'unavailable'
    return { availability, api: 'window.ai', message: `Chrome Built-in AI (Gemini Nano): ${availability}` }
  }
  return { availability: 'unavailable', api: 'none', message: 'Chrome Built-in AI (Gemini Nano) not detected; use Ollama or a BYOK API key.' }
}
