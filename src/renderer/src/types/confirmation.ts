/**
 * Unified Confirmation Dialog System - Type Definitions
 * 
 * Provides type-safe confirmation dialog system with templates,
 * progressive disclosure, and logging.
 */

// ── Confirmation Severity Levels ──────────────────────────────────────────────

export type ConfirmationLevel = 'info' | 'warning' | 'danger' | 'critical'

// ── Action Categories ─────────────────────────────────────────────────────────

export type ActionCategory = 
  | 'destructive'      // Delete files, clear data, reset settings
  | 'sensitive'        // Send messages, make calls, share data
  | 'automation'       // Execute system commands, scripts
  | 'system'           // Power actions (shutdown, restart, sleep)
  | 'financial'        // Purchases, payments, subscriptions
  | 'privacy'          // Share location, camera, microphone access

// ── Confirmation Request ──────────────────────────────────────────────────────

export interface ConfirmationRequest {
  /** Unique identifier for this confirmation request */
  id: string
  
  /** Action category determines template and styling */
  category: ActionCategory
  
  /** Severity level affects visual emphasis and required interaction */
  level: ConfirmationLevel
  
  /** Main title of the confirmation dialog */
  title: string
  
  /** Primary description of what will happen */
  message: string
  
  /** Optional detailed explanation (progressive disclosure) */
  details?: string
  
  /** Optional list of items affected (files, contacts, etc.) */
  affectedItems?: string[]
  
  /** Optional impact description (cannot be undone, permanent, etc.) */
  impact?: string
  
  /** Confirm button text (default: "Confirm") */
  confirmText?: string
  
  /** Cancel button text (default: "Cancel") */
  cancelText?: string
  
  /** Require typing confirmation phrase (for critical actions) */
  requireTyping?: boolean
  
  /** Phrase user must type to confirm (if requireTyping is true) */
  confirmationPhrase?: string
  
  /** Optional countdown before confirm button enables (seconds) */
  countdown?: number
  
  /** Optional checkbox confirmations (e.g., "I understand this is permanent") */
  checkboxes?: ConfirmationCheckbox[]
  
  /** Metadata to pass back with confirmation result */
  metadata?: Record<string, unknown>
  
  /** Timestamp when confirmation was requested */
  requestedAt: Date
}

export interface ConfirmationCheckbox {
  id: string
  label: string
  required: boolean
  checked?: boolean
}

// ── Confirmation Response ─────────────────────────────────────────────────────

export interface ConfirmationResponse {
  /** Same ID as the request */
  id: string
  
  /** User decision */
  confirmed: boolean
  
  /** Timestamp when user responded */
  respondedAt: Date
  
  /** Time taken to make decision (ms) */
  responseTime: number
  
  /** If requireTyping was true, what user typed */
  typedPhrase?: string
  
  /** Checkbox states (if any) */
  checkboxStates?: Record<string, boolean>
  
  /** Original request metadata */
  metadata?: Record<string, unknown>
}

// ── Confirmation Templates ────────────────────────────────────────────────────

export interface ConfirmationTemplate {
  category: ActionCategory
  level: ConfirmationLevel
  icon: string  // Lucide icon name
  color: string // Tailwind color class
  defaultTitle: string
  defaultMessage: (details: string) => string
  defaultImpact?: string
  requireTyping?: boolean
  countdown?: number
  checkboxes?: ConfirmationCheckbox[]
}

// ── Confirmation History Entry ────────────────────────────────────────────────

export interface ConfirmationHistoryEntry {
  id: string
  request: ConfirmationRequest
  response: ConfirmationResponse
  /** For backend logging */
  sessionId?: string
  userId?: string
}

// ── Confirmation Store State ──────────────────────────────────────────────────

export interface ConfirmationState {
  /** Current pending confirmation (only one at a time) */
  current: ConfirmationRequest | null
  
  /** Queue of pending confirmations */
  queue: ConfirmationRequest[]
  
  /** Recent confirmation history (in-memory, last 100) */
  history: ConfirmationHistoryEntry[]
  
  /** Resolver function for the current confirmation */
  resolver: ((response: ConfirmationResponse) => void) | null
}

// ── Confirmation Hook Return Type ─────────────────────────────────────────────

export interface UseConfirmationReturn {
  /** Request a confirmation from user */
  requestConfirmation: (request: Omit<ConfirmationRequest, 'id' | 'requestedAt'>) => Promise<ConfirmationResponse>
  
  /** Respond to current confirmation */
  confirmCurrent: (confirmed: boolean, additionalData?: Partial<ConfirmationResponse>) => void
  
  /** Cancel current confirmation */
  cancelCurrent: () => void
  
  /** Get confirmation history */
  getHistory: () => ConfirmationHistoryEntry[]
  
  /** Clear confirmation history */
  clearHistory: () => void
  
  /** Check if confirmation is pending */
  isPending: boolean
  
  /** Current confirmation request */
  currentRequest: ConfirmationRequest | null
}
