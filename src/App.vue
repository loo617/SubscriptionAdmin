<script setup lang="ts">
import { Bell, CalendarClock } from 'lucide-vue-next'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import SaveStatus from './components/SaveStatus.vue'
import { isDemo } from './data'
import { useNewSubscriptionShortcut, useSettingsShortcut } from './platform/shortcuts'
import { overviewQuery, readFilter, readStatusView } from './router/navigation'
import { useSubscriptionStore } from './stores/subscriptions'

const route = useRoute()
const router = useRouter()
const store = useSubscriptionStore()
const main = ref<HTMLElement>()
const pageKey = computed(() => `${String(route.name)}:${String(route.params.id ?? '')}`)
let interval: number
let unlistenNotification: (() => void) | undefined

watch(
  () => [route.query.kind, route.query.status] as const,
  ([kind, status]) => {
    store.filter = readFilter(kind)
    store.statusView = readStatusView(status)
  },
  { immediate: true },
)
watch(pageKey, () => {
  const notice = store.savedNotice
  if (!notice) return
  if (notice.target === 'detail' && route.name === 'detail' && route.params.id === notice.id) return
  if (notice.target === 'home' && route.name === 'home') return
  if (notice.target === 'settings' && route.name === 'settings') return
  store.savedNotice = null
})
watch(
  [pageKey, () => store.loaded, () => Boolean(store.loadError)],
  async () => {
    await nextTick()
    window.scrollTo(0, 0)
    main.value?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  },
  { flush: 'post' },
)

function onFocusOrTick() {
  store.refreshDate()
  void store.checkReminders()
}

onMounted(() => {
  void store.load()
  unlistenNotification = store.onOpenSubscription((id) => {
    void router.push({ name: 'detail', params: { id } })
  })
  interval = window.setInterval(onFocusOrTick, 30_000)
  window.addEventListener('focus', onFocusOrTick)
})
onUnmounted(() => {
  window.clearInterval(interval)
  window.removeEventListener('focus', onFocusOrTick)
  unlistenNotification?.()
})

useNewSubscriptionShortcut(() => {
  if (store.loaded && (route.name === 'home' || route.name === 'detail')) {
    void router.push({ name: 'new', query: overviewQuery(store.filter) })
  }
})

useSettingsShortcut(() => {
  if (store.loaded && route.name !== 'settings') {
    void router.push({ name: 'settings' })
  }
})
</script>

<template>
  <div class="sb-app">
    <header class="sb-chrome">
      <RouterLink
        class="sb-brand"
        :to="{ name: 'home', query: overviewQuery(store.filter, store.statusView) }"
        aria-label="续订簿，返回订阅首页"
        :aria-disabled="store.saving || undefined"
        @click="store.saving && $event.preventDefault()"
      >
        <span class="sb-brand-icon"><CalendarClock aria-hidden="true" /></span>
        续订簿
      </RouterLink>
      <div class="sb-chrome-actions">
        <RouterLink
          class="sb-nav-link"
          :to="{ name: 'settings' }"
          :aria-disabled="store.saving || undefined"
          @click="store.saving && $event.preventDefault()"
        >
          <Bell aria-hidden="true" />
          提醒设置
          <span v-if="store.reminderSettings.enabled" class="sb-nav-dot" aria-label="提醒已开启" />
        </RouterLink>
        <span class="sb-demo">{{ isDemo ? '示例数据' : '数据仅保存在本机' }}</span>
      </div>
    </header>
    <SaveStatus :message="store.savedNotice?.message ?? ''" />
    <main ref="main" class="sb-content">
      <div v-if="store.loadError" class="sb-panel sb-load-state">
        <h1 tabindex="-1">无法加载订阅</h1>
        <p role="alert">{{ store.loadError }}</p>
        <button class="sb-action" type="button" :disabled="store.loading" @click="store.load">
          重试
        </button>
      </div>
      <p v-else-if="!store.loaded" role="status">正在加载订阅…</p>
      <RouterView v-else :key="pageKey" />
    </main>
  </div>
</template>
