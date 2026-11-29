import { isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { onMounted, onUnmounted } from 'vue'

export function useShortcuts(handler: (event: KeyboardEvent) => void) {
  function onKeyDown(event: KeyboardEvent) {
    if (!event.defaultPrevented && !event.isComposing && event.keyCode !== 229) handler(event)
  }

  onMounted(() => window.addEventListener('keydown', onKeyDown))
  onUnmounted(() => window.removeEventListener('keydown', onKeyDown))
}

export function hasCommand(event: KeyboardEvent, key: string) {
  return (
    event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === key
  )
}

export function useNewSubscriptionShortcut(action: () => void) {
  if (!isTauri()) {
    useShortcuts((event) => {
      if (!hasCommand(event, 'n')) return
      event.preventDefault()
      action()
    })
    return
  }

  let unmounted = false
  let unlisten: (() => void) | undefined
  onMounted(async () => {
    try {
      const cleanup = await listen('menu:new-subscription', action)
      if (unmounted) cleanup()
      else unlisten = cleanup
    } catch (error) {
      console.error('Could not listen for the new subscription menu item', error)
    }
  })
  onUnmounted(() => {
    unmounted = true
    unlisten?.()
  })
}
