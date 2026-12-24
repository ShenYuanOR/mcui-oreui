# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.0.2] - 2026-12-24

### Added

- 新增只装服务的插件入口 `mcui-oreui/core`：`createMcUI({ components })` 只注册传入的组件；`mcui-oreui` 的 `createMcUI()` 继续作为全量注册入口。`check:size` 为只装服务、只装服务加 Button 和全量插件三种 fixture 设置 gzip 预算。
- 主题定义新增 `colorScheme`，默认仍为 `'only light'`；`tokens.css` 改为 `color-scheme: var(--mc-color-scheme, only light)`。

### Changed

- 默认调色板、字体栈与 `color-scheme` 统一由 `scripts/theme-tokens.json` 生成 JS 主题、`tokens.css` 与 Utilities 回退值。原先两份对不上的值以 `<mc-app>` 实际内联写入的 JS 主题为准：`--mc-text-inverse` 为 `#3c3c3c`，`--mc-scrim` 为 `rgba(0, 0, 0, 0.62)`。
- 插件不再额外注册 kebab-case 组件名；Vue 会把 `<mc-button>` 解析到 `McButton`。
- `registerMcIcons()` / `getMcIcon()` / `hasMcIcon()` 去掉“最后安装的 App”全局指针。组件外调用写入进程级注册表，所有插件实例都会读到，所以 `app.use()` 之前注册的图标不再丢失；新增可选的实例参数，SSR 按请求注册时传 `mcui.services.icons`。
- 弹层锁定滚动时按滚动条宽度补偿 `html` 的 `padding-inline-end`，页面不再横向跳动。
- PR CI 增加 Firefox / WebKit 浏览器测试和 Node 22 / 24 兼容任务；`dev` 上只改文档的推送不再发布 `next` 预发布版本。
- Defaults 改为组件在解析 Props 时从 `inject()` 合并：`McApp` / `McDefaultsProvider` 不再改写或克隆插槽 VNode，避免 SSR 水合失败；默认值可以穿透用户自己的页面组件。

### Removed

- 移除随包分发的 Minecraft Ten / Seven / Five 字体文件。字体元数据写明 `(c) 2015-2020 Mojang AB. All rights reserved.`，不能以 MIT 再分发。`styles/fonts.css` 改为只声明 `local()` 来源，使用方需自备字体文件。

### Fixed

- Boolean Prop 只有在没传时才取 Defaults，显式 `false` 不再被默认值覆盖；`McDefaultsProvider` 的 `defaults` 更新会同步到已挂载的后代。
- Locale `messages` 按语言、按键深合并，只覆盖一个键不再让整包回退到英文；`McLocaleProvider` 的 `messages` 响应更新，未传 `locale` 的子 Provider 跟随父级之后的语言切换，`McThemeProvider` 跟随父级之后的主题变化。
- `McDataTable` 放在 `McForm` 中时，`form.reset()` 不再把每页条数改成 1，也不再清空行勾选。
- `McDialog` / `McDrawer` 通过 `v-model` 打开后关闭，焦点回到打开前聚焦的元素。
- 表单 `reset()` 后的第一次真实输入仍会触发校验。
- `McAppbar` / `McVirtualScroll` 的 `rem`、`vh` 等非 px 高度按实际渲染高度测量，不再被 `parseFloat` 当作 px。
- `McButtonTabs` 的值为 `0` 时不再错选第一个可用项。
- `McButton` 没有 `tip` 时只渲染原生 `<button>`，不再包 Tooltip / Overlay；`class`、`style` 和 `data-*` 落在按钮上（`McButtonTabs`、`McConfirm` 内部改为显式包裹元素，视觉不变）。
- `McAutocomplete` 清空输入框后失焦会清除已选值，不再把旧值恢复回来。
- `McList` 未设置 `mode` 时不再使用漫游 tabindex、不再在点击时发出 `update:modelValue`、不再播放音效；`interactive: false` 的项不可点击、不可聚焦；4px 内边距写入组件样式，不再依赖未引入的 `utilities.css`。
- `McNumberInput` 无法解析的文本失焦后保留并显示无效提示，不再静默变成 `null`；新增 PageUp / PageDown，步进对齐 `step` 网格。
- `McSlider` 只读时原生 range 不能拖动或用键盘改值；`McSelect` 展开后按 Tab 或失焦会关闭列表。
- `McSnackbar` 只在客户端挂载后计时，SSR 不再留下 `setTimeout`；悬停或聚焦时暂停计时；live region 常驻 DOM。
- `McSkinViewer` 的 `skin` 地址在写入样式前转义；自动旋转尊重 `prefers-reduced-motion`，且不再每帧修改响应式状态。
- Overlay 关闭后回收 z-index，长时间打开关闭不再一路递增；焦点陷阱跳过 `hidden`、`display: none`、`visibility: hidden` 和 `inert` 中的元素。
- 可访问性：`McCheckbox` 半选绑定原生 `indeterminate`；`McTooltip` 的 `aria-describedby` 挂到真正获焦的控件上，指针移到提示内容上不会立刻隐藏；`McDialog` 使用 `title` 插槽时也有 `aria-labelledby`；字段错误消息只用 `role="alert"`，不再同时带 `aria-live="polite"`；`McDataTable` 行勾选框按行内容命名（新增 `selectRow` 文案）；`McChip` 删除按钮使用 `remove` 文案。

