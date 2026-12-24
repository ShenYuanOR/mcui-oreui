import { defineComponent, provide } from 'vue'
import { mcFormKey, type McFormInstance } from '../../framework/form'

/**
 * Internal controls (e.g. McDataTable selection checkboxes and page-size select) are not user form
 * fields. Rendering them inside this boundary keeps them from registering with an ancestor McForm,
 * so form.reset()/validate() never touch table state. User slot content is not wrapped.
 */
export const McFormIsolation = defineComponent({
  name: 'McFormIsolation',
  setup(_, { slots }) {
    provide(mcFormKey, null as unknown as McFormInstance)
    return () => slots.default?.()
  },
})
