<script setup lang="ts">
import '../../styles/component-core.css'
import './style.css'
import { computed, onMounted, onUpdated, ref, useSlots, watch } from 'vue'
import { useMcLocale } from '../../framework/locale'
import McCheckbox from '../McCheckbox'
import { McFormIsolation } from '../_shared/formIsolation'
import McPagination from '../McPagination'
import McSelect from '../McSelect'
import McSpinner from '../McSpinner'
import McTable from '../McTable'

export interface McDataTableHeader {
  title: string
  key: string
  sortable?: boolean
  align?: 'start' | 'center' | 'end'
  width?: number | string
}
export interface McDataTableSort {
  key: string
  order: 'asc' | 'desc'
}
export interface McDataTableOptions {
  page: number
  itemsPerPage: number
  sortBy: McDataTableSort[]
  search: string
}
export type McDataTableItem = Record<string, unknown>
export type McDataTableLoadingHeight = number | `${number}px` | `${number}l` | `${number}L`

const defaultOptions = (): McDataTableOptions => ({ page: 1, itemsPerPage: 10, sortBy: [], search: '' })
const props = withDefaults(
  defineProps<{
    headers: McDataTableHeader[]
    items: McDataTableItem[]
    options?: McDataTableOptions
    itemKey?: string | ((item: McDataTableItem) => unknown)
    itemsPerPageOptions?: number[]
    mode?: 'client' | 'server'
    itemsLength?: number
    loading?: boolean
    loadingHeight?: McDataTableLoadingHeight
    loadingAutoHeight?: boolean
    noDataText?: string
    showSelect?: boolean
    modelValue?: unknown[]
    multiSort?: boolean
  }>(),
  {
    options: () => ({ page: 1, itemsPerPage: 10, sortBy: [], search: '' }),
    itemKey: 'id',
    itemsPerPageOptions: () => [10, 25, 50, 100],
    mode: 'client',
    itemsLength: 0,
    loading: false,
    loadingAutoHeight: true,
    showSelect: false,
    modelValue: () => [],
    multiSort: false,
  },
)
const emit = defineEmits<{
  (event: 'update:options', value: McDataTableOptions): void
  (event: 'update:modelValue', value: unknown[]): void
  (event: 'change', value: unknown[]): void
}>()

const locale = useMcLocale()
const slots = useSlots()
const root = ref<HTMLElement | null>(null)
const normalizeOptions = (value?: McDataTableOptions): McDataTableOptions => ({
  ...defaultOptions(),
  ...value,
  page: Math.max(1, Math.trunc(value?.page ?? 1)),
  itemsPerPage: Math.max(1, Math.trunc(value?.itemsPerPage ?? 10)),
  sortBy: [...(value?.sortBy ?? [])],
  search: value?.search ?? '',
})
const localOptions = ref(normalizeOptions(props.options))

watch(
  () => props.options,
  (value) => {
    localOptions.value = normalizeOptions(value)
  },
  { deep: true },
)

const keyOf = (item: McDataTableItem) =>
  typeof props.itemKey === 'function' ? props.itemKey(item) : item[props.itemKey]
/** Names a row for its selection checkbox from the first readable cell, not just the raw item key. */
function rowLabel(item: McDataTableItem, index: number) {
  for (const header of props.headers) {
    const value = item[header.key]
    if ((typeof value === 'string' && value.trim()) || typeof value === 'number') return String(value)
  }
  const key = keyOf(item)
  return typeof key === 'string' || typeof key === 'number' ? String(key) : String(index + 1)
}
const normalizedSearch = computed(() => localOptions.value.search.trim().toLocaleLowerCase())
const filtered = computed(() =>
  props.mode === 'server' || !normalizedSearch.value
    ? props.items
    : props.items.filter((item) =>
        props.headers.some((header) =>
          String(item[header.key] ?? '')
            .toLocaleLowerCase()
            .includes(normalizedSearch.value),
        ),
      ),
)
const sorted = computed(() => {
  if (props.mode === 'server' || !localOptions.value.sortBy.length) return filtered.value
  return filtered.value
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      for (const sort of localOptions.value.sortBy) {
        const left = a.item[sort.key]
        const right = b.item[sort.key]
        const comparison =
          typeof left === 'number' && typeof right === 'number'
            ? left - right
            : String(left ?? '').localeCompare(String(right ?? ''))
        if (comparison) return sort.order === 'asc' ? comparison : -comparison
      }
      return a.index - b.index
    })
    .map((entry) => entry.item)
})
const totalItems = computed(() => (props.mode === 'server' ? props.itemsLength : sorted.value.length))
const pageCount = computed(() => Math.max(1, Math.ceil(totalItems.value / localOptions.value.itemsPerPage)))
const displayed = computed(() =>
  props.mode === 'server'
    ? props.items
    : sorted.value.slice(
        (localOptions.value.page - 1) * localOptions.value.itemsPerPage,
        localOptions.value.page * localOptions.value.itemsPerPage,
      ),
)
const dataRowHeight = 46
const measuredBodyHeight = ref<number | null>(null)
function measureResolvedBodyHeight() {
  if (props.loading) return
  const height = root.value?.querySelector('tbody')?.getBoundingClientRect().height
  if (height && Math.abs(height - (measuredBodyHeight.value ?? 0)) > 0.5) measuredBodyHeight.value = height
}
onMounted(measureResolvedBodyHeight)
onUpdated(measureResolvedBodyHeight)

