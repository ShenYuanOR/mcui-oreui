<script setup lang="ts">
import '../../styles/component-core.css'
import './style.css'
import { onBeforeUnmount, ref, useAttrs, useId, useSlots, watch } from 'vue'
import type { McOverlayLocation } from '../../framework/overlay'
import McOverlay from '../McOverlay'

const props = withDefaults(
  defineProps<{
    content?: string
    placement?: 'top' | 'bottom' | 'left' | 'right'
    location?: McOverlayLocation
    disabled?: boolean
    delay?: number
    teleport?: string | HTMLElement | false
  }>(),
  { placement: 'top', location: undefined, disabled: false, delay: 0, teleport: 'body' },
)
defineOptions({ inheritAttrs: false })
const attrs = useAttrs()
const visible = ref(false)
const id = useId()
const slots = useSlots()
let timer = 0
let hideTimer = 0
// Keeps the pointer able to travel from the trigger onto the tooltip without it disappearing (WCAG 1.4.13).
const HIDE_GRACE_MS = 120
const focusableSelector =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),[contenteditable="true"]'
let describedElement: HTMLElement | null = null

function describedControl(event: Event): HTMLElement | undefined {
  const trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  if (!trigger) return undefined
  // The description belongs on the element that actually receives focus, not on the wrapper span.
  if (event.type === 'focusin' && event.target instanceof HTMLElement && trigger.contains(event.target)) {
    return event.target
  }
  return trigger.querySelector<HTMLElement>(focusableSelector) ?? trigger
}
function unlinkDescription() {
  if (!describedElement) return
  const tokens = (describedElement.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter((token) => token && token !== id)
  if (tokens.length) describedElement.setAttribute('aria-describedby', tokens.join(' '))
  else describedElement.removeAttribute('aria-describedby')
  describedElement = null
}
function linkDescription(element: HTMLElement | undefined) {
  if (describedElement === element) return
  unlinkDescription()
  if (!element) return
  const tokens = (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
  if (!tokens.includes(id)) tokens.push(id)
  element.setAttribute('aria-describedby', tokens.join(' '))
  describedElement = element
}
function clearTimers() {
  if (typeof window === 'undefined') return
  window.clearTimeout(timer)
  window.clearTimeout(hideTimer)
}
function show(event: Event, open: (source?: Event | HTMLElement) => void) {
  if (props.disabled || (!props.content && !slots.content)) return
  const target = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  const control = describedControl(event)
  if (typeof window === 'undefined') {
    visible.value = true
    open(target)
    return
  }
  clearTimers()
  if (visible.value) {
    linkDescription(control)
    return
  }
  timer = window.setTimeout(() => {
    visible.value = true
    linkDescription(control)
    open(target)
  }, props.delay)
}
function hide() {
  clearTimers()
  visible.value = false
  unlinkDescription()
}
function scheduleHide() {
  if (typeof window === 'undefined') return hide()
  window.clearTimeout(timer)
  window.clearTimeout(hideTimer)
  if (!visible.value) return
  hideTimer = window.setTimeout(hide, HIDE_GRACE_MS)
}
function cancelHide() {
  if (typeof window !== 'undefined') window.clearTimeout(hideTimer)
}
function onFocusout(event: FocusEvent) {
  const trigger = event.currentTarget
  if (trigger instanceof Node && event.relatedTarget instanceof Node && trigger.contains(event.relatedTarget)) return
  hide()
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') hide()
}
function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'touch' || event.pointerType === 'pen') hide()
}
watch(visible, (value) => {
  if (!value) unlinkDescription()
})
onBeforeUnmount(() => {
  clearTimers()
  unlinkDescription()
})
</script>

<template>
  <mc-overlay
    v-model="visible"
    :teleport="teleport"
    location-strategy="connected"
    :location="location || ({ left: 'start', right: 'end', top: 'top', bottom: 'bottom' } as const)[placement]"
    :offset="8"
    :scrim="false"
    :close-on-overlay="false"
    :close-on-escape="false"
    scroll-strategy="reposition"
    focus-strategy="none"
    transition="mc-tooltip-transition"
  >
    <template #activator="{ open }">
      <span
        v-bind="attrs"
        class="mc-tooltip mc-tooltip__trigger"
        @mouseenter="show($event, open)"
        @mouseleave="scheduleHide"
        @focusin="show($event, open)"
        @focusout="onFocusout"
        @keydown="onKeydown"
        @pointerdown="onPointerDown"
        ><slot
      /></span>
    </template>
    <div :id="id" class="mc-tooltip__content" role="tooltip" @mouseenter="cancelHide" @mouseleave="scheduleHide">
      <slot name="content">{{ content }}</slot>
    </div>
  </mc-overlay>
</template>
