<script setup lang="ts">
import { CalendarClock } from 'lucide-vue-next'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import SaveStatus from './components/SaveStatus.vue'
import { isDemo } from './data'
import { useNewSubscriptionShortcut } from './platform/shortcuts'
import { filterQuery, readFilter } from './router/navigation'
import { useSubscriptionStore } from './stores/subscriptions'

const route = useRoute()
const router = useRouter()
const store = useSubscriptionStore()
const main = ref<HTMLElement>()
const pageKey = computed(() => `${String(route.name)}:${String(route.params.id ?? '')}`)
let interval: number

watch(
  () => route.query.kind,
  (kind) => {
    store.filter = readFilter(kind)
  },
  { immediate: true },
)
watch(pageKey, () => {
  if (route.name !== 'detail' || route.params.id !== store.savedNotice?.id) store.savedNotice = null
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

onMounted(() => {
  void store.load()
  interval = window.setInterval(store.refreshDate, 30_000)
  window.addEventListener('focus', store.refreshDate)
})
onUnmounted(() => {
  window.clearInterval(interval)
  window.removeEventListener('focus', store.refreshDate)
})

useNewSubscriptionShortcut(() => {
  if (store.loaded && (route.name === 'home' || route.name === 'detail')) {
    void router.push({ name: 'new', query: filterQuery(store.filter) })
  }
})
</script>

<template>
  <div class="sb-app">
    <header class="sb-chrome">
      <RouterLink
        class="sb-brand"
        :to="{ name: 'home', query: filterQuery(store.filter) }"
        aria-label="续订簿，返回订阅首页"
        :aria-disabled="store.saving || undefined"
        @click="store.saving && $event.preventDefault()"
      >
        <span class="sb-brand-icon"><CalendarClock aria-hidden="true" /></span>
        续订簿
      </RouterLink>
      <span class="sb-demo">{{ isDemo ? '示例数据' : '数据仅保存在本机' }}</span>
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