function parseLoadingHeight(value: McDataTableLoadingHeight | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.max(1, value) : null
  if (!value) return null
  const match = value.trim().match(/^(\d+(?:\.\d+)?)\s*(px|l)$/i)
  if (!match) return null
  const amount = Number(match[1])
  return match[2].toLowerCase() === 'l' ? Math.max(1, Math.trunc(amount)) * dataRowHeight : Math.max(1, amount)
}
const explicitLoadingHeight = computed(() => parseLoadingHeight(props.loadingHeight))
const resolvedLoadingHeight = computed(
  () =>
    explicitLoadingHeight.value ??
    (props.loadingAutoHeight ? measuredBodyHeight.value : null) ??
    localOptions.value.itemsPerPage * dataRowHeight,
)
const tableStyle = computed<Record<string, string>>(() => ({
  '--mc-data-table-loading-height': `${resolvedLoadingHeight.value}px`,
}))
const pageSizeOptions = computed(() =>
  [
    ...new Set(
      [localOptions.value.itemsPerPage, ...props.itemsPerPageOptions]
        .filter((value) => Number.isFinite(value))
        .map((value) => Math.max(1, Math.trunc(value))),
    ),
  ].sort((left, right) => left - right),
)
const allDisplayedSelected = computed(
  () =>
    displayed.value.length > 0 &&
    displayed.value.every((item) => props.modelValue.some((value) => Object.is(value, keyOf(item)))),
)
const someDisplayedSelected = computed(
  () =>
    displayed.value.length > 0 &&
    displayed.value.some((item) => props.modelValue.some((value) => Object.is(value, keyOf(item)))),
)

function updateOptions(patch: Partial<McDataTableOptions>) {
  const next = normalizeOptions({ ...localOptions.value, ...patch })
  localOptions.value = next
  emit('update:options', next)
}
function updatePage(value: number) {
  updateOptions({ page: value })
}
function updateItemsPerPage(value: number) {
  if (!Number.isFinite(value) || value < 1) return
  updateOptions({ itemsPerPage: value, page: 1 })
}
function toggleSort(header: McDataTableHeader) {
  if (header.sortable === false) return
  const current = localOptions.value.sortBy.find((sort) => sort.key === header.key)
  const next = props.multiSort ? localOptions.value.sortBy.filter((sort) => sort.key !== header.key) : []
  if (!current) next.push({ key: header.key, order: 'asc' })
  else if (current.order === 'asc') next.push({ key: header.key, order: 'desc' })
  updateOptions({ sortBy: next })
}
function updateSelection(value: unknown[]) {
  emit('update:modelValue', value)
  emit('change', value)
}
function toggle(item: McDataTableItem, value?: boolean) {
  const key = keyOf(item)
  const selected = props.modelValue.some((current) => Object.is(current, key))
  const shouldSelect = typeof value === 'boolean' ? value : !selected

  updateSelection(
    shouldSelect
      ? selected
        ? props.modelValue
        : [...props.modelValue, key]
      : props.modelValue.filter((current) => !Object.is(current, key)),
  )
}
function sameKey(left: unknown, right: unknown) {
  return Object.is(left, right)
}
function mergeKeys(current: unknown[], extra: unknown[]) {
  const next = [...current]
  for (const key of extra) {
    if (!next.some((item) => sameKey(item, key))) next.push(key)
  }
  return next
}
function toggleAll(value: boolean) {
  const keys = displayed.value.map(keyOf)
  updateSelection(
    value
      ? mergeKeys(props.modelValue, keys)
      : props.modelValue.filter((current) => !keys.some((key) => sameKey(key, current))),
  )
}
watch(pageCount, (count) => {
  if (localOptions.value.page > count) updateOptions({ page: count })
})
</script>

