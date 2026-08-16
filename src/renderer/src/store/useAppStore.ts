import { create } from 'zustand'
import type {
  ConfirmationRequest,
  ConfirmationResponse,
  ConfirmationHistoryEntry,
} from '../types/confirmation'

export type View =
  | 'chat' | 'voice' | 'automation' | 'browser'
  | 'files' | 'documents' | 'code' | 'plugins' | 'memory' | 'settings'

export type BackendStatus = 'checking' | 'online' | 'offline'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  isStreaming?: boolean
  tokens?: number
  model?: string
}

export interface Conversation {
  id: number
  title: string
  model: string
  created_at: string
  updated_at: string
  message_count: number
}

export interface Toast {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  title: string
  message?: string
}

export const GROQ_MODELS = [
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B' },
  { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B' },
  { id: 'llama3-70b-8192', label: 'Llama 3 70B' },
  { id: 'llama3-8b-8192', label: 'Llama 3 8B' },
  { id: 'mixtral-8x7b-32768', label: 'Mixtral 8x7B' },
  { id: 'gemma2-9b-it', label: 'Gemma 2 9B' },
]

interface AppState {
  // Navigation
  activeView: View
  sidebarCollapsed: boolean

  // App phase
  splashDone: boolean

  // Backend
  backendStatus: BackendStatus
  groqStatus: BackendStatus

  // AI Model
  selectedModel: string

  // Chat — in-memory messages for the active conversation
  messages: Message[]
  isGenerating: boolean
  currentConversationId: number | null

  // Conversation list (sidebar)
  conversations: Conversation[]

  // Voice
  voiceActive: boolean
  isListening: boolean
  isSpeaking: boolean
  voiceTranscript: string
  voiceServiceStatus: 'offline' | 'initializing' | 'ready' | 'listening' | 'processing' | 'speaking' | 'error'

  // Toasts
  toasts: Toast[]

  // Confirmations
  currentConfirmation: ConfirmationRequest | null
  confirmationQueue: ConfirmationRequest[]
  confirmationHistory: ConfirmationHistoryEntry[]
  confirmationResolver: ((response: ConfirmationResponse) => void) | null

  // Actions — navigation
  setActiveView: (view: View) => void
  toggleSidebar: () => void
  setSplashDone: (done: boolean) => void

  // Actions — backend
  setBackendStatus: (status: BackendStatus) => void
  setGroqStatus: (status: BackendStatus) => void

  // Actions — model
  setSelectedModel: (model: string) => void

  // Actions — messages
  addMessage: (msg: Omit<Message, 'id' | 'timestamp'>) => string
  updateMessage: (id: string, patch: Partial<Message>) => void
  clearMessages: () => void
  setIsGenerating: (val: boolean) => void

  // Actions — conversations
  setCurrentConversationId: (id: number | null) => void
  setConversations: (convs: Conversation[]) => void
  addConversation: (conv: Conversation) => void
  updateConversation: (id: number, patch: Partial<Conversation>) => void
  removeConversation: (id: number) => void

  // Actions — voice
  setVoiceActive: (v: boolean) => void
  setIsListening: (v: boolean) => void
  setIsSpeaking: (v: boolean) => void
  setVoiceTranscript: (t: string) => void
  setVoiceServiceStatus: (s: 'offline' | 'initializing' | 'ready' | 'listening' | 'processing' | 'speaking' | 'error') => void

  // Actions — toasts
  addToast: (toast: Omit<Toast, 'id'>) => void
  removeToast: (id: string) => void

  // Actions — confirmations
  requestConfirmation: (request: Omit<ConfirmationRequest, 'id' | 'requestedAt'>) => Promise<ConfirmationResponse>
  respondToConfirmation: (response: ConfirmationResponse) => void
  cancelConfirmation: () => void
  clearConfirmationHistory: () => void
}

export const useAppStore = create<AppState>((set, get) => ({
  activeView: 'chat',
  sidebarCollapsed: false,
  splashDone: false,
  backendStatus: 'checking',
  groqStatus: 'checking',
  selectedModel: GROQ_MODELS[0].id,
  messages: [],
  isGenerating: false,
  currentConversationId: null,
  conversations: [],
  voiceActive: false,
  isListening: false,
  isSpeaking: false,
  voiceTranscript: '',
  voiceServiceStatus: 'offline',
  toasts: [],
  currentConfirmation: null,
  confirmationQueue: [],
  confirmationHistory: [],
  confirmationResolver: null,

  setActiveView: (view) => set({ activeView: view }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSplashDone: (done) => set({ splashDone: done }),
  setBackendStatus: (status) => set({ backendStatus: status }),
  setGroqStatus: (status) => set({ groqStatus: status }),
  setSelectedModel: (model) => set({ selectedModel: model }),

  addMessage: (msg) => {
    const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2)}`
    set((s) => ({
      messages: [...s.messages, { ...msg, id, timestamp: new Date() }],
    }))
    return id
  },
  updateMessage: (id, patch) =>
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    })),
  clearMessages: () => set({ messages: [], currentConversationId: null }),
  setIsGenerating: (val) => set({ isGenerating: val }),

  setCurrentConversationId: (id) => set({ currentConversationId: id }),
  setConversations: (convs) => set({ conversations: convs }),
  addConversation: (conv) =>
    set((s) => ({ conversations: [conv, ...s.conversations] })),
  updateConversation: (id, patch) =>
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    })),
  removeConversation: (id) =>
    set((s) => ({
      conversations: s.conversations.filter((c) => c.id !== id),
      currentConversationId: s.currentConversationId === id ? null : s.currentConversationId,
      messages: s.currentConversationId === id ? [] : s.messages,
    })),

  setVoiceActive: (v) => set({ voiceActive: v }),
  setIsListening: (v) => set({ isListening: v }),
  setIsSpeaking: (v) => set({ isSpeaking: v }),
  setVoiceTranscript: (t) => set({ voiceTranscript: t }),
  setVoiceServiceStatus: (s) => set({ voiceServiceStatus: s }),

  addToast: (toast) => {
    const id = `toast_${Date.now()}`
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }))
    setTimeout(() => get().removeToast(id), 4500)
  },
  removeToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  // Confirmation actions
  requestConfirmation: (request) => {
    return new Promise<ConfirmationResponse>((resolve) => {
      const id = `confirm_${Date.now()}_${Math.random().toString(36).slice(2)}`
      const fullRequest: ConfirmationRequest = {
        ...request,
        id,
        requestedAt: new Date(),
      }

      // If no confirmation is currently showing, show this one
      const state = get()
      if (!state.currentConfirmation) {
        set({
          currentConfirmation: fullRequest,
          confirmationResolver: resolve,
        })
      } else {
        // Queue it
        set((s) => ({
          confirmationQueue: [...s.confirmationQueue, fullRequest],
        }))
        // Store resolver for later
        // Note: This is simplified - in production, you'd want a map of id -> resolver
      }
    })
  },

  respondToConfirmation: (response) => {
    const state = get()
    
    // Call resolver if exists
    if (state.confirmationResolver) {
      state.confirmationResolver(response)
    }

    // Add to history
    if (state.currentConfirmation) {
      const historyEntry: ConfirmationHistoryEntry = {
        id: response.id,
        request: state.currentConfirmation,
        response,
      }
      set((s) => ({
        confirmationHistory: [historyEntry, ...s.confirmationHistory].slice(0, 100),
      }))

      // Log to backend (fire and forget)
      fetch('http://127.0.0.1:8000/confirmations/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: state.currentConfirmation.id,
          category: state.currentConfirmation.category,
          level: state.currentConfirmation.level,
          title: state.currentConfirmation.title,
          message: state.currentConfirmation.message,
          details: state.currentConfirmation.details,
          impact: state.currentConfirmation.impact,
          confirmed: response.confirmed,
          response_time_ms: response.responseTime,
          typed_phrase: response.typedPhrase,
          checkbox_states: response.checkboxStates,
          metadata: response.metadata,
          requested_at: state.currentConfirmation.requestedAt.toISOString(),
          responded_at: response.respondedAt.toISOString(),
        }),
      }).catch(err => console.warn('Failed to log confirmation:', err))
    }

    // Clear current and show next from queue
    const nextQueue = state.confirmationQueue
    if (nextQueue.length > 0) {
      const [next, ...rest] = nextQueue
      set({
        currentConfirmation: next,
        confirmationQueue: rest,
        confirmationResolver: null, // Would need to retrieve from map in production
      })
    } else {
      set({
        currentConfirmation: null,
        confirmationResolver: null,
      })
    }
  },

  cancelConfirmation: () => {
    const state = get()
    if (state.currentConfirmation && state.confirmationResolver) {
      // Call resolver with cancelled response
      state.confirmationResolver({
        id: state.currentConfirmation.id,
        confirmed: false,
        respondedAt: new Date(),
        responseTime: Date.now() - state.currentConfirmation.requestedAt.getTime(),
      })
    }
    
    // Clear current and show next from queue
    const nextQueue = state.confirmationQueue
    if (nextQueue.length > 0) {
      const [next, ...rest] = nextQueue
      set({
        currentConfirmation: next,
        confirmationQueue: rest,
        confirmationResolver: null,
      })
    } else {
      set({
        currentConfirmation: null,
        confirmationResolver: null,
      })
    }
  },

  clearConfirmationHistory: () => set({ confirmationHistory: [] }),
}))
