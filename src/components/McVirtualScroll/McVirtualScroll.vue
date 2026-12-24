<script setup lang="ts">
import '../../styles/component-core.css'
import './style.css'
import { computed, ref } from 'vue'
import { toCssSize, useResolvedPixelSize } from '../../utils/size'
const props = withDefaults(
  defineProps<{
    items: unknown[]
    itemHeight: number
    height: number | string
    overscan?: number
    itemKey?: string | ((item: unknown, index: number) => unknown)
  }>(),
  { overscan: 4, itemKey: '' },
)
const scrollTop = ref(0)
const root = ref<HTMLElement | null>(null)
// Non-pixel heights ("20rem", "50vh", "100%") use the measured viewport height for the visible window.
const numericHeight = useResolvedPixelSize(
  () => props.height,
  root,
  'height',
  (element) => element.clientHeight,
)
const resolvedItemHeight = computed(() =>
  Number.isFinite(props.itemHeight) && props.itemHeight > 0 ? props.itemHeight : 1,
)
const start = computed(() => Math.max(0, Math.floor(scrollTop.value / resolvedItemHeight.value) - props.overscan))
const count = computed(() => Math.ceil(numericHeight.value / resolvedItemHeight.value) + props.overscan * 2)
const end = computed(() => Math.min(props.items.length, start.value + count.value))
const visible = computed(() => props.items.slice(start.value, end.value))
const keyOf = (item: unknown, index: number) =>
  typeof props.itemKey === 'function'
    ? props.itemKey(item, index)
    : props.itemKey && typeof item === 'object' && item !== null
      ? (item as Record<string, unknown>)[props.itemKey]
      : index
function onScroll(event: Event) {
  scrollTop.value = (event.currentTarget as HTMLElement).scrollTop
}
defineExpose({ start, end, scrollTop })
</script>

<template>
  <div ref="root" class="mc-virtual-scroll" role="list" :style="{ height: toCssSize(height) }" @scroll="onScroll">
    <div class="mc-virtual-scroll__spacer" :style="{ height: `${items.length * resolvedItemHeight}px` }">
      <div class="mc-virtual-scroll__window" :style="{ transform: `translateY(${start * resolvedItemHeight}px)` }">
        <div
          v-for="(item, localIndex) in visible"
          :key="String(keyOf(item, start + localIndex))"
          class="mc-virtual-scroll__item"
          role="listitem"
          :style="{ height: `${resolvedItemHeight}px` }"
        >
          <slot :item="item" :index="start + localIndex" />
        </div>
      </div>
    </div>
  </div>
</template>
