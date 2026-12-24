import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { createMcUI, McIcon, registerMcIcons } from '../../src'
import type { McIconDefinition } from '../../src'

const icon = (d: string): McIconDefinition => ({
  node: { name: 'svg', attrs: { viewBox: '0 0 1 1' }, children: [{ name: 'path', attrs: { d } }] },
})

describe('SSR icon isolation', () => {
  it('keeps concurrent request registrations apart and shares only module-level icons', async () => {
    registerMcIcons({ shared: icon('M0 0h1v1H0z') })

    const render = async (request: string, d: string) => {
      const plugin = createMcUI()
      const Page = defineComponent({
        async setup() {
          registerMcIcons({ [request]: icon(d) })
          await Promise.resolve()
          return () =>
            h('div', [
              h(McIcon, { name: request }),
              h(McIcon, { name: request === 'one' ? 'two' : 'one' }),
              h(McIcon, { name: 'shared' }),
            ])
        },
      })
      const app = createSSRApp({ render: () => h(Page) }).use(plugin)
      const html = await renderToString(app)
      return { html, plugin }
    }

    const [one, two] = await Promise.all([render('one', 'M0 0h1v1H0z'), render('two', 'M0 0h2v2H0z')])

    expect(one.plugin.services.icons.get('one')).toBeDefined()
    expect(one.plugin.services.icons.get('two')).toBeUndefined()
    expect(two.plugin.services.icons.get('two')).toBeDefined()
    expect(two.plugin.services.icons.get('one')).toBeUndefined()
    expect(one.plugin.services.icons.get('shared')).toBeDefined()
    expect(two.plugin.services.icons.get('shared')).toBeDefined()
    expect(one.html).toContain('M0 0h1v1H0z')
    expect(one.html).not.toContain('M0 0h2v2H0z')
    expect(two.html).toContain('M0 0h2v2H0z')
    expect((one.html.match(/mc-icon--missing/g) ?? []).length).toBe(1)
  })
})
