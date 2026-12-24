<script setup lang="ts">
import '../../styles/component-core.css'
import './style.css'
import { computed, h, useAttrs, type FunctionalComponent } from 'vue'
import { useSound } from '../../composables/useSound'
import McIcon from '../McIcon'
import McTooltip from '../McTooltip'

const { playSoundType } = useSound()

export type McButtonVariant = 'normal' | 'primary' | 'error' | 'plain'
export type McButtonSize = 'extra_small' | 'small' | 'middle' | 'large'
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    variant?: McButtonVariant
    size?: McButtonSize
    disabled?: boolean
    loading?: boolean
    icon?: string
    tip?: string
    color?: string
    type?: 'button' | 'submit' | 'reset'
  }>(),
  { variant: 'normal', size: 'middle', disabled: false, loading: false, type: 'button' },
)
const emit = defineEmits<{ (event: 'click', value: MouseEvent): void }>()
const attrs = useAttrs()
// Only wrap in a Tooltip (and its Overlay) when there is a tip, so class/style always reach the real <button>.
// Returning the single <button> vnode (not a fragment) keeps `$el` pointing at the button.
const TipWrapper: FunctionalComponent<{ tip?: string }> = (wrapperProps, { slots }) =>
  wrapperProps.tip ? h(McTooltip, { content: wrapperProps.tip }, slots) : slots.default?.()[0]
TipWrapper.props = ['tip']
const variant = computed(() => props.variant)
const size = computed(() => props.size)
const isDisabled = computed(() => props.disabled)
const isLoading = computed(() => props.loading)

function click(event: MouseEvent) {
  if (isDisabled.value || isLoading.value) return
  playSoundType(variant.value)
  emit('click', event)
}
</script>

<template>
  <tip-wrapper :tip="tip">
    <button
      v-bind="attrs"
      class="mc-button"
      :class="[
        `mc-button--${variant}`,
        `mc-button--${size}`,
        { 'mc-button--loading': isLoading, 'mc-button--custom': color },
      ]"
      :style="color ? { '--mc-button-color': color } : undefined"
      :type="type"
      :disabled="isDisabled || isLoading"
      :aria-busy="isLoading || undefined"
      @click="click"
    >
      <span class="mc-button__content">
        <mc-icon v-if="icon" :name="icon" class="mc-button__icon" />
        <span v-if="isLoading" class="mc-button__spinner" aria-hidden="true" />
        <slot />
      </span>
    </button>
  </tip-wrapper>
</template>
