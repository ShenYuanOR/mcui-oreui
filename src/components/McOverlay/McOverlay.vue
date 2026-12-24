<script setup lang="ts">
import '../../styles/component-core.css'
import './style.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { calculateConnectedPosition, useMcOverlay, type McOverlayLocation } from '../../framework/overlay'
import { useMcLocale } from '../../framework/locale'
import { useMcTheme } from '../../framework/theme'
import { useMcRoutedAttrs } from '../../utils/attrs'

const props = withDefaults(
  defineProps<{
    modelValue?: boolean
    teleport?: string | HTMLElement | false
    locationStrategy?: 'static' | 'connected'
    location?: McOverlayLocation
    offset?: number | [number, number]
    boundaryPadding?: number
    matchWidth?: boolean
    scrollStrategy?: 'block' | 'close' | 'reposition' | 'none'
    focusStrategy?: 'trap' | 'restore' | 'none'
    closeOnOverlay?: boolean
    closeOnEscape?: boolean
    persistent?: boolean
    scrim?: boolean | string
    transition?: string
  }>(),
  {
    modelValue: false,
    teleport: 'body',
    locationStrategy: 'static',
    location: 'bottom start',
    offset: 0,
    boundaryPadding: 8,
    matchWidth: false,
    scrollStrategy: 'block',
    focusStrategy: 'trap',
    closeOnOverlay: true,
    closeOnEscape: true,
    persistent: false,
    scrim: true,
    transition: 'mc-overlay-fade',
  },
)
const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void
  (event: 'open'): void
  (event: 'close'): void
  (event: 'afterEnter'): void
}>()
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useMcRoutedAttrs()

const overlay = useMcOverlay()
const locale = useMcLocale()
const theme = useMcTheme()
const content = ref<HTMLElement | null>(null)
const activator = ref<HTMLElement | null>(null)
const entryId = ref<symbol | null>(null)
const zIndex = ref(2000)
const position = ref({ top: 0, left: 0, location: props.location })
const positioned = ref(false)
const teleportReady = ref(false)
const teleportDisabled = computed(() => props.teleport === false || !teleportReady.value)
const teleportTarget = computed(() => (props.teleport === false ? 'body' : props.teleport))
const connected = computed(() => props.locationStrategy === 'connected')
const focusableSelector =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
let resizeObserver: ResizeObserver | undefined
let frame = 0
let scrollTargets: EventTarget[] = []
let mounted = false
let openGeneration = 0
let restoreFocus = true
let previousFocus: HTMLElement | null = null

function capturePreviousFocus() {
  if (typeof document === 'undefined') return
  const active = document.activeElement
  previousFocus = active instanceof HTMLElement && active !== document.body ? active : null
}
function focusReturnTarget(): HTMLElement | null {
  // v-model opens have no activator; fall back to whatever held focus before opening.
  if (previousFocus?.isConnected && !content.value?.contains(previousFocus)) return previousFocus
  return activator.value
}