### Tests

- 新增 Chromium 下的组件画廊 axe 检查，启用 `color-contrast`；仍未修复的对比度与可访问性问题在测试里逐条列出原因，新增违规或已修复未清理都会失败。

## [2.0.1] - 2026-09-15

### Changed

- 开发线基准从已发布的 `2.0.0` 推进到 `2.0.1`，供 `next` 预发布 `2.0.1-dev.<run>`。
- README 与快速开始恢复文档站入口：<https://shenyuanor.github.io/mcui-oreui/>。
- `McApp` / Defaults 注入在空配置时不再克隆整棵子树，且只改写 McUI 组件；避免文档站 SSR 水合崩溃后页面无响应。
- `McList` / `McTabs` 的 DOM 引用改为非响应式数组，避免渲染期写 `ref` 触发无限更新；`McTextarea` 的模板 `ref` 不再与 FormField 插槽同名。
- 私有运维文件（`AGENTS.md`、`CLAUDE.md`、`SESSION_STATE.md`、`.codex/`）不再被 Git 跟踪，CI 增加 `git ls-files` 守卫。
- 发布改为先打包并检查 tarball，再用 `npm publish <tgz> --ignore-scripts` 发布；认证切换到 npm Trusted Publishing，不再依赖长期 `NODE_AUTH_TOKEN`。版本已存在且源码变化时发布 job 失败并阻止文档部署。
- 关闭 JS sourcemap 输出，避免 npm 包引用未打包的 `.map` 文件；`engines.node` 放宽为 `>=20`。

## [2.0.0] - 2026-09-15

### Added

- App-scoped Theme, Defaults, Locale, Display, Icons, Sounds, Overlay, Form, and Pop services through `createMcUI()`.
- Sixty-nine public Vue 3 components with explicit component, composable, icon, sound, and style subpaths.
- `McAvatar` for image, icon, and text avatars, with size presets, variants, rounding, and image fallback.
- Vuetify-style Card compound components: `McCardItem`, `McCardTitle`, `McCardSubtitle`, `McCardText`, and `McCardActions`.
- SSR, hydration, accessibility, visual, interaction, consumer, size, and package-contract tests.

### Changed

