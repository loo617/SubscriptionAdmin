import { isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import {
  isPermissionGranted,
  requestPermission as tauriRequestPermission,
  sendNotification as tauriSendNotification,
} from '@tauri-apps/plugin-notification'

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported'

export interface NotificationPayload {
  title: string
  body: string
  subscriptionId?: string
}

export interface NotificationDriver {
  getPermission(): Promise<NotificationPermissionState>
  requestPermission(): Promise<NotificationPermissionState>
  send(payload: NotificationPayload): Promise<boolean>
  onOpenSubscription(handler: (subscriptionId: string) => void): () => void
}

function mapWebPermission(permission: NotificationPermission): NotificationPermissionState {
  if (permission === 'granted') return 'granted'
  if (permission === 'denied') return 'denied'
  return 'prompt'
}

export function createNotificationDriver(): NotificationDriver {
  if (isTauri()) {
    return {
      async getPermission() {
        try {
          return (await isPermissionGranted()) ? 'granted' : 'prompt'
        } catch {
          return 'unsupported'
        }
      },
      async requestPermission() {
        try {
          const result = await tauriRequestPermission()
          if (result === 'granted') return 'granted'
          if (result === 'denied') return 'denied'
          return 'prompt'
        } catch {
          return 'unsupported'
        }
      },
      async send(payload) {
        try {
          tauriSendNotification({
            title: payload.title,
            body: payload.body,
            ...(payload.subscriptionId
              ? { extra: { subscriptionId: payload.subscriptionId } }
              : {}),
          })
          return true
        } catch (error) {
          console.error('Failed to send Tauri notification', error)
          return false
        }
      },
      onOpenSubscription(handler) {
        let unmounted = false
        let unlisten: (() => void) | undefined
        void listen<string>('notification:open-subscription', ({ payload }) => {
          if (typeof payload === 'string' && payload) handler(payload)
        })
          .then((cleanup) => {
            if (unmounted) cleanup()
            else unlisten = cleanup
          })
          .catch((error) => {
            console.error('Could not listen for notification clicks', error)
          })
        return () => {
          unmounted = true
          unlisten?.()
        }
      },
    }
  }

  const listeners = new Set<(subscriptionId: string) => void>()

  return {
    async getPermission() {
      if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
        return 'unsupported'
      }
      return mapWebPermission(window.Notification.permission)
    },
    async requestPermission() {
      if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
        return 'unsupported'
      }
      try {
        const result = await window.Notification.requestPermission()
        return mapWebPermission(result)
      } catch {
        return 'unsupported'
      }
    },
    async send(payload) {
      if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
        return false
      }
      if (window.Notification.permission !== 'granted') return false
      try {
        const notification = new window.Notification(payload.title, { body: payload.body })
        if (payload.subscriptionId) {
          const subId = payload.subscriptionId
          notification.onclick = () => {
            window.focus?.()
            for (const handler of listeners) handler(subId)
          }
        }
        return true
      } catch (error) {
        console.error('Failed to send browser notification', error)
        return false
      }
    },
    onOpenSubscription(handler) {
      listeners.add(handler)
      return () => {
        listeners.delete(handler)
      }
    },
  }
}