function getScrollParents(element: HTMLElement | null): EventTarget[] {
  if (typeof window === 'undefined') return []
  const targets: EventTarget[] = [window]
  let parent = element?.parentElement
  while (parent) {
    const style = window.getComputedStyle(parent)
    if (/(auto|scroll|overlay)/.test(`${style.overflow}${style.overflowX}${style.overflowY}`)) targets.push(parent)
    parent = parent.parentElement
  }
  return targets
}
function updatePosition() {
  if (!connected.value || !activator.value || !content.value || typeof window === 'undefined') return
  const rect = activator.value.getBoundingClientRect()
  const contentRect = content.value.getBoundingClientRect()
  position.value = calculateConnectedPosition({
    activator: rect,
    content: { width: contentRect.width, height: contentRect.height },
    viewport: { width: window.innerWidth, height: window.innerHeight },
    location: props.location,
    offset: props.offset,
    padding: props.boundaryPadding,
    rtl: locale.isRtl.value,
  })
  positioned.value = true
}
function schedulePosition() {
  if (typeof window === 'undefined') return
  window.cancelAnimationFrame(frame)
  frame = window.requestAnimationFrame(updatePosition)
}
function isFocusableCandidate(element: HTMLElement, root: HTMLElement) {
  if (element.closest('[hidden],[inert],fieldset[disabled]')) return false
  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility({ visibilityProperty: true })
  }
  // Fallback for environments without checkVisibility(): skip display:none / visibility:hidden subtrees.
  for (let node: HTMLElement | null = element; node && node !== root.parentElement; node = node.parentElement) {
    const style = window.getComputedStyle(node)
    if (style.display === 'none') return false
    if (node === element && (style.visibility === 'hidden' || style.visibility === 'collapse')) return false
  }
  return true
}
function focusableElements(root: HTMLElement, selector = focusableSelector) {
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((element) =>
    isFocusableCandidate(element, root),
  )
}
function focusInitial() {
  if (props.focusStrategy !== 'trap' || !content.value) return
  const candidates = focusableElements(content.value, `[autofocus],${focusableSelector}`)
  const first = candidates.find((element) => element.hasAttribute('autofocus')) ?? candidates[0]
  ;(first ?? content.value).focus({ preventScroll: true })
}
function close() {
  if (!props.persistent) emit('update:modelValue', false)
}
function toggle(event?: Event) {
  if (event?.currentTarget instanceof HTMLElement) activator.value = event.currentTarget
  emit('update:modelValue', !props.modelValue)
}
function openFrom(source?: Event | HTMLElement) {
  const element = source instanceof HTMLElement ? source : source?.currentTarget
  if (element instanceof HTMLElement) activator.value = element
  emit('update:modelValue', true)
}
function onBackdrop(event: MouseEvent) {
  if (!connected.value && event.target === event.currentTarget && props.closeOnOverlay) close()
}
function onOutside(event: Event) {
  if (!connected.value || !props.closeOnOverlay) return
  const target = event.target as Node
  if (!content.value?.contains(target) && !activator.value?.contains(target)) close()
}
function onKeydown(event: KeyboardEvent) {
  if (!props.modelValue || !entryId.value || !overlay.isTop(entryId.value)) return
  if (event.key === 'Escape' && props.closeOnEscape) {
    event.preventDefault()
    close()
    return
  }
  if (event.key !== 'Tab' || props.focusStrategy !== 'trap' || !content.value) return
  const focusable = focusableElements(content.value)
  if (!focusable.length) {
    event.preventDefault()
    content.value.focus()
    return
  }
  const first = focusable[0]
  const last = focusable.at(-1)!
  const active = document.activeElement
  if (!content.value.contains(active)) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
    return
  }
  if (event.shiftKey && (active === first || active === content.value)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}
function onScroll() {
  if (props.scrollStrategy === 'close') close()
  else if (props.scrollStrategy === 'reposition') schedulePosition()
}
function addPositionListeners() {
  if (!connected.value || typeof document === 'undefined') return
  removePositionListeners()
  scrollTargets = getScrollParents(activator.value)
  for (const target of scrollTargets) target.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', schedulePosition, { passive: true })
  document.addEventListener('pointerdown', onOutside)
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(schedulePosition)
    if (activator.value) resizeObserver.observe(activator.value)
    if (content.value) resizeObserver.observe(content.value)
  }
}
function removePositionListeners() {
  for (const target of scrollTargets) target.removeEventListener('scroll', onScroll)
  scrollTargets = []
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', schedulePosition)
    window.cancelAnimationFrame(frame)
  }
  if (typeof document !== 'undefined') document.removeEventListener('pointerdown', onOutside)
  resizeObserver?.disconnect()
  resizeObserver = undefined
}