<template>
  <div ref="root" class="mc-data-table" :aria-busy="loading || undefined" :style="tableStyle">
    <mc-table hover>
      <template #header
        ><tr>
          <th v-if="showSelect" class="mc-data-table__select">
            <McFormIsolation>
              <McCheckbox
                :model-value="allDisplayedSelected"
                :indeterminate="someDisplayedSelected && !allDisplayedSelected"
                :aria-label="locale.t('selectAll')"
                @update:model-value="toggleAll"
              />
            </McFormIsolation>
          </th>
          <th
            v-for="header in headers"
            :key="header.key"
            :class="`mc-data-table__cell--${header.align || 'start'}`"
            :style="{ width: typeof header.width === 'number' ? `${header.width}px` : header.width }"
            :aria-sort="
              localOptions.sortBy.find((sort) => sort.key === header.key)?.order === 'asc'
                ? 'ascending'
                : localOptions.sortBy.find((sort) => sort.key === header.key)?.order === 'desc'
                  ? 'descending'
                  : undefined
            "
          >
            <button
              v-if="header.sortable !== false"
              type="button"
              class="mc-data-table__sort"
              @click="toggleSort(header)"
            >
              {{ header.title
              }}<span aria-hidden="true">{{
                localOptions.sortBy.find((sort) => sort.key === header.key)?.order === 'asc'
                  ? '▲'
                  : localOptions.sortBy.find((sort) => sort.key === header.key)?.order === 'desc'
                    ? '▼'
                    : '◆'
              }}</span>
            </button>
            <span v-else>{{ header.title }}</span>
          </th>
        </tr></template
      >
      <template #body>
        <tr v-if="loading" class="mc-data-table__state-row">
          <td
            :colspan="headers.length + (showSelect ? 1 : 0)"
            class="mc-data-table__state mc-data-table__state--loading"
          >
            <div class="mc-data-table__state-content" role="status">
              <slot name="loading"><mc-spinner :size="28" />{{ locale.t('loading') }}</slot>
            </div>
          </td>
        </tr>
        <tr v-else-if="!displayed.length" class="mc-data-table__state-row">
          <td :colspan="headers.length + (showSelect ? 1 : 0)" class="mc-data-table__state mc-data-table__state--empty">
            <div class="mc-data-table__state-content" role="status">
              <slot name="no-data">
                <span class="mc-data-table__empty-icon" aria-hidden="true" />
                <strong>{{ noDataText || locale.t('noData') }}</strong>
              </slot>
            </div>
          </td>
        </tr>
        <tr v-for="(item, index) in displayed" v-else :key="String(keyOf(item))" class="mc-data-table__row">
          <td v-if="showSelect" class="mc-data-table__select">
            <McFormIsolation>
              <McCheckbox
                :model-value="modelValue.some((value) => Object.is(value, keyOf(item)))"
                :aria-label="locale.t('selectRow', { row: rowLabel(item, index) })"
                @update:model-value="(selected) => toggle(item, selected)"
              />
            </McFormIsolation>
          </td>
          <td v-for="header in headers" :key="header.key" :class="`mc-data-table__cell--${header.align || 'start'}`">
            <component
              :is="slots[`item.${header.key}`]"
              v-if="slots[`item.${header.key}`]"
              :item="item"
              :value="item[header.key]"
              :index="index"
            />
            <template v-else>{{ item[header.key] }}</template>
          </td>
        </tr>
      </template>
    </mc-table>
    <div class="mc-data-table__footer">
      <label class="mc-data-table__page-size">
        <span>{{ locale.t('itemsPerPage') }}</span>
        <span class="mc-data-table__page-size-control">
          <McFormIsolation>
            <McSelect
              :model-value="localOptions.itemsPerPage"
              :options="pageSizeOptions.map((value) => ({ title: String(value), value }))"
              :aria-label="locale.t('itemsPerPage')"
              @update:model-value="updateItemsPerPage(Number($event))"
            />
          </McFormIsolation>
        </span>
      </label>
      <mc-pagination :model-value="localOptions.page" :length="pageCount" @update:model-value="updatePage" />
    </div>
  </div>
</template>
