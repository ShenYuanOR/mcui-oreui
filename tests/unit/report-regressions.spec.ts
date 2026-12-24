import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createMcUI,
  McAutocomplete,
  McButton,
  McCheckbox,
  McChip,
  McDataTable,
  McDialog,
  McFormField,
  McList,
  McListItem,
  McNumberInput,
  McOverlay,
  McRadioGroup,
  McSelect,
  McSkinViewer,
  McSlider,
  McSnackbar,
  McTooltip,
} from '../../src'
import { createMcOverlay } from '../../src/framework/overlay'
import { createMcSounds, mcSoundsKey } from '../../src/framework/sounds'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function soundSpy() {
  const sounds = createMcSounds()
  const play = vi.spyOn(sounds, 'play')
  return { provide: { [mcSoundsKey as symbol]: sounds }, play }
}

describe('McButton without a tip', () => {
  it('renders the bare button with class and style on it', () => {
    const wrapper = mount(McButton, { attrs: { class: 'wide', style: 'margin-top: 4px' }, slots: { default: 'Go' } })
    expect(wrapper.find('.mc-tooltip').exists()).toBe(false)
    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.classes()).toContain('wide')
    expect((wrapper.element as HTMLElement).style.marginTop).toBe('4px')
  })

  it('wraps in a tooltip only when a tip is set, still styling the button', () => {
    const wrapper = mount(McButton, { props: { tip: 'Hint' }, attrs: { class: 'wide' }, slots: { default: 'Go' } })
    expect(wrapper.find('.mc-tooltip').exists()).toBe(true)
    expect(wrapper.find('.mc-tooltip').classes()).not.toContain('wide')
    expect(wrapper.get('button').classes()).toContain('wide')
  })
})

describe('McAutocomplete clearing', () => {
  const options = [
    { title: 'Steve', value: 'steve' },
    { title: 'Alex', value: 'alex' },
  ]

  it('clears the selected value when the input is emptied and blurred', async () => {
    const wrapper = mount(McAutocomplete, { props: { modelValue: 'steve', options, label: 'Skin' } })
    const input = wrapper.get('input')
    expect((input.element as HTMLInputElement).value).toBe('Steve')
    await input.setValue('')
    await input.trigger('blur')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([null])
    expect(wrapper.emitted('change')?.at(-1)).toEqual([null])
    await wrapper.setProps({ modelValue: null })
    expect((input.element as HTMLInputElement).value).toBe('')
  })

  it('does not wipe a value the user never edited', async () => {
    const wrapper = mount(McAutocomplete, { props: { modelValue: 'missing', options, label: 'Skin' } })
    const input = wrapper.get('input')
    await input.trigger('focus')
    await input.trigger('blur')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })
})

describe('McList modes', () => {
  it('has no roving tabindex, v-model emit or sound without mode', async () => {
    const { provide, play } = soundSpy()
    const wrapper = mount(McList, {
      global: { provide },
      slots: {
        default: () => [
          h(McListItem, { label: 'One', value: 'one' }),
          h(McListItem, { label: 'Two', value: 'two' }),
          h(McListItem, { label: 'Quiet', value: 'quiet', interactive: false }),
        ],
      },
    })
    expect(wrapper.classes()).not.toContain('pa-1')
    const items = wrapper.findAll('.mc-list__item')
    expect(items.map((item) => item.attributes('tabindex'))).toEqual(['0', '0', undefined])
    await items[1].trigger('click')
    await items[1].trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.emitted('change')).toEqual([['two']])
    expect(play).not.toHaveBeenCalled()
    await items[2].trigger('click')
    expect(wrapper.emitted('change')).toHaveLength(1)
  })

  it('keeps roving tabindex in selection mode and skips interactive:false rows', async () => {
    const { provide, play } = soundSpy()
    const wrapper = mount(McList, {
      global: { provide },
      props: { mode: 'single', modelValue: '' },
      slots: {
        default: () => [
          h(McListItem, { label: 'Quiet', value: 'quiet', interactive: false }),
          h(McListItem, { label: 'One', value: 'one' }),
          h(McListItem, { label: 'Two', value: 'two' }),
        ],
      },
    })
    const items = wrapper.findAll('.mc-list__item')
    expect(items.map((item) => item.attributes('tabindex'))).toEqual([undefined, '0', '-1'])
    await items[0].trigger('click')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await items[2].trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([['two']])
    expect(play).toHaveBeenCalledTimes(1)
  })
})

