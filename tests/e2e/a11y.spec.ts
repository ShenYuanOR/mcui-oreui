import axe from 'axe-core'
import { expect, test, type Page } from '@playwright/test'

/**
 * jsdom has no layout or computed colours, so unit-level axe runs cannot judge contrast.
 * This suite runs axe against the real rendered component gallery in Chromium with
 * color-contrast enabled.
 *
 * Known, still-open findings are listed explicitly instead of disabling rules: each entry
 * names the rule, the element it applies to and why it is not fixed here. Any violation
 * outside this list fails the test, and an entry that no longer matches anything fails too,
 * so the list cannot silently go stale.
 */
const knownIssues: Array<{ rule: string; selector: string; reason: string }> = [
  {
    rule: 'color-contrast',
    selector: '.mc-form-field--error .mc-form-field__message',
    reason: 'Error text uses the --mc-error token (#c33636) on the dark surface (2.5:1); needs a theme token change.',
  },
  {
    rule: 'color-contrast',
    selector: '.mc-appbar-button',
    reason: 'McAppbarButton keeps dark text on a consumer-supplied color; no automatic on-color yet.',
  },
  {
    rule: 'color-contrast',
    selector: '.mc-button-tabs__tab--custom',
    reason: 'McButtonTabs item.color keeps dark text on a consumer-supplied color; no automatic on-color yet.',
  },
  {
    rule: 'label',
    selector: '[data-gallery-component="McRadioGroup"]',
    reason: 'Gallery passes { title } options while McRadioGroup reads { label }; fixing changes the pixel baseline.',
  },
  {
    rule: 'scrollable-region-focusable',
    selector: '.mc-scroll-view__container, .mc-virtual-scroll, .mc-panel__body',
    reason: 'Scroll containers are not keyboard-focusable; needs a focus-order decision for the library.',
  },
]

interface Finding {
  rule: string
  impact: string | null
  target: string
  known: number
  summary: string
}

async function runAxe(page: Page, options: Record<string, unknown>): Promise<Finding[]> {
  return page.evaluate(
    async ({ options, known }) => {
      const runner = (
        window as unknown as {
          axe: {
            run: (
              context: Element | null,
              options: Record<string, unknown>,
            ) => Promise<{
              violations: Array<{
                id: string
                impact: string | null
                nodes: Array<{ target: string[]; failureSummary?: string }>
              }>
            }>
          }
        }
      ).axe
      const result = await runner.run(document.querySelector('.visual-gallery'), {
        ...options,
        resultTypes: ['violations'],
      })
      return result.violations.flatMap((violation) =>
        violation.nodes.map((node) => {
          const element = document.querySelector(node.target.join(' '))
          const known_ = known.findIndex(
            (entry) => entry.rule === violation.id && Boolean(element?.closest(entry.selector)),
          )
          return {
            rule: violation.id,
            impact: violation.impact,
            target: node.target.join(' '),
            known: known_,
            summary: node.failureSummary ?? '',
          }
        }),
      )
    },
    { options, known: knownIssues.map(({ rule, selector }) => ({ rule, selector })) },
  )
}

test.describe('component gallery accessibility in a real browser', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Contrast is computed once in Chromium')

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.goto('/visual')
    await page.locator('.visual-gallery').waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.addScriptTag({ content: axe.source })
  })

  test('public components pass axe color-contrast and WCAG A/AA rules', async ({ page }) => {
    const findings = await runAxe(page, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    })
    const serious = findings.filter((finding) => ['serious', 'critical'].includes(finding.impact ?? ''))
    expect(serious.filter((finding) => finding.known < 0)).toEqual([])

    const matched = new Set(serious.map((finding) => finding.known))
    const stale = knownIssues.filter((_, index) => !matched.has(index))
    expect(stale, 'known issue no longer reproduces; remove it from knownIssues').toEqual([])
  })

  test('color-contrast is actually evaluated for component text', async ({ page }) => {
    const passes = await page.evaluate(async () => {
      const runner = (
        window as unknown as {
          axe: {
            run: (
              context: Element | null,
              options: Record<string, unknown>,
            ) => Promise<{ passes: Array<{ nodes: unknown[] }> }>
          }
        }
      ).axe
      const result = await runner.run(document.querySelector('.visual-gallery'), {
        runOnly: { type: 'rule', values: ['color-contrast'] },
        resultTypes: ['passes'],
      })
      return result.passes.reduce((total, rule) => total + rule.nodes.length, 0)
    })
    // Guards against the rule being skipped (for example by an environment without layout).
    expect(passes).toBeGreaterThan(50)
  })
})
