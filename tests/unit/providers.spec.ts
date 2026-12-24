import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import {
  createMcUI,
  McAlert,
  McApp,
  McButton,
  McDefaultsProvider,
  McLocaleProvider,
  McThemeProvider,
  useMcLocale,
  useMcTheme,
} from '../../src'

describe('scoped providers', () => {
  it('applies nested defaults with explicit props taking priority and does not leak', () => {
    const wrapper = mount(
      defineComponent({
        components: { McApp, McButton, McDefaultsProvider },
        template: `<mc-app><mc-button id="outside">Outside</mc-button><mc-defaults-provider :defaults="{ components: { McButton: { variant: 'error', size: 'large' } } }"><mc-button id="local">Local</mc-button><mc-button id="explicit" variant="primary">Explicit</mc-button></mc-defaults-provider></mc-app>`,
      }),
      {
        global: {
          plugins: [createMcUI({ defaults: { components: { McButton: { variant: 'plain', size: 'small' } } } })],
        },
      },
    )
    expect(wrapper.get('#outside').classes()).toContain('mc-button--plain')
    expect(wrapper.get('#local').classes()).toContain('mc-button--error')
    expect(wrapper.get('#local').classes()).toContain('mc-button--large')
    expect(wrapper.get('#explicit').classes()).toContain('mc-button--primary')
    expect(wrapper.get('#outside').classes()).not.toContain('mc-button--error')
  })

  it('applies nested McUI defaults through a third-party host without cloning that host', () => {
    const Foreign = defineComponent({
      setup(_, { slots }) {
        return () => h('div', { id: 'foreign' }, slots.default?.())
      },
    })
    const wrapper = mount(
      defineComponent({
        components: { McApp, McAlert, Foreign },
        template: `<mc-app><foreign><mc-alert id="nested">Hi</mc-alert></foreign></mc-app>`,
      }),
      {
        global: {
          plugins: [createMcUI({ defaults: { components: { McAlert: { variant: 'error' } } } })],
        },
      },
    )
    expect(wrapper.get('#foreign').exists()).toBe(true)
    expect(wrapper.get('#nested').classes()).toContain('mc-alert--error')
  })

  it('scopes theme and locale including English missing-key fallback', () => {
    const Probe = defineComponent({
      setup() {
        const locale = useMcLocale()
        return () => h('span', { id: 'message' }, `${locale.t('hello')} / ${locale.t('next')}`)
      },
    })
    const wrapper = mount(
      defineComponent({
        components: { McApp, McThemeProvider, McLocaleProvider, Probe },
        template: `<mc-app><div id="outside"/><mc-theme-provider :theme="{ colors: { primary: '#123456' } }"><mc-locale-provider locale="ar" :messages="{ ar: { hello: 'مرحبا' } }" :rtl="['ar']"><probe /></mc-locale-provider></mc-theme-provider></mc-app>`,
      }),
    )
    expect(wrapper.get('.mc-theme-provider').attributes('style')).toContain('--mc-primary: #123456')
    expect(wrapper.get('.mc-locale-provider').attributes('dir')).toBe('rtl')
    expect(wrapper.get('#message').text()).toBe('مرحبا / Next page')
    expect(wrapper.get('.mc-app').attributes('style')).not.toContain('#123456')
  })

  it('updates McThemeProvider name after mount', async () => {
    const wrapper = mount(McThemeProvider, {
      props: { name: 'purple', theme: { colors: { primary: '#7b4ab5' } } },
      slots: { default: 'Local' },
      global: { plugins: [createMcUI()] },
    })
    expect(wrapper.classes()).toContain('mc-theme--purple')
    await wrapper.setProps({ name: 'copper', theme: { colors: { primary: '#b36a3c' } } })
    expect(wrapper.classes()).toContain('mc-theme--copper')
    expect(wrapper.classes()).not.toContain('mc-theme--purple')
    expect(wrapper.attributes('style')).toContain('#b36a3c')
  })
})

