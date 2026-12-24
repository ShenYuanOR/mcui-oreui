import { computed, onBeforeUnmount, onMounted, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

/** Returns a pixel number for `number`, `"40"` or `"40px"`; any other CSS length (rem, vh, %, calc…) yields null. */
export function parsePixelSize(value: number | string | undefined | null): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  const match = value.trim().match(/^(-?(?:\d+(?:\.\d*)?|\.\d+))(px)?$/i)
  return match ? Number(match[1]) : null
}

/** Converts a number to a CSS length and keeps string lengths (rem, vh…) untouched. */
export function toCssSize(value: number | string | undefined): string | undefined {
  return typeof value === 'number' ? `${value}px` : value
}

/**
 * Resolves a CSS length to pixels. Pixel values are used directly; other units are measured from the
 * rendered element (with ResizeObserver updates) instead of being misread by parseFloat as pixels.
 */
export function useResolvedPixelSize(
  value: MaybeRefOrGetter<number | string | undefined>,
  element: Ref<HTMLElement | null | undefined>,
  axis: 'height' | 'width' = 'height',
  measure: (element: HTMLElement) => number = (target) => target.getBoundingClientRect()[axis],
) {
  const parsed = computed(() => parsePixelSize(toValue(value)))
  const measured = ref(0)
  let observer: ResizeObserver | undefined

  function update() {
    if (parsed.value !== null || !element.value) return
    measured.value = measure(element.value)
  }
  function observe() {
    observer?.disconnect()
    observer = undefined
    if (parsed.value !== null || !element.value) return
    update()
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(update)
      observer.observe(element.value)
    }
  }

  onMounted(() => {
    observe()
    watch([() => toValue(value), element], observe, { flush: 'post' })
  })
  onBeforeUnmount(() => observer?.disconnect())

  return computed(() => parsed.value ?? measured.value)
}
