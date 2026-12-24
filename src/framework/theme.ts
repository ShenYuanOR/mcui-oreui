import { computed, ref, type InjectionKey } from 'vue'
import { useMcService } from './fallback'
import type { McThemeDefinition, McThemeInstance, McThemeOptions } from './types'
import { mcDefaultColorScheme, mcDefaultThemeColors, mcDefaultThemeFonts } from '../generated/theme-tokens'

export const defaultMcTheme: McThemeDefinition = {
  dark: true,
  colorScheme: mcDefaultColorScheme,
  colors: { ...mcDefaultThemeColors },
  fonts: { ...mcDefaultThemeFonts },
}

export const mcThemeKey: InjectionKey<McThemeInstance> = Symbol.for('mcui:theme')

function toCssName(name: string): string {
  return name.startsWith('--') ? name : `--mc-${name}`
}

export function createMcTheme(options: McThemeOptions = {}, parent?: McThemeInstance): McThemeInstance {
  const themes = ref<Record<string, McThemeDefinition>>({
    ore: defaultMcTheme,
    ...(parent?.themes.value ?? {}),
    ...(options.themes ?? {}),
  })
  const name = ref(options.defaultTheme ?? parent?.name.value ?? 'ore')
  const current = computed(() => themes.value[name.value] ?? themes.value.ore ?? defaultMcTheme)
  const isDark = computed(() => current.value.dark ?? true)
  const classes = computed(() => [
    'mc-theme',
    `mc-theme--${name.value}`,
    isDark.value ? 'mc-theme--dark' : 'mc-theme--light',
  ])
  const styles = computed<Record<string, string>>(() => {
    const value: Record<string, string> = {}
    for (const [key, color] of Object.entries(current.value.colors ?? {})) {
      value[toCssName(key)] = color
    }
    for (const [key, variable] of Object.entries(current.value.variables ?? {})) {
      value[toCssName(key)] = String(variable)
    }
    for (const [key, font] of Object.entries(current.value.fonts ?? {})) {
      if (font) value[`--mc-font-${key}`] = font
    }
    // Ore UI keeps the light-scheme default so browsers do not auto-darken its explicit dark palette.
    value.colorScheme = current.value.colorScheme ?? mcDefaultColorScheme
    return value
  })

  return {
    name,
    current,
    isDark,
    classes,
    styles,
    themes,
    setTheme(nextName: string) {
      if (themes.value[nextName]) name.value = nextName
    },
  }
}

export function useMcTheme(): McThemeInstance {
  return useMcService(mcThemeKey, createMcTheme)
}
