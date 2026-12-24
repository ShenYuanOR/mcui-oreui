<script setup lang="ts">
import '../../styles/component-core.css'
import './style.css'
import { computed, onBeforeUnmount, onMounted, ref, useAttrs, watch } from 'vue'
import { useMcLocale } from '../../framework/locale'
import { useMcTheme } from '../../framework/theme'

const props = withDefaults(
  defineProps<{
    modelValue?: boolean
    timeout?: number
    location?: 'top' | 'bottom'
    variant?: 'default' | 'success' | 'error' | 'warning' | 'info'
    teleport?: string | false
  }>(),
  { modelValue: false, timeout: 4000, location: 'bottom', variant: 'default', teleport: 'body' },
)
const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void
  (event: 'close'): void
}>()
defineOptions({ inheritAttrs: false })
const attrs = useAttrs()
const theme = useMcTheme()
const locale = useMcLocale()
const teleportReady = ref(false)
const teleportDisabled = computed(() => props.teleport === false || !teleportReady.value)
const teleportTarget = computed(() => props.teleport || 'body')
let timer: ReturnType<typeof setTimeout> | undefined
let mounted = false
let remaining = 0
let startedAt = 0
let hovered = false
let focused = false
function close() {
  stopTimer()
  emit('update:modelValue', false)
  emit('close')
}
function stopTimer() {
  if (timer) clearTimeout(timer)
  timer = undefined
}
function runTimer() {
  stopTimer()
  // Timers only exist in the browser after mount, so SSR never leaves a pending setTimeout behind.
  if (!mounted || !props.modelValue || props.timeout <= 0 || hovered || focused || remaining <= 0) return
  startedAt = Date.now()
  timer = setTimeout(close, remaining)
}
function restartTimer() {
  remaining = props.timeout
  runTimer()
}
/** Hover or focus inside the snackbar pauses the countdown; leaving resumes with the time that was left. */
function pause() {
  if (!timer) return
  remaining = Math.max(0, remaining - (Date.now() - startedAt))
  stopTimer()
}
function onMouseenter() {
  hovered = true
  pause()
}
function onMouseleave() {
  hovered = false
  runTimer()
}
function onFocusin() {
  focused = true
  pause()
}
function onFocusout(event: FocusEvent) {
  const root = event.currentTarget
  if (root instanceof Node && event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return
  focused = false
  runTimer()
}
watch(
  () => [props.modelValue, props.timeout] as const,
  ([value]) => {
    hovered = false
    focused = false
    if (value) restartTimer()
    else stopTimer()
  },
)
onMounted(() => {
  mounted = true
  teleportReady.value = true
  restartTimer()
})
onBeforeUnmount(() => {
  mounted = false
  stopTimer()
})
</script>

<template>
  <Teleport :to="teleportTarget" :disabled="teleportDisabled">
    <!-- The live region stays in the DOM while closed; only its content changes, so screen readers announce it. -->
    <div class="mc-snackbar-region" role="status" aria-live="polite" aria-atomic="true">
      <Transition name="mc-snackbar-transition">
        <div
          v-if="modelValue"
          v-bind="attrs"
          class="mc-snackbar"
          :class="[theme.classes.value, `mc-snackbar--${location}`, `mc-snackbar--${variant}`]"
          :style="theme.styles.value"
          :dir="locale.dir.value"
          @mouseenter="onMouseenter"
          @mouseleave="onMouseleave"
          @focusin="onFocusin"
          @focusout="onFocusout"
        >
          <div class="mc-snackbar__message"><slot /></div>
          <button v-if="$slots.action" type="button" class="mc-snackbar__action" @click="close">
            <slot name="action" />
          </button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
