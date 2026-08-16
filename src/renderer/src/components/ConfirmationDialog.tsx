/**
 * Unified Confirmation Dialog Component
 * 
 * Reusable confirmation dialog with templates, progressive disclosure,
 * keyboard shortcuts, and animations.
 */

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X, Check, AlertTriangle, Info, AlertCircle, ChevronDown, ChevronUp,
  Shield, Trash2, Zap, Monitor, DollarSign, Eye, Lock, Send, Code,
  Power, RotateCcw, Moon, Camera, MapPin, MessageSquare, Database,
  FolderX, Layers, Download, CreditCard, Calendar, Share2, Mic
} from 'lucide-react'
import type { ConfirmationRequest, ConfirmationResponse, ConfirmationCheckbox } from '../types/confirmation'
import { getLevelColor } from '../lib/confirmationTemplates'

// ── Icon Map ──────────────────────────────────────────────────────────────────

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  AlertTriangle, Info, AlertCircle, Shield, Trash2, Zap, Monitor, DollarSign,
  Eye, Lock, Send, Code, Power, RotateCcw, Moon, Camera, MapPin, MessageSquare,
  Database, FolderX, Layers, Download, CreditCard, Calendar, Share2, Mic,
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface ConfirmationDialogProps {
  request: ConfirmationRequest
  onConfirm: (response: ConfirmationResponse) => void
  onCancel: () => void
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function ConfirmationDialog({
  request,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps): React.JSX.Element {
  const [showDetails, setShowDetails] = useState(false)
  const [checkboxStates, setCheckboxStates] = useState<Record<string, boolean>>(
    request.checkboxes?.reduce((acc, cb) => ({ ...acc, [cb.id]: cb.checked ?? false }), {}) ?? {}
  )
  const [typedPhrase, setTypedPhrase] = useState('')
  const [countdown, setCountdown] = useState(request.countdown ?? 0)
  const startTime = useRef(Date.now())
  const inputRef = useRef<HTMLInputElement>(null)

  // Color based on level
  const levelColor = getLevelColor(request.level)
  const colorClasses = {
    blue: { bg: 'bg-blue-500/20', border: 'border-blue-500/40', text: 'text-blue-400', button: 'bg-blue-500 hover:bg-blue-400' },
    yellow: { bg: 'bg-yellow-500/20', border: 'border-yellow-500/40', text: 'text-yellow-400', button: 'bg-yellow-500 hover:bg-yellow-400' },
    orange: { bg: 'bg-orange-500/20', border: 'border-orange-500/40', text: 'text-orange-400', button: 'bg-orange-500 hover:bg-orange-400' },
    red: { bg: 'bg-red-500/20', border: 'border-red-500/40', text: 'text-red-400', button: 'bg-red-500 hover:bg-red-400' },
  }
  const colors = colorClasses[levelColor as keyof typeof colorClasses] ?? colorClasses.blue

  // Icon from request or default
  const IconComponent = ICON_MAP[request.metadata?.icon as string ?? 'AlertTriangle'] ?? AlertTriangle

  // Countdown timer
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  // Focus input if requireTyping
  useEffect(() => {
    if (request.requireTyping && inputRef.current) {
      inputRef.current.focus()
    }
  }, [request.requireTyping])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      // ESC = cancel
      if (e.key === 'Escape') {
        e.preventDefault()
        handleCancel()
      }
      // Enter = confirm (if not typing)
      if (e.key === 'Enter' && !request.requireTyping && canConfirm) {
        e.preventDefault()
        handleConfirm()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [request.requireTyping, checkboxStates, typedPhrase, countdown])

  // Check if can confirm
  const requiredCheckboxes = request.checkboxes?.filter(cb => cb.required) ?? []
  const allCheckboxesChecked = requiredCheckboxes.every(cb => checkboxStates[cb.id])
  const phraseMatches = !request.requireTyping || 
    (typedPhrase.trim().toLowerCase() === (request.confirmationPhrase ?? request.title).toLowerCase())
  const countdownDone = countdown === 0
  const canConfirm = allCheckboxesChecked && phraseMatches && countdownDone

  // Handle confirm
  const handleConfirm = (): void => {
    if (!canConfirm) return

    const response: ConfirmationResponse = {
      id: request.id,
      confirmed: true,
      respondedAt: new Date(),
      responseTime: Date.now() - startTime.current,
      typedPhrase: request.requireTyping ? typedPhrase : undefined,
      checkboxStates: request.checkboxes ? checkboxStates : undefined,
      metadata: request.metadata,
    }
    onConfirm(response)
  }

  // Handle cancel
  const handleCancel = (): void => {
    const response: ConfirmationResponse = {
      id: request.id,
      confirmed: false,
      respondedAt: new Date(),
      responseTime: Date.now() - startTime.current,
      metadata: request.metadata,
    }
    onConfirm(response)
    onCancel()
  }

  // Toggle checkbox
  const toggleCheckbox = (id: string): void => {
    setCheckboxStates(prev => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={handleCancel}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: 'spring', damping: 20 }}
        className={`glass-dark rounded-2xl p-6 max-w-md w-full mx-4 border ${colors.border} shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start gap-4 mb-4">
          <div className={`w-12 h-12 rounded-xl ${colors.bg} flex items-center justify-center flex-shrink-0`}>
            <IconComponent size={24} className={colors.text} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-white mb-1">{request.title}</h3>
            <p className="text-sm text-gray-400 leading-relaxed">{request.message}</p>
          </div>
        </div>

        {/* Affected Items */}
        {request.affectedItems && request.affectedItems.length > 0 && (
          <div className="mb-4 p-3 rounded-lg bg-white/5 border border-white/10">
            <p className="text-xs text-gray-500 mb-2">Affected items:</p>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {request.affectedItems.map((item, i) => (
                <div key={i} className="text-xs text-gray-300 truncate">• {item}</div>
              ))}
            </div>
          </div>
        )}

        {/* Impact */}
        {request.impact && (
          <div className={`mb-4 p-3 rounded-lg ${colors.bg} border ${colors.border}`}>
            <div className="flex items-start gap-2">
              <AlertCircle size={14} className={`${colors.text} mt-0.5 flex-shrink-0`} />
              <p className={`text-xs ${colors.text} leading-relaxed`}>{request.impact}</p>
            </div>
          </div>
        )}

        {/* Details (Progressive Disclosure) */}
        {request.details && (
          <div className="mb-4">
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="flex items-center gap-2 text-xs text-gray-400 hover:text-gray-200 transition-colors"
            >
              {showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {showDetails ? 'Hide details' : 'Show details'}
            </button>
            <AnimatePresence>
              {showDetails && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <p className="text-xs text-gray-400 mt-2 leading-relaxed">{request.details}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Checkboxes */}
        {request.checkboxes && request.checkboxes.length > 0 && (
          <div className="mb-4 space-y-2">
            {request.checkboxes.map((checkbox: ConfirmationCheckbox) => (
              <label
                key={checkbox.id}
                className="flex items-start gap-2 cursor-pointer group"
              >
                <div
                  onClick={() => toggleCheckbox(checkbox.id)}
                  className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${
                    checkboxStates[checkbox.id]
                      ? `${colors.border} ${colors.bg}`
                      : 'border-gray-600 hover:border-gray-500'
                  }`}
                >
                  {checkboxStates[checkbox.id] && (
                    <Check size={10} className={colors.text} />
                  )}
                </div>
                <span className="text-xs text-gray-300 group-hover:text-white transition-colors leading-relaxed">
                  {checkbox.label}
                  {checkbox.required && <span className="text-red-400 ml-1">*</span>}
                </span>
              </label>
            ))}
          </div>
        )}

        {/* Type to confirm */}
        {request.requireTyping && (
          <div className="mb-4">
            <label className="block text-xs text-gray-400 mb-2">
              Type <strong className="text-white">{request.confirmationPhrase ?? request.title}</strong> to confirm:
            </label>
            <input
              ref={inputRef}
              type="text"
              value={typedPhrase}
              onChange={(e) => setTypedPhrase(e.target.value)}
              placeholder={request.confirmationPhrase ?? request.title}
              className={`w-full bg-navy-800 border rounded-lg px-3 py-2 text-sm text-gray-200 placeholder-gray-600 outline-none transition-colors ${
                phraseMatches ? 'border-green-500/60' : 'border-white/10 focus:border-blue-500/60'
              }`}
            />
          </div>
        )}

        {/* Countdown */}
        {request.countdown && countdown > 0 && (
          <div className="mb-4 text-center">
            <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg ${colors.bg} border ${colors.border}`}>
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
                className={`w-2 h-2 rounded-full ${colors.text.replace('text', 'bg')}`}
              />
              <span className={`text-sm font-mono ${colors.text}`}>
                Please wait {countdown}s...
              </span>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleCancel}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/10 text-sm text-gray-300 hover:bg-white/5 transition-colors"
          >
            <X size={14} />
            {request.cancelText ?? 'Cancel'}
          </motion.button>
          
          <motion.button
            whileHover={canConfirm ? { scale: 1.02 } : {}}
            whileTap={canConfirm ? { scale: 0.98 } : {}}
            onClick={handleConfirm}
            disabled={!canConfirm}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm text-white transition-all ${
              canConfirm
                ? `${colors.button} shadow-lg`
                : 'bg-gray-700 opacity-50 cursor-not-allowed'
            }`}
          >
            <Check size={14} />
            {request.confirmText ?? 'Confirm'}
          </motion.button>
        </div>

        {/* Keyboard hints */}
        <div className="mt-3 flex items-center justify-center gap-4 text-[10px] text-gray-600">
          <span><kbd className="px-1 py-0.5 rounded bg-white/5 border border-white/10">ESC</kbd> Cancel</span>
          {!request.requireTyping && (
            <span><kbd className="px-1 py-0.5 rounded bg-white/5 border border-white/10">Enter</kbd> Confirm</span>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
