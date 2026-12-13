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

function useMenuOrCommandShortcut(key: string, menuEvent: string, action: () => void) {
  if (!isTauri()) {
    useShortcuts((event) => {
      if (!hasCommand(event, key)) return
      event.preventDefault()
      action()
    })
    return
  }

  let unmounted = false
  let unlisten: (() => void) | undefined
  onMounted(async () => {
    try {
      const cleanup = await listen(menuEvent, action)
      if (unmounted) cleanup()
      else unlisten = cleanup
    } catch (error) {
      console.error(`Could not listen for ${menuEvent}`, error)
    }
  })
  onUnmounted(() => {
    unmounted = true
    unlisten?.()
  })
}

export function useNewSubscriptionShortcut(action: () => void) {
  useMenuOrCommandShortcut('n', 'menu:new-subscription', action)
}

export function useSettingsShortcut(action: () => void) {
  useMenuOrCommandShortcut(',', 'menu:open-settings', action)
}
