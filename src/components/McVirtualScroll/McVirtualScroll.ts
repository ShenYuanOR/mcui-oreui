import { withMcDefaults } from '../../framework/defaults'
import component from './McVirtualScroll.vue'

/** Absent props fall back to the nearest injected McUI Defaults. */
const mcComponent: typeof component = /* @__PURE__ */ withMcDefaults(component)

export default mcComponent
