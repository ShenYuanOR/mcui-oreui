<script setup lang="ts">
import '../../styles/component-core.css'
import { provide, watch } from 'vue'
import { createMcLocale, mcLocaleKey, useMcLocale } from '../../framework/locale'
import type { McLocaleOptions } from '../../framework/types'

const props = withDefaults(
  defineProps<{
    locale?: string
    fallback?: string
    messages?: McLocaleOptions['messages']
    rtl?: McLocaleOptions['rtl']
    tag?: string
  }>(),
  { tag: 'div' },
)
const parent = useMcLocale()
const value = createMcLocale(
  {
    locale: props.locale || parent.locale.value,
    fallback: props.fallback || parent.fallback,
    messages: props.messages,
    rtl: props.rtl,
  },
  parent,
)
provide(mcLocaleKey, value)
// Without an own locale the scope keeps following later parent locale switches.
watch(
  () => props.locale || parent.locale.value,
  (locale) => {
    value.setLocale(locale)
  },
)
watch(
  () => props.messages,
  (messages) => {
    for (const name of Object.keys(value.messages)) delete value.messages[name]
    if (messages) value.mergeMessages(messages)
  },
  { deep: true },
)
</script>

<template>
  <component :is="tag" class="mc-locale-provider" :dir="value.dir.value" :lang="value.locale.value"><slot /></component>
</template>
