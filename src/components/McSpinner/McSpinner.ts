import { withMcDefaults } from '../../framework/defaults'
import component from './McSpinner.vue'

/** Absent props fall back to the nearest injected McUI Defaults. */
const mcComponent: typeof component = /* @__PURE__ */ withMcDefaults(component)

export default mcComponent
