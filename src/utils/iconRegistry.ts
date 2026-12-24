import { getCurrentInstance } from 'vue'
import { defaultMcIcons, isMcIconDefinition, useMcIcons, type McIconInstance } from '../framework/icons'
import type { McIconDefinition, McIconValue } from '../framework/types'

export type { McIconDefinition, McIconType } from '../framework/types'
export type McIconName = string

/**
 * Resolution order: an explicit registry (e.g. `mcui.services.icons`), then the current component's app registry,
 * then the process-wide registry. There is deliberately no "last installed app" pointer, so concurrent SSR requests
 * never read from or write into each other's registries.
 */
function resolveIcons(target?: McIconInstance): McIconInstance {
  if (target) return target
  if (getCurrentInstance()) return useMcIcons()
  return defaultMcIcons
}

/**
 * Register icons. Outside a component and without `target` the icons go to the process-wide registry, which every
 * app created before or after reads through. For per-request (SSR) icons pass `mcui.services.icons` as `target`.
 */
export function registerMcIcons(icons: Record<string, McIconValue>, setName = 'mc', target?: McIconInstance): void {
  resolveIcons(target).register(setName, icons)
}

export function getMcIcon(name: string | undefined | null, target?: McIconInstance): McIconDefinition | undefined {
  const icon = resolveIcons(target).get(name)
  return isMcIconDefinition(icon) ? icon : undefined
}

export function hasMcIcon(name: string | undefined | null, target?: McIconInstance): boolean {
  return Boolean(resolveIcons(target).get(name))
}

export const mcIconNames: string[] = []
export const mcNormalIconNames: string[] = []
export const mcKeyIconNames: string[] = []
export const mcXIconNames: string[] = []
