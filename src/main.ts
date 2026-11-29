import { createPinia } from 'pinia'
import { createApp } from 'vue'
import '@fontsource-variable/geist/wght.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'
import App from './App.vue'
import { router } from './router'

createApp(App).use(createPinia()).use(router).mount('#app')