async function activateOpen(generation: number) {
  if (!mounted || generation !== openGeneration || !props.modelValue || !entryId.value) return
  if (props.scrollStrategy === 'block') overlay.lockScroll()
  if (typeof document !== 'undefined') document.addEventListener('keydown', onKeydown)
  await nextTick()
  await nextTick()
  if (generation !== openGeneration || !mounted || !props.modelValue) return
  updatePosition()
  addPositionListeners()
  focusInitial()
  emit('afterEnter')
}

function deactivateOpen(options: { restore?: boolean } = {}) {
  const shouldRestore = options.restore ?? restoreFocus
  restoreFocus = true
  if (entryId.value) overlay.unregister(entryId.value)
  entryId.value = null
  if (mounted) {
    if (props.scrollStrategy === 'block') overlay.unlockScroll()
    if (typeof document !== 'undefined') document.removeEventListener('keydown', onKeydown)
    removePositionListeners()
    if (shouldRestore && props.focusStrategy !== 'none') focusReturnTarget()?.focus({ preventScroll: true })
    previousFocus = null
  } else if (typeof document !== 'undefined') {
    document.removeEventListener('keydown', onKeydown)
    removePositionListeners()
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      capturePreviousFocus()
      const generation = ++openGeneration
      const entry = overlay.register(close)
      entryId.value = entry.id
      zIndex.value = entry.zIndex
      positioned.value = !connected.value
      emit('open')
      if (!mounted) return
      await activateOpen(generation)
    } else if (entryId.value) {
      openGeneration += 1
      deactivateOpen()
      emit('close')
    }
  },
  { immediate: true },
)
watch([() => props.location, () => props.offset, () => props.boundaryPadding], schedulePosition, { deep: true })
onMounted(async () => {
  mounted = true
  teleportReady.value = true
  overlay.mount()
  if (!entryId.value) return
  zIndex.value = overlay.stack.find((entry) => entry.id === entryId.value)?.zIndex ?? zIndex.value
  await activateOpen(openGeneration)
})
onBeforeUnmount(() => {
  openGeneration += 1
  const wasRegistered = Boolean(entryId.value)
  if (wasRegistered) deactivateOpen({ restore: false })
  else {
    if (typeof document !== 'undefined') document.removeEventListener('keydown', onKeydown)
    removePositionListeners()
  }
  overlay.unmount()
  mounted = false
})
const activatorProps = computed(() => ({
  'aria-expanded': String(props.modelValue),
  'aria-haspopup': connected.value ? 'menu' : 'dialog',
  onClick: toggle,
}))
const contentStyle = computed(() =>
  connected.value
    ? {
        top: `${position.value.top}px`,
        left: `${position.value.left}px`,
        minWidth:
          props.matchWidth && activator.value ? `${activator.value.getBoundingClientRect().width}px` : undefined,
        visibility: positioned.value ? undefined : ('hidden' as const),
      }
    : undefined,
)
function closeWithoutRestore() {
  restoreFocus = false
  close()
}
defineExpose({ content, activator, updatePosition, close, closeWithoutRestore, open: openFrom, toggle })
</script>

<template>
  <slot name="activator" :props="activatorProps" :is-active="modelValue" :toggle="toggle" :open="openFrom" />
  <Teleport :to="teleportTarget" :disabled="teleportDisabled">
    <Transition :name="transition">
      <div
        v-if="modelValue"
        v-bind="rootAttrs"
        class="mc-overlay"
        :class="[theme.classes.value, { 'mc-overlay--connected': connected, 'mc-overlay--scrim': scrim }]"
        :style="[theme.styles.value, { zIndex, background: typeof scrim === 'string' ? scrim : undefined }]"
        :dir="locale.dir.value"
        @mousedown="onBackdrop"
      >
        <div
          v-bind="controlAttrs"
          ref="content"
          class="mc-overlay__content"
          :data-location="position.location"
          :style="contentStyle"
          tabindex="-1"
        >
          <slot :close="close" :update-location="updatePosition" />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
