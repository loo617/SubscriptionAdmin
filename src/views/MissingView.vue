<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import { filterQuery } from '../router/navigation'
import { useSubscriptionStore } from '../stores/subscriptions'

const store = useSubscriptionStore()
</script>

<template>
  <section class="sb-panel sb-load-state">
    <h1 tabindex="-1">找不到这条订阅</h1>
    <p>请返回订阅总览查看本机记录。</p>
    <RouterLink class="sb-action" :to="{ name: 'home', query: filterQuery(store.filter) }" replace>
      <ArrowLeft aria-hidden="true" />订阅总览
    </RouterLink>
  </section>
</template>
