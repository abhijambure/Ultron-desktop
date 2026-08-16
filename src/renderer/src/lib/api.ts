/**
 * Ultron API client — thin fetch wrappers for every backend endpoint.
 */

const BASE = 'http://127.0.0.1:8000'

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!res.ok) {
    const detail = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(detail?.detail ?? `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

// ── Health ────────────────────────────────────────────────────────────────────
export const healthCheck = () => apiFetch<{
  status: string
  version: string
  groq_configured: boolean
  uptime_seconds: number
  latency_ms: number
}>('/health')

// ── Chat ──────────────────────────────────────────────────────────────────────
export interface ChatStreamRequest {
  message: string
  conversation_id?: number | null
  model: string
  system_prompt?: string
}

/** Returns the raw Response so the caller can read the SSE stream. */
export async function streamChat(req: ChatStreamRequest): Promise<Response> {
  const res = await fetch(`${BASE}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  })
  if (!res.ok) {
    const detail = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(detail?.detail ?? `HTTP ${res.status}`)
  }
  return res
}

export const getModels = () => apiFetch<{ models: string[]; default: string }>('/chat/models')

// ── Conversations ─────────────────────────────────────────────────────────────
export interface ConversationSummary {
  id: number
  title: string
  model: string
  created_at: string
  updated_at: string
  message_count: number
}

export interface ConversationDetail extends ConversationSummary {
  messages: Array<{
    id: number
    role: string
    content: string
    model: string | null
    tokens_used: number
    created_at: string
  }>
}

export const listConversations = () => apiFetch<ConversationSummary[]>('/conversations')

export const getConversation = (id: number) =>
  apiFetch<ConversationDetail>(`/conversations/${id}`)

export const createConversation = (title?: string, model?: string) =>
  apiFetch<ConversationSummary>('/conversations', {
    method: 'POST',
    body: JSON.stringify({ title: title ?? 'New Chat', model: model ?? 'llama-3.3-70b-versatile' }),
  })

export const renameConversation = (id: number, title: string) =>
  apiFetch<ConversationSummary>(`/conversations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  })

export const deleteConversation = (id: number) =>
  fetch(`${BASE}/conversations/${id}`, { method: 'DELETE' })

export const clearAllConversations = () =>
  fetch(`${BASE}/conversations`, { method: 'DELETE' })

// ── System ────────────────────────────────────────────────────────────────────
export interface SystemMetrics {
  cpu: { percent: number; cores: number }
  ram: { percent: number; used_gb: number; total_gb: number }
  disk: { percent: number; free_gb: number; total_gb: number }
  battery: { percent: number; plugged: boolean; available: boolean }
  network: { bytes_sent: number; bytes_recv: number }
  uptime_seconds: number
}

export const getSystemMetrics = () => apiFetch<SystemMetrics>('/system')

// ── Voice ─────────────────────────────────────────────────────────────────────
export interface VoiceStatus {
  tts_available: boolean
  stt_available: boolean
  audio_available: boolean
  tts_engine: string | null
  stt_engine: string
  web_speech_fallback: boolean
}

export const getVoiceStatus = () => apiFetch<VoiceStatus>('/voice/status')

export const getVoiceDevices = () =>
  apiFetch<{ devices: Array<{ index: number; name: string; input: boolean; output: boolean }>; count: number }>('/voice/devices')

export const getVoiceVoices = () =>
  apiFetch<{ voices: Array<{ index: number; id: string; name: string }>; available: boolean }>('/voice/voices')

export interface SpeakRequest {
  text: string
  rate?: number
  volume?: number
  voice_index?: number
  return_audio?: boolean
}

export const speakText = (req: SpeakRequest) =>
  apiFetch<{ success: boolean; playing: boolean }>('/voice/speak', {
    method: 'POST',
    body: JSON.stringify(req),
  })

export interface VoiceConversationRequest {
  transcript: string
  conversation_id?: number | null
  model?: string
  speak_response?: boolean
  voice_rate?: number
  voice_volume?: number
}

export const voiceConversation = (req: VoiceConversationRequest) =>
  apiFetch<{ response: string; conversation_id: number; tokens: number; speaking: boolean }>('/voice/conversation', {
    method: 'POST',
    body: JSON.stringify(req),
  })


// Commands
export interface CommandResponse {
  success: boolean
  action_type: string
  data: Record<string, any>
  spoken_response: string
  visual_response: string
  requires_confirmation: boolean
  confirmation_prompt?: string | null
  error?: string | null
}

export const executeCommand = (
  command: string,
  options: { context?: Record<string, any>; user_confirmed?: boolean; detect_only?: boolean } = {},
) => apiFetch<CommandResponse>('/commands/execute', {
  method: 'POST',
  body: JSON.stringify({
    command,
    context: options.context ?? {},
    user_confirmed: options.user_confirmed ?? false,
    detect_only: options.detect_only ?? false,
  }),
})

export const detectCommand = (command: string, context?: Record<string, any>) =>
  executeCommand(command, { context, detect_only: true })

export const stopVoice = () =>
  apiFetch<{ success: boolean; interrupted: boolean }>('/voice/stop', { method: 'POST' })

export interface MicrophoneTestResult {
  success: boolean
  available?: boolean
  rms?: number
  error?: string
  [key: string]: any
}

export const testMicrophone = () =>
  apiFetch<MicrophoneTestResult>('/voice/test-microphone', { method: 'POST' })

export const getSettings = () => apiFetch<Record<string, string>>('/settings')

export const saveSetting = (key: string, value: string) =>
  apiFetch<{ key: string; value: string; updated_at?: string | null }>('/settings', {
    method: 'POST',
    body: JSON.stringify({ key, value }),
  })

export const saveSettings = async (data: Record<string, string>): Promise<void> => {
  await Promise.all(Object.entries(data).map(([key, value]) => saveSetting(key, value)))
}

export interface MemoryEntry {
  key: string
  value: string
  kind?: string
  updated_at?: string | null
  created_at?: string | null
}

export const listMemories = (keyword?: string) =>
  apiFetch<{ memories: MemoryEntry[]; count: number }>(`/memory${keyword ? `?keyword=${encodeURIComponent(keyword)}` : ''}`)

export const addMemory = (key: string, value: string, kind = 'preference') =>
  apiFetch<{ success: boolean; key: string; value: string; kind: string }>('/memory', {
    method: 'POST',
    body: JSON.stringify({ key, value, kind }),
  })

export const deleteMemory = (key: string) =>
  apiFetch<{ success: boolean; key: string }>(`/memory/${encodeURIComponent(key)}`, { method: 'DELETE' })

// Agentic OS
export interface AgentDefinition {
  name: string
  display_name: string
  description: string
  capabilities: string[]
  sensitive_actions: string[]
}

export interface AgentStatusResponse {
  agents: AgentDefinition[]
  router: {
    version: string
    supports_collaboration: boolean
    approval_first: boolean
  }
}

export const getAgentStatus = () => apiFetch<AgentStatusResponse>('/agents/status')