describe('defaults resolution', () => {
  it('reaches McUI components rendered inside user page components', () => {
    const Page = defineComponent({
      components: { McAlert },
      template: `<section><mc-alert class="page-alert">Saved</mc-alert></section>`,
    })
    const wrapper = mount(
      defineComponent({
        components: { McApp, McDefaultsProvider, Page },
        template: `<mc-app><page /><mc-defaults-provider :defaults="{ components: { McAlert: { variant: 'warning' } } }"><page /></mc-defaults-provider></mc-app>`,
      }),
      { global: { plugins: [createMcUI({ defaults: { components: { McAlert: { variant: 'error' } } } })] } },
    )
    const alerts = wrapper.findAll('.page-alert')
    expect(alerts[0].classes()).toContain('mc-alert--error')
    expect(alerts[1].classes()).toContain('mc-alert--warning')
  })

  it('applies Boolean defaults only when the prop is omitted, so explicit false wins', () => {
    const Page = defineComponent({
      components: { McButton },
      template: `<div><mc-button id="omitted">A</mc-button><mc-button id="explicit" :disabled="false">B</mc-button></div>`,
    })
    const wrapper = mount(defineComponent({ components: { McApp, Page }, template: `<mc-app><page /></mc-app>` }), {
      global: { plugins: [createMcUI({ defaults: { global: { disabled: true } } })] },
    })
    expect(wrapper.get('#omitted').attributes('disabled')).toBeDefined()
    expect(wrapper.get('#explicit').attributes('disabled')).toBeUndefined()
  })

  it('injects defaults without rewriting slot VNodes and follows Provider updates', async () => {
    const wrapper = mount(McDefaultsProvider, {
      props: { defaults: { components: { McButton: { size: 'large' } } } },
      slots: { default: () => h(McButton, { id: 'slotted' }, () => 'Go') },
      global: { plugins: [createMcUI()] },
    })
    const button = wrapper.getComponent(McButton)
    expect(button.vm.$.vnode.props).not.toHaveProperty('size')
    expect(wrapper.get('#slotted').classes()).toContain('mc-button--large')
    await wrapper.setProps({ defaults: { components: { McButton: { size: 'small' } } } })
    expect(wrapper.get('#slotted').classes()).toContain('mc-button--small')
    await wrapper.setProps({ defaults: {} })
    expect(wrapper.get('#slotted').classes()).toContain('mc-button--middle')
  })
})

describe('locale and theme inheritance', () => {
  it('deep-merges a single message override instead of replacing the language pack', () => {
    const mcui = createMcUI({ locale: { messages: { 'zh-CN': { close: '关掉' } } } })
    const Probe = defineComponent({
      setup() {
        const locale = useMcLocale()
        return () => h('span', { id: 'message' }, `${locale.t('close')} / ${locale.t('next')}`)
      },
    })
    const wrapper = mount(Probe, { global: { plugins: [mcui] } })
    expect(wrapper.get('#message').text()).toBe('关掉 / 下一页')
  })

  it('updates messages reactively and keeps child scopes following later parent locale switches', async () => {
    const mcui = createMcUI()
    const Probe = defineComponent({
      setup() {
        const locale = useMcLocale()
        return () => h('span', { class: 'probe' }, `${locale.t('close')} / ${locale.t('next')}`)
      },
    })
    const wrapper = mount(
      defineComponent({
        components: { McLocaleProvider, Probe },
        setup: () => ({ messages: ref({ 'zh-CN': { close: '关掉' } }) }),
        template: `<mc-locale-provider :messages="messages"><probe /></mc-locale-provider>`,
      }),
      { global: { plugins: [mcui] } },
    )
    expect(wrapper.get('.probe').text()).toBe('关掉 / 下一页')
    ;(wrapper.vm as unknown as { messages: Record<string, Record<string, string>> }).messages = {
      'zh-CN': { close: '收起' },
    }
    await nextTick()
    expect(wrapper.get('.probe').text()).toBe('收起 / 下一页')
    mcui.services.locale.setLocale('en')
    await nextTick()
    expect(wrapper.get('.probe').text()).toBe('Close / Next page')
    expect(wrapper.get('.mc-locale-provider').attributes('lang')).toBe('en')
  })

  it('keeps a nested theme provider following later parent theme changes', async () => {
    const Probe = defineComponent({
      setup() {
        const theme = useMcTheme()
        return () => h('span', { class: 'probe' }, theme.current.value.colors?.error)
      },
    })
    const wrapper = mount(
      defineComponent({
        components: { McThemeProvider, Probe },
        setup: () => ({ outer: ref({ colors: { error: '#111111' } }), inner: { colors: { primary: '#222222' } } }),
        template: `<mc-theme-provider :theme="outer"><mc-theme-provider :theme="inner"><probe /></mc-theme-provider></mc-theme-provider>`,
      }),
      { global: { plugins: [createMcUI()] } },
    )
    expect(wrapper.get('.probe').text()).toBe('#111111')
    ;(wrapper.vm as unknown as { outer: { colors: Record<string, string> } }).outer = { colors: { error: '#333333' } }
    await nextTick()
    await nextTick()
    expect(wrapper.get('.probe').text()).toBe('#333333')
    expect(wrapper.findAll('.mc-theme-provider')[1].attributes('style')).toContain('#222222')
  })
})
