import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import EditorView from '../../src/views/EditorView.vue'
import { useSubscriptionStore } from '../../src/stores/subscriptions'

async function setup() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', name: 'new', component: EditorView }],
  })
  const pinia = createPinia()
  await router.push('/')
  await useSubscriptionStore(pinia).load()

  return mount(EditorView, { attachTo: document.body, global: { plugins: [pinia, router] } })
}

afterEach(() => {
  localStorage.clear()
})

describe('EditorView', () => {
  it('hides and disables server renewal fields when Token Plan is selected', async () => {
    const wrapper = await setup()
    try {
      expect(wrapper.find('#sb-form-token').exists()).toBe(false)
      expect(wrapper.get('#sb-field-renew').isVisible()).toBe(true)
      expect(wrapper.get('#sb-form-server + fieldset').attributes('disabled')).toBeUndefined()
      expect(wrapper.get('.sb-editor-grid').attributes('data-single')).toBeUndefined()
      await wrapper.get('#sb-field-kind').setValue('token')
      expect(wrapper.get('#sb-field-renew').isVisible()).toBe(false)
      expect(wrapper.get('#sb-form-server + fieldset').attributes('disabled')).toBeDefined()
      expect(wrapper.get('.sb-editor-grid').attributes('data-single')).toBe('true')
    } finally {
      wrapper.unmount()
    }
  })

  it('announces field errors and focuses the first invalid input', async () => {
    const wrapper = await setup()
    try {
      await wrapper.get('form').trigger('submit')
      await flushPromises()
      const name = wrapper.get<HTMLInputElement>('#sb-field-name')
      expect(document.activeElement).toBe(name.element)
      expect(name.attributes('aria-invalid')).toBe('true')
      expect(wrapper.get(`#${name.attributes('aria-describedby')}`).text()).toBe('请输入订阅名称。')
      await name.setValue('服务器')
      expect(name.attributes('aria-invalid')).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
  })
})
