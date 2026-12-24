import { computed, reactive, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { useMcService } from './fallback'
import type { McLocaleMessages, McLocaleOptions } from './types'

export const defaultMcMessages: Record<string, McLocaleMessages> = {
  'zh-CN': {
    close: '关闭',
    clear: '清除',
    open: '打开',
    noData: '暂无数据',
    noOptions: '没有可用选项',
    noMatches: '没有匹配选项',
    required: '此字段为必填项',
    invalid: '值无效',
    loading: '加载中',
    confirm: '确认',
    cancel: '取消',
    previous: '上一页',
    next: '下一页',
    first: '第一页',
    last: '最后一页',
    page: '第 {page} 页',
    itemsPerPage: '每页条数',
    search: '搜索',
    selectAll: '全选',
    selectRow: '选择行：{row}',
    remove: '移除',
    fileDrop: '拖放文件到此处，或点击选择',
    fileType: '仅支持：{accept}',
    clearFiles: '清除文件',
    increment: '增加',
    decrement: '减少',
    pagination: '分页导航',
    breadcrumb: '面包屑',
    progress: '步骤进度',
    optional: '可选',
  },
  en: {
    close: 'Close',
    clear: 'Clear',
    open: 'Open',
    noData: 'No data available',
    noOptions: 'No options available',
    noMatches: 'No matching options',
    required: 'This field is required',
    invalid: 'Invalid value',
    loading: 'Loading',
    confirm: 'Confirm',
    cancel: 'Cancel',
    previous: 'Previous page',
    next: 'Next page',
    first: 'First page',
    last: 'Last page',
    page: 'Page {page}',
    itemsPerPage: 'Items per page',
    search: 'Search',
    selectAll: 'Select all',
    selectRow: 'Select row: {row}',
    remove: 'Remove',
    fileDrop: 'Drop files here, or click to browse',
    fileType: 'Only these types are allowed: {accept}',
    clearFiles: 'Clear files',
    increment: 'Increment',
    decrement: 'Decrement',
    pagination: 'Pagination',
    breadcrumb: 'Breadcrumb',
    progress: 'Step progress',
    optional: 'Optional',
  },
}

export interface McLocaleInstance {
  locale: Ref<string>
  fallback: string
  /**
   * Reactive message packs owned by this instance. Root instances include the built-in packs;
   * scoped instances hold only their overrides and resolve missing keys through the parent chain.
   */
  messages: Record<string, McLocaleMessages>
  parent?: McLocaleInstance
  isRtl: ComputedRef<boolean>
  dir: ComputedRef<'ltr' | 'rtl'>
  t: (key: string, params?: Record<string, string | number>) => string
  setLocale: (locale: string) => void
  /** Deep-merges message packs into this instance, key by key. */
  mergeMessages: (messages: Record<string, McLocaleMessages>) => void
}

export const mcLocaleKey: InjectionKey<McLocaleInstance> = Symbol.for('mcui:locale')

function readMessage(messages: McLocaleMessages | undefined, key: string): string | undefined {
  let current: string | McLocaleMessages | undefined = messages
  for (const part of key.split('.')) {
    if (!current || typeof current === 'string') return undefined
    current = current[part]
  }
  return typeof current === 'string' ? current : undefined
}

function isMessageTree(value: unknown): value is McLocaleMessages {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function mergeMessageTree(target: McLocaleMessages, source: McLocaleMessages): McLocaleMessages {
  for (const [key, value] of Object.entries(source)) {
    const current = target[key]
    if (isMessageTree(value)) {
      target[key] = mergeMessageTree(isMessageTree(current) ? current : {}, value)
    } else if (value !== undefined) {
      target[key] = value
    }
  }
  return target
}

function mergeMessagePacks(
  target: Record<string, McLocaleMessages>,
  packs: Record<string, McLocaleMessages> | undefined,
): Record<string, McLocaleMessages> {
  for (const [name, pack] of Object.entries(packs ?? {})) {
    if (!isMessageTree(pack)) continue
    target[name] = mergeMessageTree(isMessageTree(target[name]) ? target[name] : {}, pack)
  }
  return target
}

function lookup(instance: McLocaleInstance, locale: string, key: string): string | undefined {
  for (let current: McLocaleInstance | undefined = instance; current; current = current.parent) {
    const value = readMessage(current.messages[locale], key)
    if (value !== undefined) return value
  }
  return undefined
}

export function createMcLocale(options: McLocaleOptions = {}, parent?: McLocaleInstance): McLocaleInstance {
  const locale = ref(options.locale ?? parent?.locale.value ?? 'zh-CN')
  const fallback = options.fallback ?? parent?.fallback ?? 'en'
  // Built-in packs live on the root only; overriding one key keeps every other key of that language.
  const messages = reactive(
    mergeMessagePacks(parent ? {} : mergeMessagePacks({}, defaultMcMessages), options.messages),
  ) as Record<string, McLocaleMessages>
  const rtlLocales = Array.isArray(options.rtl)
    ? new Set(options.rtl)
    : new Set(
        Object.entries(options.rtl ?? {})
          .filter(([, rtl]) => rtl)
          .map(([name]) => name),
      )
  const isRtl = computed(
    () =>
      rtlLocales.has(locale.value) ||
      (!options.rtl && parent?.isRtl.value === true && locale.value === parent.locale.value),
  )
  const dir = computed(() => (isRtl.value ? 'rtl' : 'ltr'))

  const instance: McLocaleInstance = {
    locale,
    fallback,
    messages,
    parent,
    isRtl,
    dir,
    t(key, params = {}) {
      const template =
        lookup(instance, locale.value, key) ??
        lookup(instance, fallback, key) ??
        lookup(instance, 'en', key) ??
        readMessage(defaultMcMessages.en, key) ??
        key
      return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
    },
    setLocale(nextLocale: string) {
      locale.value = nextLocale
    },
    mergeMessages(next) {
      mergeMessagePacks(messages, next)
    },
  }
  return instance
}

export function useMcLocale(): McLocaleInstance {
  return useMcService(mcLocaleKey, createMcLocale)
}
