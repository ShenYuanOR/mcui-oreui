import { createMcUIPlugin } from './framework/createMcUI'
import type { McComponentRegistry, McUIPlugin } from './framework/createMcUI'
import type { McUIOptions } from './framework/types'

export interface McUICoreOptions extends McUIOptions {
  /** Components to register globally. Omit it to install services only and import components where they are used. */
  components?: McComponentRegistry
}

/**
 * Services-only McUI plugin. It provides Theme, Defaults, Locale, Display, Icons, Sounds, Overlay and Pop, and
 * registers only `options.components`, so bundlers can drop every component the app does not import.
 */
export function createMcUI(options: McUICoreOptions = {}): McUIPlugin {
  const { components, ...serviceOptions } = options
  return createMcUIPlugin(serviceOptions, components)
}

export type { McComponentRegistry, McUIPlugin, McUIServices } from './framework/createMcUI'
export type { McUIOptions } from './framework/types'
