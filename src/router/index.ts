import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import DetailView from '../views/DetailView.vue'
import EditorView from '../views/EditorView.vue'
import MissingView from '../views/MissingView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/subscriptions/new', name: 'new', component: EditorView },
    { path: '/subscriptions/:id', name: 'detail', component: DetailView, props: true },
    { path: '/subscriptions/:id/edit', name: 'edit', component: EditorView, props: true },
    { path: '/:pathMatch(.*)*', name: 'missing', component: MissingView },
  ],
})
