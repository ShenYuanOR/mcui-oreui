import { getCurrentInstance, inject, shallowRef, watch, type ComponentInternalInstance, type InjectionKey } from 'vue'
import { useMcService } from './fallback'
import type { McDefaultsOptions } from './types'

export interface McDefaultsInstance {
  options: McDefaultsOptions
  parent?: McDefaultsInstance
  get: <T>(component: string, prop: string, value?: T) => T | undefined
  component: (name: string) => Record<string, unknown>
}

export const mcDefaultsKey: InjectionKey<McDefaultsInstance> = Symbol.for('mcui:defaults')

export function createMcDefaults(options: McDefaultsOptions = {}, parent?: McDefaultsInstance): McDefaultsInstance {
  // shallowRef: replacing `options` (e.g. McDefaultsProvider prop updates) is tracked by component default watchers.
  const state = shallowRef(options)
  const instance: McDefaultsInstance = {
    get options() {
      return state.value
    },
    set options(value: McDefaultsOptions) {
      state.value = value
    },
    parent,
    get<T>(component: string, prop: string, value?: T): T | undefined {
      if (value !== undefined) return value
      const componentValue = state.value.components?.[component]?.[prop]
      if (componentValue !== undefined) return componentValue as T
      const globalValue = state.value.global?.[prop]
      if (globalValue !== undefined) return globalValue as T
      return parent?.get<T>(component, prop)
    },
    component(name: string) {
      return {
        ...(parent?.component(name) ?? {}),
        ...(state.value.global ?? {}),
        ...(state.value.components?.[name] ?? {}),
      }
    },
  }
  return instance
}

export function useMcDefaults(componentName?: string): McDefaultsInstance | Record<string, unknown> {
  const defaults = useMcService(mcDefaultsKey, createMcDefaults)
  return componentName ? defaults.component(componentName) : defaults
}

export function hasConfiguredDefaults(defaults: McDefaultsInstance): boolean {
  let current: McDefaultsInstance | undefined = defaults
  while (current) {
    if (Object.keys(current.options.global ?? {}).length > 0) return true
    if (Object.keys(current.options.components ?? {}).length > 0) return true
    current = current.parent
  }
  return false
}

type PropConstructor = ((...args: never[]) => unknown) | null
interface PropOption {
  type?: PropConstructor | PropConstructor[] | true
  required?: boolean
  default?: unknown
  skipFactory?: boolean
  [key: string]: unknown
}
type InternalInstance = ComponentInternalInstance & {
  propsDefaults: Record<string, unknown>
  props: Record<string, unknown>
}

const patchedComponents = new WeakSet<object>()

function hyphenate(value: string): string {
  return value.replace(/\B([A-Z])/g, '-$1').toLowerCase()
}

function typeList(type: PropOption['type']): unknown[] {
  if (Array.isArray(type)) return type
  return type === undefined || type === true ? [] : [type]
}

function isAbsent(instance: ComponentInternalInstance, key: string): boolean {
  const raw = instance.vnode.props
  if (!raw) return true
  return raw[key] === undefined && raw[hyphenate(key)] === undefined
}

type DefaultResolvers = Map<string, () => unknown>
const instanceResolvers = new WeakMap<ComponentInternalInstance, DefaultResolvers>()

function defaultsChain(defaults: McDefaultsInstance): McDefaultsOptions[] {
  const chain: McDefaultsOptions[] = []
  for (let current: McDefaultsInstance | undefined = defaults; current; current = current.parent) {
    chain.push(current.options)
  }
  return chain
}

/** One watcher per component instance keeps Vue's per-instance prop default cache in sync with Provider updates. */
function trackDefaults(instance: InternalInstance, defaults: McDefaultsInstance, key: string, resolve: () => unknown) {
  let resolvers = instanceResolvers.get(instance)
  if (!resolvers) {
    resolvers = new Map()
    instanceResolvers.set(instance, resolvers)
    const tracked = resolvers
    watch(
      () => defaultsChain(defaults),
      () => {
        for (const [name, resolveValue] of tracked) {
          const value = resolveValue()
          instance.propsDefaults[name] = value
          if (isAbsent(instance, name)) instance.props[name] = value
        }
      },
    )
  }
  resolvers.set(key, resolve)
}

function createDefaultFactory(componentName: string, key: string, option: PropOption) {
  const hasOriginal = Object.prototype.hasOwnProperty.call(option, 'default')
  const original = option.default
  const types = typeList(option.type)
  const callOriginal = hasOriginal && typeof original === 'function' && option.type !== Function && !option.skipFactory
  // Without a declared default Vue casts an absent Boolean prop to false; keep that when no Defaults apply.
  const castsToFalse = !hasOriginal && types.includes(Boolean)
  const builtIn = (props: Record<string, unknown>) =>
    callOriginal ? (original as (props: Record<string, unknown>) => unknown)(props) : castsToFalse ? false : original

  return function mcDefaultFactory(props: Record<string, unknown>): unknown {
    const defaults = inject(mcDefaultsKey, null)
    if (!defaults) return builtIn(props)
    const resolve = () => {
      const configured = defaults.get(componentName, key)
      return configured !== undefined ? configured : builtIn(props)
    }
    const instance = getCurrentInstance() as InternalInstance | null
    // Static, empty root Defaults never change at runtime, so skip the watcher there.
    if (instance && (defaults.parent || hasConfiguredDefaults(defaults)))
      trackDefaults(instance, defaults, key, resolve)
    return resolve()
  }
}

/**
 * Lets every declared prop fall back to the nearest injected McUI Defaults when the caller omits it.
 * Defaults are read from `inject()` inside the prop default factory, so they reach McUI components
 * rendered by any user component without rewriting slot VNodes. Explicit values, including `false`,
 * always win because Vue only calls the factory for absent or `undefined` props.
 */
export function withMcDefaults<T>(component: T): T {
  const target = component as unknown as { name?: string; __name?: string; props?: unknown }
  if (!target || typeof target !== 'object' || patchedComponents.has(target)) return component
  patchedComponents.add(target)
  const componentName = target.name ?? target.__name
  if (!componentName || !target.props) return component
  const declared: Record<string, PropOption | PropOption['type']> = Array.isArray(target.props)
    ? Object.fromEntries((target.props as string[]).map((key) => [key, {}]))
    : (target.props as Record<string, PropOption | PropOption['type']>)
  const patched: Record<string, PropOption> = {}
  for (const [key, raw] of Object.entries(declared)) {
    const option: PropOption =
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? { ...(raw as PropOption) }
        : { type: raw as PropOption['type'] }
    // Function-typed props never call factories in Vue; leave them untouched.
    if (option.type !== Function) {
      option.default = createDefaultFactory(componentName, key, option)
      delete option.skipFactory
    }
    patched[key] = option
  }
  target.props = patched
  return component
}
