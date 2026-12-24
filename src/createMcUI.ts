import { createMcUIPlugin } from './framework/createMcUI'
import type { McComponentRegistry, McUIPlugin } from './framework/createMcUI'
import type { McUIOptions } from './framework/types'
import mcComponents from './generated/component-registry'

export interface McUIFullOptions extends McUIOptions {
  /** Extra components registered next to every McUI component. */
  components?: McComponentRegistry
}

/**
 * Full-registration plugin: provides every service and registers all McUI components globally.
 * For services only, or a hand-picked component list, use `createMcUI` from `mcui-oreui/core`.
 */
export function createMcUI(options: McUIFullOptions = {}): McUIPlugin {
  const { components, ...serviceOptions } = options
  return createMcUIPlugin(serviceOptions, { ...mcComponents, ...components })
}