- Component CSS now follows the component implementation and remains tree-shakeable.
- Built-in icons use validated structured SVG nodes instead of raw HTML strings.
- Utilities, fonts, sounds, and icon sets remain explicit opt-ins.
- `McDataTable` selection now uses `McCheckbox` (including indeterminate header state) and page size uses `McSelect`.
- Display SSR 默认宽度改为 `md`（960）。未传 `ssrWidth` 时，hydration 前按中等断点计算，不再把未知宽度当成超窄屏。
- `McApp` / Defaults 注入在空配置时不再克隆整棵子树，且只改写 McUI 组件；避免文档站 SSR 水合崩溃后页面无响应。
- `McList` / `McTabs` 的 DOM 引用改为非响应式数组，避免渲染期写 `ref` 触发无限更新；`McTextarea` 的模板 `ref` 不再与 FormField 插槽同名。
- `useMcForm()` 只返回当前 `McForm` 祖先；`createMcUI()` 不再向整棵应用 provide 全局 Form。
- `registerMcIcons()` / `getMcIcon()` 优先使用当前 App 安装的图标服务。
- `McThemeProvider` 的 `name` 变化会同步局部主题键，而不是只在创建时求值一次。
- `McCard` now delegates header, text, and action layout to its public child components; named slots remain as compound-component shorthand.
- `McButton` loading state now uses a circular spinner while preserving its existing size and stepped rotation.
- `McPanel` is now a full-width workspace layout with fixed header/footer rows and a stretchable, independently scrollable body.
- `McDataTable` now preserves its measured body height while loading, accepts fixed pixel or row-count loading heights, presents page size as a compact dropdown, and renders a dedicated empty state.
- `McMenu` now owns its vertical menu-item layout and interaction styles instead of relying on demo-only CSS.
- `McTooltip` custom multi-line slot content now renders inside one continuous tooltip surface.
- `McConfirm` now uses `McDialog` body and action sections directly, restores its documented `body` Teleport default, and shares the Dialog documentation page.
- `McDialog` title styles now resist host heading rules when rendered without Teleport.
- VitePress now presents Vue examples in collapsed source panels with automatic JS, HTML, and CSS tabs, normalized indentation, syntax highlighting, and copy support.
- Component API tables now use a full-width, horizontally scrollable layout and document every public parameter with its type, default, and purpose.
- Global documentation messaging now focuses on this Vue component library; upstream attribution remains in the dedicated README and comparison page instead of the homepage and footer.

### Fixed

- Overlay 快速开关不再把过期的滚动锁、焦点陷阱和定位监听套到已关闭的浮层上；Menu 用 Tab 关闭时不再把焦点抢回触发器。
- Snackbar / PopHost / Overlay 在客户端就绪前禁用 Teleport，避免 SSR 把内容挂到不存在的 `body`。
- 空数组 `errorMessages` 不再被当成错误；布尔必填只把 `true` 算已填。
- 异步校验与 `reset()` 竞态只采纳最后一次结果；挂载后捕获初值，reset 不再立刻重新校验。
- `McRadioGroup` 内的 `McRadio` 不再各自向 Form 注册；`McFileInput` 的类型错误进入 `rules` / `valid`。
- Autocomplete 失焦关闭不再打断选项点击；Select 空列表不再吞掉 Enter。
- List 任意项键盘与 roving tabindex；Tabs / Stepper 非法 `v-model` 不再伪装选中。
- VirtualScroll `itemHeight <= 0` 按 1px 处理；DataTable 对象选择键用 `Object.is` 比较。
- Tooltip 支持 Escape 与触摸关闭；Confirm 的 Escape / 遮罩关闭路径发出 `cancel`。
- Textarea `autoGrow` 跟随外部 `v-model`；SkinViewer 卸载后不再处理过期的 `Image.onload`。
- FileInput 在 `disabled` / `readonly` 时不进入拖放态。
- `McSkeleton` now treats unitless string dimensions from template attributes as pixels instead of collapsing to zero height.
- Form documentation demos now constrain fixed-width controls, use shrinkable action columns, and restore the validation example's page state, preventing overflow and Vue render warnings.
- `McFileInput` now uses a dedicated full-surface button while keeping the native file input out of the tab order, preserving whole-area activation without nested interactive controls.
- `McConfirm` now styles its own action wrapper instead of reaching into `McDialog`'s private selectors.

### Removed

- Unscoped `showPop`, `popState`, `playSound`, `playSoundType`, and `setSoundEnabled` root helpers.
- Legacy CSS, unused fonts and images, and the accidental `useTooltipFlip` subpath.
- `McPanel` `bordered` and `elevated` props; the Ore UI frame and section dividers are now its default layout appearance.

[Unreleased]: https://github.com/ShenYuanOR/mcui-oreui/compare/v2.0.2...HEAD
[2.0.2]: https://github.com/ShenYuanOR/mcui-oreui/compare/v2.0.1...v2.0.2
[2.0.1]: https://github.com/ShenYuanOR/mcui-oreui/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/ShenYuanOR/mcui-oreui/compare/v1.2.2...v2.0.0
