import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createApp, defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { createMcUI, getMcIcon, hasMcIcon, McApp, McButton, McThemeProvider, registerMcIcons } from '../../src'
import { createMcUI as createMcUICore } from '../../src/core'
import { createMcIcons } from '../../src/framework/icons'
import { defaultMcTheme } from '../../src/framework/theme'
import type { McIconDefinition } from '../../src/framework/types'
import mcComponents from '../../src/generated/component-registry'

const rootDir = resolve(__dirname, '../..')
const icon = (d: string): McIconDefinition => ({
  node: { name: 'svg', attrs: { viewBox: '0 0 1 1' }, children: [{ name: 'path', attrs: { d } }] },
})

function cssTokens(): Record<string, string> {
  const css = readFileSync(resolve(rootDir, 'src/styles/tokens.css'), 'utf8')
  return Object.fromEntries([...css.matchAll(/--mc-([\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]))
}

afterEach(() => {
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('style')
})

describe('theme tokens have one source of truth', () => {
  it('derives the JS theme and tokens.css from scripts/theme-tokens.json', () => {
    const source = JSON.parse(readFileSync(resolve(rootDir, 'scripts/theme-tokens.json'), 'utf8'))
    const tokens = cssTokens()
    expect(defaultMcTheme.colors).toEqual(source.colors)
    expect(defaultMcTheme.fonts).toEqual(source.fonts)
    for (const [name, value] of Object.entries(source.colors as Record<string, string>)) {
      expect(tokens[name], name).toBe(value)
    }
    for (const name of ['title', 'ui', 'body']) expect(tokens[`font-${name}`]).toBe(source.fonts[name])
    // The values McApp actually rendered before unification win over the stale tokens.css copies.
    expect(source.colors['text-inverse']).toBe('#3c3c3c')
    expect(source.colors.scrim).toBe('rgba(0, 0, 0, 0.62)')
  })

  it('keeps the documented token defaults in sync with tokens.css', () => {
    const tokens = cssTokens()
    const docs = readFileSync(resolve(rootDir, 'docs/guide/design-tokens.md'), 'utf8')
    const rows = [...docs.matchAll(/^\| `--mc-([\w-]+)`\s*\| `([^`]+)`/gm)]
    expect(rows.length).toBeGreaterThan(10)
    for (const [, name, value] of rows) expect(value, name).toBe(tokens[name])
  })

  it('keeps the light color-scheme default but lets themes configure it', () => {
    const wrapper = mount(
      defineComponent({
        render: () =>
          h(McApp, null, () => [
            h(McThemeProvider, { name: 'night', theme: { colorScheme: 'dark' } }, () => h('span', 'night')),
            h(McThemeProvider, { name: 'inherited' }, () => h('span', 'inherited')),
          ]),
      }),
      { global: { plugins: [createMcUI()] } },
    )
    const [night, inherited] = wrapper.findAll('.mc-theme-provider')
    expect(wrapper.find('.mc-app').attributes('style')).toContain('color-scheme: only light')
    expect(night.attributes('style')).toContain('color-scheme: dark')
    expect(inherited.attributes('style')).toContain('color-scheme: only light')

    const custom = createMcUI({ theme: { defaultTheme: 'paper', themes: { paper: { colorScheme: 'light dark' } } } })
    expect(custom.services.theme.styles.value.colorScheme).toBe('light dark')
    const css = readFileSync(resolve(rootDir, 'src/styles/tokens.css'), 'utf8')
    expect(css).toContain('color-scheme: var(--mc-color-scheme, only light);')
  })
})

describe('overlay scroll lock', () => {
  it('compensates the removed viewport scrollbar and restores the previous inline padding', () => {
    const root = document.documentElement
    const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')
    Object.defineProperty(root, 'clientWidth', { configurable: true, get: () => window.innerWidth - 15 })
    root.style.paddingInlineEnd = '3px'
    try {
      const first = createMcUI()
      const second = createMcUI()
      first.services.overlay.lockScroll()
      expect(root.style.overflow).toBe('hidden')
      expect(root.style.paddingInlineEnd).toBe('18px')
      second.services.overlay.lockScroll()
      expect(root.style.paddingInlineEnd).toBe('18px')
      first.services.overlay.unlockScroll()
      expect(root.style.paddingInlineEnd).toBe('18px')
      second.services.overlay.unlockScroll()
      expect(root.style.overflow).toBe('')
      expect(root.style.paddingInlineEnd).toBe('3px')
    } finally {
      delete (root as { clientWidth?: number }).clientWidth
      if (clientWidth) Object.defineProperty(Element.prototype, 'clientWidth', clientWidth)
    }
  })

  it('does not add padding when there is no measurable scrollbar', () => {
    const plugin = createMcUI()
    plugin.services.overlay.lockScroll()
    expect(document.documentElement.style.paddingInlineEnd).toBe('')
    plugin.services.overlay.unlockScroll()
  })
})

describe('plugin entries', () => {
  it('installs services only from the core entry and registers just the listed components', () => {
    const servicesOnly = createApp({ render: () => null })
    servicesOnly.use(createMcUICore())
    expect(Object.keys(servicesOnly._context.components)).toEqual([])
    expect(servicesOnly._context.provides).toBeTruthy()

    const picked = createApp({ render: () => null })
    picked.use(createMcUICore({ components: { McButton } }))
    expect(Object.keys(picked._context.components)).toEqual(['McButton'])
  })

  it('keeps full registration on the main entry without duplicate kebab-case names', () => {
    const app = createApp({ render: () => null })
    app.use(createMcUI())
    const names = Object.keys(app._context.components)
    expect(names.sort()).toEqual(Object.keys(mcComponents).sort())
    expect(names.some((name) => name.includes('-'))).toBe(false)
  })

  it('still resolves kebab-case tags through the PascalCase registration', () => {
    const wrapper = mount(defineComponent({ template: '<mc-button>Go</mc-button>' }), {
      global: { plugins: [createMcUICore({ components: { McButton } })] },
    })
    expect(wrapper.find('button.mc-button').text()).toBe('Go')
  })
})

describe('icon registry scoping', () => {
  it('keeps icons registered before app.use visible to apps created later', () => {
    registerMcIcons({ early: icon('M0 0h1v1H0z') }, 'platform')
    const plugin = createMcUI({ icons: { defaultSet: 'platform' } })
    const app = createApp({ render: () => null })
    app.use(plugin)
    expect(plugin.services.icons.get('early')).toBeDefined()
    expect(plugin.services.icons.names()).toContain('early')
    expect(createMcIcons().get('platform:early')).toBeDefined()
  })

  it('writes per-app registrations into that app only', () => {
    const first = createMcUI()
    const second = createMcUI()
    registerMcIcons({ firstOnly: icon('M0 0h1v1H0z') }, 'mc', first.services.icons)
    const Probe = defineComponent({
      setup() {
        registerMcIcons({ fromSetup: icon('M0 0h1v1H0z') })
        return () => h('i')
      },
    })
    mount(Probe, { global: { plugins: [second] } })

    expect(hasMcIcon('firstOnly', first.services.icons)).toBe(true)
    expect(hasMcIcon('firstOnly', second.services.icons)).toBe(false)
    expect(getMcIcon('fromSetup', second.services.icons)).toBeDefined()
    expect(getMcIcon('fromSetup', first.services.icons)).toBeUndefined()
    // Outside a component there is no implicit "last installed app" to leak into.
    expect(hasMcIcon('firstOnly')).toBe(false)
    expect(hasMcIcon('fromSetup')).toBe(false)
  })
})
