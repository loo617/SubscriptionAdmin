import { createRouter, createWebHashHistory } from 'vue-router'
import DetailView from '../views/DetailView.vue'
import EditorView from '../views/EditorView.vue'
import HomeView from '../views/HomeView.vue'
import MissingView from '../views/MissingView.vue'
import SettingsView from '../views/SettingsView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/subscriptions/new', name: 'new', component: EditorView },
    { path: '/subscriptions/:id', name: 'detail', component: DetailView, props: true },
    { path: '/subscriptions/:id/edit', name: 'edit', component: EditorView, props: true },
    { path: '/settings', name: 'settings', component: SettingsView },
    { path: '/:pathMatch(.*)*', name: 'missing', component: MissingView },
  ],
})
