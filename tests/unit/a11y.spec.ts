import axe from 'axe-core'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  McAutocomplete,
  McBreadcrumbs,
  McButton,
  McCheckbox,
  McChip,
  McDataTable,
  McDialog,
  McExpansionPanel,
  McExpansionPanels,
  McFileInput,
  McList,
  McListItem,
  McNumberInput,
  McPagination,
  McSelect,
  McSlider,
  McSnackbar,
  McStepper,
  McTabs,
  McTextField,
  McTooltip,
} from '../../src'
import { defineComponent, nextTick } from 'vue'

async function seriousViolations(element: Element) {
  const results = await axe.run(element, { resultTypes: ['violations'] })
  return results.violations
    .filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))
    .map((violation) => ({ id: violation.id, nodes: violation.nodes.map((node) => node.target.join(' ')) }))
}

// color-contrast stays enabled here, but jsdom has no layout or computed colours, so axe can only
// report it as "incomplete". Real contrast is asserted in Chromium by tests/e2e/a11y.spec.ts.
describe('axe baseline', () => {
  beforeEach(() => {
    // axe probes canvas while trying contrast; jsdom has none, so answer "unsupported" quietly.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  })

  it('has no serious accessibility violations in core controls', async () => {
    const Host = defineComponent({
      components: { McButton, McCheckbox, McSelect, McSlider, McTabs },
      template: `<main>
        <h1>Controls</h1><mc-button>Play</mc-button><mc-checkbox label="Music" />
        <mc-select label="Mode" :options="['Survival', 'Creative']" />
        <mc-slider aria-label="Volume" /><mc-tabs model-value="one" :items="[{ label: 'One', value: 'one' }]" />
      </main>`,
    })
    const wrapper = mount(Host, { attachTo: document.body })
    const results = await axe.run(wrapper.element, {
      resultTypes: ['violations'],
    })
    expect(results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))).toEqual(
      [],
    )
  })

  it('has no serious violations in new data, input and flow components', async () => {
    const Host = defineComponent({
      components: {
        McBreadcrumbs,
        McDataTable,
        McExpansionPanels,
        McExpansionPanel,
        McFileInput,
        McNumberInput,
        McPagination,
        McStepper,
      },
      template: `<main><h1>Advanced controls</h1>
        <mc-breadcrumbs :items="[{ title: 'Home', href: '/' }, { title: 'Worlds' }]" />
        <mc-file-input label="Resource pack" /><mc-number-input label="Players" />
        <mc-pagination :length="4" />
        <mc-data-table :headers="[{ title: 'Name', key: 'name' }]" :items="[{ id: 1, name: 'Alex' }]" />
        <mc-expansion-panels><mc-expansion-panel value="one" title="Details">Content</mc-expansion-panel></mc-expansion-panels>
        <mc-stepper model-value="one" :items="[{ title: 'One', value: 'one' }, { title: 'Two', value: 'two' }]" />
      </main>`,
    })
    const wrapper = mount(Host, { attachTo: document.body })
    const results = await axe.run(wrapper.element, {
      resultTypes: ['violations'],
    })
    expect(results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))).toEqual(
      [],
    )
  })

  it('has no serious violations in list, overlay, feedback and selection states', async () => {
    const Host = defineComponent({
      components: {
        McAutocomplete,
        McButton,
        McCheckbox,
        McChip,
        McDataTable,
        McDialog,
        McList,
        McListItem,
        McSnackbar,
        McTextField,
        McTooltip,
      },
      template: `<main><h1>States</h1>
        <mc-list aria-label="Commands"><mc-list-item label="Open" value="open" /><mc-list-item label="Info" value="info" :interactive="false" /></mc-list>
        <mc-list aria-label="Worlds" mode="single" model-value="a"><mc-list-item label="A" value="a" /><mc-list-item label="B" value="b" /></mc-list>
        <mc-checkbox label="All worlds" indeterminate />
        <mc-autocomplete label="Skin" :options="['Steve', 'Alex']" model-value="Steve" />
        <mc-text-field label="Name" :error-messages="['Name already exists']" />
        <mc-chip closable>Tag</mc-chip>
        <mc-tooltip content="Saves the world" :teleport="false"><mc-button id="tip-target">Save</mc-button></mc-tooltip>
        <mc-button tip="Plays the world">Play</mc-button>
        <mc-data-table show-select :headers="[{ title: 'Name', key: 'name' }]" :items="[{ id: 1, name: 'Alex' }]" />
        <mc-snackbar :model-value="true" :teleport="false">Saved</mc-snackbar>
        <mc-dialog :model-value="true" :teleport="false"><template #title>Settings</template>Body</mc-dialog>
      </main>`,
    })
    const wrapper = mount(Host, { attachTo: document.body })
    await nextTick()
    await wrapper.get('#tip-target').trigger('focusin')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(true)
    expect(await seriousViolations(wrapper.element)).toEqual([])
    wrapper.unmount()
  })
})
