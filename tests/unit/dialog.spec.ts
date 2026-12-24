import { defineComponent, nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { McConfirm, McDialog, McDrawer } from '../../src'

describe('Dialog component family', () => {
  it('uses the Dialog body and actions sections for Confirm', () => {
    const wrapper = mount(McConfirm, {
      props: { modelValue: true, teleport: false, title: 'Delete world?', danger: true },
      slots: { default: 'This action cannot be undone.' },
    })
    const dialog = wrapper.get('.mc-confirm.mc-dialog')

    expect(Array.from(dialog.element.children).map((child) => child.className)).toEqual([
      'mc-dialog__header',
      'mc-dialog__body',
      'mc-dialog__actions',
    ])
    expect(dialog.get('.mc-dialog__body').text()).toBe('This action cannot be undone.')
    expect(dialog.find('.mc-confirm__content').exists()).toBe(false)
    expect(dialog.find('.mc-confirm__actions').exists()).toBe(true)
    expect(dialog.findAll('.mc-confirm__action')).toHaveLength(2)
  })

  it('defaults Confirm to the Dialog teleport target and preserves action events', async () => {
    const defaults = mount(McConfirm)
    expect(defaults.findComponent(McDialog).props('teleport')).toBe('body')

    const wrapper = mount(McConfirm, {
      props: { modelValue: true, teleport: false, stackActions: true },
      slots: { default: 'Confirm action' },
    })
    expect(wrapper.get('.mc-confirm').classes()).toContain('mc-confirm--stack-actions')

    const actions = wrapper.findAll('.mc-confirm__action button')
    await actions[0].trigger('click')
    await actions[1].trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')).toEqual([[false], [false]])
  })

  it('emits cancel when Dialog closes without confirming', async () => {
    const wrapper = mount(McConfirm, {
      props: { modelValue: true, teleport: false, showClose: true, title: 'Delete?' },
    })
    await wrapper.get('.mc-dialog__close').trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })

  it.each([
    ['McDialog', McDialog],
    ['McDrawer', McDrawer],
  ])('returns focus to the previously focused element when %s closes via v-model', async (_, Overlay) => {
    const Host = defineComponent({
      components: { Overlay },
      setup: () => ({ open: ref(false) }),
      template: `<div><button id="opener" type="button" @click="open = true">Open</button><overlay v-model="open" :teleport="false" title="Panel"><button id="inside" type="button">Inside</button></overlay></div>`,
    })
    const wrapper = mount(Host, { attachTo: document.body })
    const opener = wrapper.get('#opener').element as HTMLButtonElement
    opener.focus()
    await wrapper.get('#opener').trigger('click')
    await flushPromises()
    await nextTick()
    expect(document.activeElement).not.toBe(opener)
    expect(wrapper.get('.mc-overlay__content').element.contains(document.activeElement)).toBe(true)
    ;(wrapper.vm as unknown as { open: boolean }).open = false
    await flushPromises()
    expect(document.activeElement).toBe(opener)
    wrapper.unmount()
  })
})
