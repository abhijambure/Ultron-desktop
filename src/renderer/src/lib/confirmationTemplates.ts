/**
 * Confirmation Dialog Templates
 * 
 * Pre-defined templates for common confirmation types.
 */

import type { ConfirmationTemplate, ConfirmationCheckbox } from '../types/confirmation'

// ── Template Definitions ──────────────────────────────────────────────────────

export const CONFIRMATION_TEMPLATES: Record<string, ConfirmationTemplate> = {
  // ── Destructive Actions ─────────────────────────────────────────────────────
  
  DELETE_FILE: {
    category: 'destructive',
    level: 'warning',
    icon: 'Trash2',
    color: 'red',
    defaultTitle: 'Delete File',
    defaultMessage: (name: string) => `Are you sure you want to delete "${name}"?`,
    defaultImpact: 'This file will be moved to the Recycle Bin and can be restored.',
  },
  
  DELETE_FOLDER: {
    category: 'destructive',
    level: 'danger',
    icon: 'FolderX',
    color: 'red',
    defaultTitle: 'Delete Folder',
    defaultMessage: (name: string) => `Are you sure you want to delete the folder "${name}" and all its contents?`,
    defaultImpact: 'All files in this folder will be moved to the Recycle Bin.',
  },
  
  DELETE_MULTIPLE: {
    category: 'destructive',
    level: 'danger',
    icon: 'Trash2',
    color: 'red',
    defaultTitle: 'Delete Multiple Items',
    defaultMessage: (count: string) => `Are you sure you want to delete ${count} items?`,
    defaultImpact: 'All selected items will be moved to the Recycle Bin.',
  },
  
  DELETE_PERMANENT: {
    category: 'destructive',
    level: 'critical',
    icon: 'AlertTriangle',
    color: 'red',
    defaultTitle: 'Permanent Delete',
    defaultMessage: (name: string) => `PERMANENTLY delete "${name}"? This cannot be undone.`,
    defaultImpact: 'This action bypasses the Recycle Bin. The file will be gone forever.',
    requireTyping: true,
    checkboxes: [
      {
        id: 'understand-permanent',
        label: 'I understand this action is permanent and cannot be undone',
        required: true,
      },
    ],
  },
  
  CLEAR_DATA: {
    category: 'destructive',
    level: 'danger',
    icon: 'Database',
    color: 'orange',
    defaultTitle: 'Clear Data',
    defaultMessage: (dataType: string) => `Are you sure you want to clear all ${dataType}?`,
    defaultImpact: 'This will remove all stored data. This action cannot be undone.',
    checkboxes: [
      {
        id: 'understand-clear',
        label: 'I understand this will delete all data',
        required: true,
      },
    ],
  },
  
  RESET_SETTINGS: {
    category: 'destructive',
    level: 'warning',
    icon: 'RotateCcw',
    color: 'orange',
    defaultTitle: 'Reset Settings',
    defaultMessage: () => 'Reset all settings to defaults?',
    defaultImpact: 'Your custom preferences will be lost. The app will restart.',
  },
  
  // ── Sensitive Actions ───────────────────────────────────────────────────────
  
  SEND_MESSAGE: {
    category: 'sensitive',
    level: 'warning',
    icon: 'Send',
    color: 'blue',
    defaultTitle: 'Send Message',
    defaultMessage: (to: string) => `Send message to ${to}?`,
    defaultImpact: 'This message will be sent immediately and cannot be recalled.',
    checkboxes: [
      {
        id: 'reviewed-content',
        label: 'I have reviewed the message content',
        required: true,
      },
    ],
  },
  
  SEND_WHATSAPP: {
    category: 'sensitive',
    level: 'warning',
    icon: 'MessageSquare',
    color: 'green',
    defaultTitle: 'Send WhatsApp Message',
    defaultMessage: (to: string) => `Send WhatsApp message to ${to}?`,
    defaultImpact: 'Message will be sent via WhatsApp and visible to the recipient immediately.',
    checkboxes: [
      {
        id: 'reviewed-content',
        label: 'I have reviewed the message content',
        required: true,
      },
      {
        id: 'correct-recipient',
        label: 'I have verified the recipient is correct',
        required: true,
      },
    ],
  },
  
  SHARE_LOCATION: {
    category: 'privacy',
    level: 'warning',
    icon: 'MapPin',
    color: 'purple',
    defaultTitle: 'Share Location',
    defaultMessage: (with_: string) => `Share your location with ${with_}?`,
    defaultImpact: 'Your current location will be visible to the recipient.',
  },
  
  CAMERA_ACCESS: {
    category: 'privacy',
    level: 'info',
    icon: 'Camera',
    color: 'blue',
    defaultTitle: 'Camera Access',
    defaultMessage: (app: string) => `Allow ${app} to access your camera?`,
    defaultImpact: 'This app will be able to capture photos and videos.',
  },
  
  // ── Automation Actions ──────────────────────────────────────────────────────
  
  RUN_SCRIPT: {
    category: 'automation',
    level: 'warning',
    icon: 'Code',
    color: 'yellow',
    defaultTitle: 'Run Script',
    defaultMessage: (name: string) => `Execute script "${name}"?`,
    defaultImpact: 'This script will have access to your system and files.',
    checkboxes: [
      {
        id: 'trust-script',
        label: 'I trust this script and its source',
        required: true,
      },
    ],
  },
  
  AUTOMATION_ACTION: {
    category: 'automation',
    level: 'info',
    icon: 'Zap',
    color: 'yellow',
    defaultTitle: 'Execute Automation',
    defaultMessage: (action: string) => `Execute automation: ${action}?`,
    defaultImpact: 'This will perform the automated action immediately.',
  },
  
  BULK_OPERATION: {
    category: 'automation',
    level: 'warning',
    icon: 'Layers',
    color: 'orange',
    defaultTitle: 'Bulk Operation',
    defaultMessage: (count: string) => `Perform operation on ${count} items?`,
    defaultImpact: 'This will process all selected items. Large operations may take time.',
  },
  
  // ── System Actions ──────────────────────────────────────────────────────────
  
  SHUTDOWN: {
    category: 'system',
    level: 'critical',
    icon: 'Power',
    color: 'red',
    defaultTitle: 'Shutdown Computer',
    defaultMessage: () => 'Shutdown your computer?',
    defaultImpact: 'All applications will close and your computer will shut down in 10 seconds.',
    countdown: 3,
    checkboxes: [
      {
        id: 'saved-work',
        label: 'I have saved all my work',
        required: true,
      },
    ],
  },
  
  RESTART: {
    category: 'system',
    level: 'danger',
    icon: 'RotateCcw',
    color: 'orange',
    defaultTitle: 'Restart Computer',
    defaultMessage: () => 'Restart your computer?',
    defaultImpact: 'All applications will close and your computer will restart in 10 seconds.',
    countdown: 3,
    checkboxes: [
      {
        id: 'saved-work',
        label: 'I have saved all my work',
        required: true,
      },
    ],
  },
  
  SLEEP: {
    category: 'system',
    level: 'info',
    icon: 'Moon',
    color: 'blue',
    defaultTitle: 'Sleep Computer',
    defaultMessage: () => 'Put your computer to sleep?',
    defaultImpact: 'Your computer will enter sleep mode. Wake it by pressing any key.',
  },
  
  LOCK: {
    category: 'system',
    level: 'info',
    icon: 'Lock',
    color: 'blue',
    defaultTitle: 'Lock Computer',
    defaultMessage: () => 'Lock your computer?',
    defaultImpact: 'Your screen will lock. You will need to sign in again.',
  },
  
  INSTALL_UPDATE: {
    category: 'system',
    level: 'warning',
    icon: 'Download',
    color: 'blue',
    defaultTitle: 'Install Update',
    defaultMessage: (version: string) => `Install Ultron v${version}?`,
    defaultImpact: 'The app will restart to apply the update. Save your work first.',
  },
  
  // ── Financial Actions ───────────────────────────────────────────────────────
  
  PURCHASE: {
    category: 'financial',
    level: 'critical',
    icon: 'CreditCard',
    color: 'green',
    defaultTitle: 'Confirm Purchase',
    defaultMessage: (item: string) => `Purchase ${item}?`,
    defaultImpact: 'Your payment method will be charged immediately.',
    requireTyping: true,
    checkboxes: [
      {
        id: 'reviewed-price',
        label: 'I have reviewed the price and payment details',
        required: true,
      },
      {
        id: 'agree-terms',
        label: 'I agree to the terms and conditions',
        required: true,
      },
    ],
  },
  
  SUBSCRIPTION: {
    category: 'financial',
    level: 'danger',
    icon: 'Calendar',
    color: 'green',
    defaultTitle: 'Subscribe',
    defaultMessage: (plan: string) => `Subscribe to ${plan}?`,
    defaultImpact: 'You will be charged monthly. Cancel anytime from settings.',
    checkboxes: [
      {
        id: 'understand-recurring',
        label: 'I understand this is a recurring monthly charge',
        required: true,
      },
    ],
  },
  
  // ── Privacy Actions ─────────────────────────────────────────────────────────
  
  SHARE_DATA: {
    category: 'privacy',
    level: 'warning',
    icon: 'Share2',
    color: 'purple',
    defaultTitle: 'Share Data',
    defaultMessage: (data: string) => `Share your ${data}?`,
    defaultImpact: 'This data will be sent to a third party. Review their privacy policy.',
  },
  
  MICROPHONE_ACCESS: {
    category: 'privacy',
    level: 'warning',
    icon: 'Mic',
    color: 'red',
    defaultTitle: 'Microphone Access',
    defaultMessage: (app: string) => `Allow ${app} to access your microphone?`,
    defaultImpact: 'This app will be able to record audio.',
  },
}

// ── Helper Functions ──────────────────────────────────────────────────────────

/**
 * Get template by key
 */
export function getTemplate(key: string): ConfirmationTemplate | undefined {
  return CONFIRMATION_TEMPLATES[key]
}

/**
 * Get all templates for a category
 */
export function getTemplatesByCategory(category: string): ConfirmationTemplate[] {
  return Object.values(CONFIRMATION_TEMPLATES).filter(t => t.category === category)
}

/**
 * Get color class for level
 */
export function getLevelColor(level: string): string {
  const colors = {
    info: 'blue',
    warning: 'yellow',
    danger: 'orange',
    critical: 'red',
  }
  return colors[level as keyof typeof colors] || 'blue'
}

/**
 * Get icon for category
 */
export function getCategoryIcon(category: string): string {
  const icons = {
    destructive: 'Trash2',
    sensitive: 'Shield',
    automation: 'Zap',
    system: 'Monitor',
    financial: 'DollarSign',
    privacy: 'Eye',
  }
  return icons[category as keyof typeof icons] || 'AlertTriangle'
}
