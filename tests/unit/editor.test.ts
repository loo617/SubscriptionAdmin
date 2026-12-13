import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSubscriptionStore } from '../../src/stores/subscriptions'
import EditorView from '../../src/views/EditorView.vue'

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
  it('keeps renewal fields enabled for Token Plan and switches default renew mode when untouched', async () => {
    const wrapper = await setup()
    try {
      expect(wrapper.find('#sb-form-token').exists()).toBe(false)
      const renewSelect = wrapper.get<HTMLSelectElement>('#sb-field-renew')
      expect(renewSelect.isVisible()).toBe(true)
      expect(renewSelect.element.value).toBe('manual')
      expect(wrapper.get('#sb-form-server + fieldset').attributes('disabled')).toBeUndefined()

      await wrapper.get('#sb-field-kind').setValue('token')
      await flushPromises()
      expect(renewSelect.isVisible()).toBe(true)
      expect(renewSelect.element.value).toBe('auto')
      expect(wrapper.get('#sb-form-server + fieldset').attributes('disabled')).toBeUndefined()

      await renewSelect.setValue('off')
      await wrapper.get('#sb-field-kind').setValue('server')
      await flushPromises()
      expect(renewSelect.element.value).toBe('off')

      expect(wrapper.find('#sb-field-charge').exists()).toBe(true)
      expect(wrapper.find('input[name="muteReminder"]').exists()).toBe(true)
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
