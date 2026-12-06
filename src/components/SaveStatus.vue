<script setup lang="ts">
defineProps<{ message: string }>()
</script>

<template>
  <p class="sb-visually-hidden" role="status" aria-live="polite" aria-atomic="true">
    {{ message }}
  </p>
</template>
