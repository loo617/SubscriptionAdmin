<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useShortcuts } from '../platform/shortcuts'

const props = defineProps<{
  open: boolean
  name: string
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ close: []; confirm: [] }>()
const cancelButton = ref<HTMLButtonElement>()

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return
    await nextTick()
    cancelButton.value?.focus()
  },
)

useShortcuts((event) => {
  if (!props.open || props.saving) return
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  }
})
</script>

<template>
  <div v-if="open" class="sb-modal-backdrop" @click.self="!saving && emit('close')">
    <section
      class="sb-modal"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sb-delete-title"
      aria-describedby="sb-delete-desc"
    >
      <div class="sb-modal-header">
        <h2 id="sb-delete-title">永久删除订阅</h2>
      </div>
      <p id="sb-delete-desc" class="sb-modal-summary">
        确定要永久删除「<strong>{{ name }}</strong
        >」吗？删除后将同步清除其所有续费记录和提醒日志，且无法恢复。如果只是退订停用，建议改为「归档（已退订）」以保留历史记录。
      </p>
      <p v-if="error" class="sb-field-error" role="alert">{{ error }}</p>
      <div class="sb-modal-actions">
        <button
          ref="cancelButton"
          class="sb-action"
          type="button"
          :disabled="saving"
          @click="emit('close')"
        >
          取消
        </button>
        <button
          class="sb-action sb-action-danger"
          type="button"
          :disabled="saving"
          @click="emit('confirm')"
        >
          {{ saving ? '正在删除…' : '确认永久删除' }}
        </button>
      </div>
    </section>
  </div>
</template>
