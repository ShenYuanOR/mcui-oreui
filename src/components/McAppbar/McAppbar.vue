<script setup lang="ts">
import '../../styles/component-core.css'
import './style.css'
import { onBeforeUnmount, ref } from 'vue'
import { useMcLayout } from '../../framework/layout'
import { toCssSize, useResolvedPixelSize } from '../../utils/size'
const props = withDefaults(
  defineProps<{
    title?: string
    height?: number | string
    position?: 'top' | 'bottom'
    fixed?: boolean
    order?: number
  }>(),
  { height: 40, position: 'top', fixed: true, order: 0 },
)
const root = ref<HTMLElement | null>(null)
// "3rem" / "8vh" are measured from the rendered header instead of being read as 3px / 8px.
const numericHeight = useResolvedPixelSize(() => props.height, root)
const layout = useMcLayout()
const unregister = layout?.register({
  position: () => props.position,
  size: numericHeight,
  order: () => props.order,
  active: () => props.fixed,
})
onBeforeUnmount(() => unregister?.())
</script>

<template>
  <header
    ref="root"
    class="mc-appbar"
    :class="[`mc-appbar--${position}`, { 'mc-appbar--fixed': fixed }]"
    :style="{ height: toCssSize(height), order }"
  >
    <div class="mc-appbar__left">
      <span v-if="title" class="mc-appbar__title">{{ title }}</span
      ><slot name="left" />
    </div>
    <div class="mc-appbar__center"><slot /></div>
    <div class="mc-appbar__right"><slot name="right" /></div>
  </header>
</template>
