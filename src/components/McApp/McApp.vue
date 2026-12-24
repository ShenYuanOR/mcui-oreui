<script lang="ts">
import '../../styles/component-core.css'
import './style.css'
import { defineComponent, h } from 'vue'
import { useMcLocale } from '../../framework/locale'
import { useMcTheme } from '../../framework/theme'

export default defineComponent({
  name: 'McApp',
  setup(_, { slots }) {
    const theme = useMcTheme()
    const locale = useMcLocale()
    return () =>
      h('div', { class: ['mc-app', ...theme.classes.value], style: theme.styles.value, dir: locale.dir.value }, slots)
  },
})
</script>