describe('McNumberInput', () => {
  it('keeps invalid text and reports it instead of emitting null', async () => {
    const wrapper = mount(McNumberInput, { props: { modelValue: 4, label: 'Players' } })
    const input = wrapper.get('input')
    await input.trigger('focus')
    await input.setValue('abc')
    await input.trigger('blur')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect((input.element as HTMLInputElement).value).toBe('abc')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('[role="alert"]').text()).not.toBe('')
    await input.trigger('focus')
    await input.setValue('7')
    await input.trigger('blur')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([7])
    expect(input.attributes('aria-invalid')).toBe('false')
  })

  it('aligns PageUp/PageDown and arrows to the step grid', async () => {
    const wrapper = mount(McNumberInput, { props: { modelValue: 3, step: 5 } })
    const input = wrapper.get('input')
    await input.trigger('keydown', { key: 'PageUp' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([50])
    await input.trigger('keydown', { key: 'PageDown' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([-45])
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([5])
    await wrapper.setProps({ modelValue: 50, max: 60 })
    await input.trigger('keydown', { key: 'PageUp' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([60])
  })
})

describe('McSlider readonly and McSelect Tab', () => {
  it('does not let a readonly native range move', async () => {
    const wrapper = mount(McSlider, { props: { modelValue: 20, readonly: true, label: 'Volume' } })
    const range = wrapper.get<HTMLInputElement>('input[type="range"]')
    range.element.value = '80'
    await range.trigger('input')
    expect(range.element.value).toBe('20')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    const key = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
    range.element.dispatchEvent(key)
    expect(key.defaultPrevented).toBe(true)
    const press = new MouseEvent('mousedown', { cancelable: true })
    range.element.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
  })

  it('closes the select list when Tab leaves the trigger', async () => {
    const wrapper = mount(McSelect, {
      props: { options: ['Survival', 'Creative'], label: 'Mode' },
      global: { stubs: { teleport: true } },
    })
    const trigger = wrapper.get('[role="combobox"]')
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    expect(trigger.attributes('aria-expanded')).toBe('true')
    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    trigger.element.dispatchEvent(tab)
    await nextTick()
    expect(tab.defaultPrevented).toBe(false)
    expect(trigger.attributes('aria-expanded')).toBe('false')

    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('blur')
    expect(trigger.attributes('aria-expanded')).toBe('false')
  })
})

describe('McSnackbar timers and live region', () => {
  it('pauses the countdown on hover and focus', async () => {
    vi.useFakeTimers()
    const wrapper = mount(McSnackbar, {
      props: { modelValue: true, timeout: 1000, teleport: false },
      slots: { default: 'Saved', action: 'Undo' },
    })
    const bar = wrapper.get('.mc-snackbar')
    vi.advanceTimersByTime(400)
    await bar.trigger('mouseenter')
    vi.advanceTimersByTime(5000)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await bar.trigger('focusin')
    await bar.trigger('mouseleave')
    vi.advanceTimersByTime(5000)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await bar.trigger('focusout')
    vi.advanceTimersByTime(599)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    vi.advanceTimersByTime(2)
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('keeps the live region mounted while closed', async () => {
    const wrapper = mount(McSnackbar, { props: { modelValue: false, teleport: false }, slots: { default: 'Saved' } })
    const region = wrapper.get('[role="status"]')
    expect(region.attributes('aria-live')).toBe('polite')
    expect(region.text()).toBe('')
    await wrapper.setProps({ modelValue: true })
    expect(wrapper.get('[role="status"]').element).toBe(region.element)
    expect(region.text()).toContain('Saved')
  })
})

describe('McSkinViewer', () => {
  it('escapes the skin URL before putting it into a style', async () => {
    // jsdom drops escaped url() values from CSSOM, so check the serialized style the server would send.
    const html = await renderToString(
      createSSRApp({ render: () => h(McSkinViewer, { skin: 'a"),url(evil.png\\', autoRotate: false }) }),
    )
    expect(html).toContain('url(&quot;a\\22 ),url(evil.png\\5c &quot;)')
    expect(html).not.toContain('a&quot;),url(')
  })

  it('respects prefers-reduced-motion', () => {
    const request = vi.fn(() => 1)
    vi.stubGlobal('requestAnimationFrame', request)
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    )
    const wrapper = mount(McSkinViewer, { props: { skin: '/skin.png', autoRotate: true } })
    expect(request).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('rotates without re-rendering the component every frame', async () => {
    let callback: FrameRequestCallback | undefined
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((next: FrameRequestCallback) => {
        callback = next
        return 7
      }),
    )
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const wrapper = mount(McSkinViewer, { props: { skin: '/skin.png', autoRotate: true, yaw: 0 } })
    const render = vi.spyOn(wrapper.vm.$, 'render')
    const character = wrapper.get<HTMLElement>('.mc-skin-character').element
    callback?.(16)
    callback?.(516)
    callback?.(1016)
    await nextTick()
    expect(character.style.transform).toContain('rotateY(40deg)')
    expect(render).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('overlay stack hygiene', () => {
  it('reuses z-indices after overlays close', () => {
    const overlay = createMcOverlay()
    overlay.mount()
    const first = overlay.register(() => {})
    const second = overlay.register(() => {})
    expect(second.zIndex).toBeGreaterThan(first.zIndex)
    overlay.unregister(second.id)
    overlay.unregister(first.id)
    const reopened = overlay.register(() => {})
    expect(reopened.zIndex).toBe(first.zIndex)
    overlay.dispose()
  })

  it('does not trap focus on hidden elements', async () => {
    const wrapper = mount(McOverlay, {
      props: { modelValue: true, teleport: false },
      slots: {
        default: () => [
          h('button', { id: 'hidden-attr', hidden: true }, 'Hidden'),
          h('button', { id: 'display-none', style: 'display: none' }, 'None'),
          h('div', { style: 'visibility: hidden' }, [h('button', { id: 'invisible' }, 'Invisible')]),
          h('button', { id: 'first' }, 'First'),
          h('button', { id: 'last' }, 'Last'),
          h('div', { style: 'display: none' }, [h('button', { id: 'nested-none' }, 'Nested')]),
        ],
      },
      attachTo: document.body,
    })
    await nextTick()
    await nextTick()
    await nextTick()
    expect(document.activeElement?.id).toBe('first')
    ;(document.getElementById('last') as HTMLElement).focus()
    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    document.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(document.activeElement?.id).toBe('first')
    const back = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true })
    document.dispatchEvent(back)
    expect(document.activeElement?.id).toBe('last')
    wrapper.unmount()
  })
})

describe('accessibility wiring', () => {
  it('binds the native indeterminate state on McCheckbox', async () => {
    const wrapper = mount(McCheckbox, { props: { indeterminate: true, label: 'All' } })
    const input = wrapper.get<HTMLInputElement>('input')
    expect(input.element.indeterminate).toBe(true)
    expect(input.attributes('aria-checked')).toBeUndefined()
    await wrapper.setProps({ indeterminate: false })
    expect(input.element.indeterminate).toBe(false)
  })

  it('describes the focused control and stays open while hovering the tooltip', async () => {
    vi.useFakeTimers()
    const wrapper = mount(McTooltip, {
      props: { content: 'Saves the world', teleport: false },
      slots: { default: () => h('button', { id: 'save', 'aria-describedby': 'existing' }, 'Save') },
      attachTo: document.body,
    })
    const trigger = wrapper.get('.mc-tooltip__trigger')
    const button = wrapper.get('#save')
    await button.trigger('focusin')
    vi.runAllTimers()
    await nextTick()
    const tooltip = wrapper.get('[role="tooltip"]')
    expect(trigger.attributes('aria-describedby')).toBeUndefined()
    expect(button.attributes('aria-describedby')).toBe(`existing ${tooltip.attributes('id')}`)
    await button.trigger('focusout')
    await nextTick()
    expect(button.attributes('aria-describedby')).toBe('existing')

    await trigger.trigger('mouseenter')
    vi.runAllTimers()
    await nextTick()
    expect(button.attributes('aria-describedby')).toContain(wrapper.get('[role="tooltip"]').attributes('id'))
    await trigger.trigger('mouseleave')
    await wrapper.get('[role="tooltip"]').trigger('mouseenter')
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(true)
    await wrapper.get('[role="tooltip"]').trigger('mouseleave')
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    expect(button.attributes('aria-describedby')).toBe('existing')
    wrapper.unmount()
  })

  it('labels a dialog from its title slot', async () => {
    const wrapper = mount(McDialog, {
      props: { modelValue: true, teleport: false },
      slots: { title: 'Custom title', default: 'Body' },
      attachTo: document.body,
    })
    await nextTick()
    const dialog = wrapper.get('[role="dialog"]')
    const heading = wrapper.get('.mc-dialog__title')
    expect(dialog.attributes('aria-labelledby')).toBe(heading.attributes('id'))
    wrapper.unmount()
  })

  it('never combines role=alert with aria-live=polite on field messages', async () => {
    const field = mount(McFormField, { props: { label: 'Name', hint: 'Your name' } })
    expect(field.get('.mc-form-field__message').attributes('role')).toBe('status')
    await field.setProps({ error: 'Required' })
    const message = field.get('.mc-form-field__message')
    expect(message.attributes('role')).toBe('alert')
    expect(message.attributes('aria-live')).toBeUndefined()

    const group = mount(McRadioGroup, {
      props: { options: ['a', 'b'], label: 'Pick', errorMessages: 'Pick one' },
    })
    const groupMessage = group.get('.mc-form-field__message')
    expect(groupMessage.attributes('role')).toBe('alert')
    expect(groupMessage.attributes('aria-live')).toBeUndefined()
  })

  it('names row checkboxes from row content and localizes the chip remove label', () => {
    const table = mount(McDataTable, {
      props: {
        headers: [{ title: 'Name', key: 'name' }],
        items: [{ id: 'u-1', name: 'Alex' }, { id: 'u-2' }],
        showSelect: true,
      },
      global: { plugins: [createMcUI({ locale: { locale: 'en' } })] },
    })
    const labels = table.findAll('tbody input[type="checkbox"]').map((input) => input.attributes('aria-label'))
    expect(labels).toEqual(['Select row: Alex', 'Select row: u-2'])

    const chipZh = mount(McChip, { props: { closable: true }, slots: { default: 'Tag' } })
    expect(chipZh.get('.mc-chip__close').attributes('aria-label')).toBe('移除')
    const Host = defineComponent({
      setup: () => () => h(McChip, { closable: true }, () => 'Tag'),
    })
    const chipEn = mount(Host, { global: { plugins: [createMcUI({ locale: { locale: 'en' } })] } })
    expect(chipEn.get('.mc-chip__close').attributes('aria-label')).toBe('Remove')
  })
})
