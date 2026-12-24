import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { McSnackbar } from '../../src'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SSR timers', () => {
  it('renders an open McSnackbar without leaving a pending setTimeout', async () => {
    const setTimer = vi.spyOn(globalThis, 'setTimeout')
    const app = createSSRApp({
      render: () => h(McSnackbar, { modelValue: true, timeout: 4000, teleport: false }, () => 'Saved'),
    })
    const html = await renderToString(app)
    expect(html).toContain('Saved')
    expect(html).toContain('role="status"')
    expect(setTimer.mock.calls.filter(([, delay]) => delay === 4000)).toEqual([])
  })
})
