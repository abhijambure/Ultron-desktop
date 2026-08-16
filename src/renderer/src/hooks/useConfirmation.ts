/**
 * useConfirmation Hook
 * 
 * Convenient hook for requesting user confirmations.
 * Automatically applies templates and handles responses.
 */

import { useAppStore } from '../store/useAppStore'
import { getTemplate, CONFIRMATION_TEMPLATES } from '../lib/confirmationTemplates'
import type { ConfirmationRequest, ConfirmationResponse } from '../types/confirmation'

export function useConfirmation() {
  const { requestConfirmation } = useAppStore()

  /**
   * Request confirmation with automatic template application
   */
  const confirm = async (
    request: Omit<ConfirmationRequest, 'id' | 'requestedAt'>
  ): Promise<boolean> => {
    const response = await requestConfirmation(request)
    return response.confirmed
  }

  /**
   * Quick confirmation using a template
   */
  const confirmWithTemplate = async (
    templateKey: string,
    data: Record<string, string>,
    overrides?: Partial<Omit<ConfirmationRequest, 'id' | 'requestedAt'>>
  ): Promise<boolean> => {
    const template = getTemplate(templateKey)
    
    if (!template) {
      throw new Error(`Template "${templateKey}" not found`)
    }

    // Apply template
    const request: Omit<ConfirmationRequest, 'id' | 'requestedAt'> = {
      category: template.category,
      level: template.level,
      title: template.defaultTitle,
      message: template.defaultMessage(data.name ?? data.count ?? ''),
      impact: template.defaultImpact,
      requireTyping: template.requireTyping,
      confirmationPhrase: data.name ?? data.count ?? template.defaultTitle,
      countdown: template.countdown,
      checkboxes: template.checkboxes,
      metadata: { icon: template.icon, color: template.color },
      ...overrides,
    }

    return confirm(request)
  }

  /**
   * Quick destructive confirmation (delete file, etc.)
   */
  const confirmDestructive = async (
    title: string,
    message: string,
    details?: string
  ): Promise<boolean> => {
    return confirm({
      category: 'destructive',
      level: 'danger',
      title,
      message,
      details,
      impact: 'This action cannot be easily undone.',
      metadata: { icon: 'AlertTriangle', color: 'red' },
    })
  }

  /**
   * Quick sensitive confirmation (send message, etc.)
   */
  const confirmSensitive = async (
    title: string,
    message: string,
    checkboxLabel?: string
  ): Promise<boolean> => {
    return confirm({
      category: 'sensitive',
      level: 'warning',
      title,
      message,
      impact: 'This action will be performed immediately.',
      checkboxes: checkboxLabel ? [
        { id: 'confirm-check', label: checkboxLabel, required: true }
      ] : undefined,
      metadata: { icon: 'Shield', color: 'blue' },
    })
  }

  /**
   * Quick system confirmation (shutdown, restart, etc.)
   */
  const confirmSystem = async (
    action: 'shutdown' | 'restart' | 'sleep' | 'lock',
    countdown: number = 3
  ): Promise<boolean> => {
    const templates = {
      shutdown: 'SHUTDOWN',
      restart: 'RESTART',
      sleep: 'SLEEP',
      lock: 'LOCK',
    }
    return confirmWithTemplate(templates[action], {}, { countdown })
  }

  /**
   * Quick delete confirmation
   */
  const confirmDelete = async (
    itemName: string,
    itemType: 'file' | 'folder' | 'multiple' = 'file',
    permanent: boolean = false
  ): Promise<boolean> => {
    const templates = {
      file: permanent ? 'DELETE_PERMANENT' : 'DELETE_FILE',
      folder: 'DELETE_FOLDER',
      multiple: 'DELETE_MULTIPLE',
    }
    return confirmWithTemplate(templates[itemType], { name: itemName })
  }

  /**
   * Get confirmation history
   */
  const getHistory = () => {
    return useAppStore.getState().confirmationHistory
  }

  /**
   * Clear confirmation history
   */
  const clearHistory = () => {
    useAppStore.getState().clearConfirmationHistory()
  }

  return {
    confirm,
    confirmWithTemplate,
    confirmDestructive,
    confirmSensitive,
    confirmSystem,
    confirmDelete,
    getHistory,
    clearHistory,
  }
}

// ── Type-safe template helpers ────────────────────────────────────────────────

export type TemplateKey = keyof typeof CONFIRMATION_TEMPLATES

/**
 * Type-safe template confirmation
 */
export function useTemplateConfirmation<K extends TemplateKey>(templateKey: K) {
  const { confirmWithTemplate } = useConfirmation()
  
  return (data: Record<string, string>, overrides?: Partial<Omit<ConfirmationRequest, 'id' | 'requestedAt'>>) =>
    confirmWithTemplate(templateKey, data, overrides)
}
