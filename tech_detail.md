

- **本机环境**：
  - macOS 15.7、arm64、只装了 Xcode Command Line Tools。
  - Node v25.2.1（非 LTS 版本），pnpm 9.5.0。
  - **rustc 1.83.0，低于 tauri-plugin-sql 要求的 1.94**，需要先执行 `rustup update stable`，再加 `x86_64-apple-darwin` 编译目标，才能打通用包。
- **版本基线**（npm / crates.io 当前稳定版）：
  - tauri 2.13.0（crate），@tauri-apps/cli 与 api 2.13.0。
  - tauri-plugin-sql 2.6.0（crate 和 npm 两边一致），create-tauri-app 4.7.5。
  - vue 3.5.x、vite 8.x、@vitejs/plugin-vue 6.x、vue-tsc 3.x。
  - **TypeScript 固定为 `~6.0`**：这是 Tauri 官方 vue-ts 模板的版本。npm 最新的 7.x 是原生移植版，不确定 vue-tsc 是否兼容，所以不用。
  - zod 4.x、dayjs 1.11.x、lucide-vue-next 1.x、@fontsource-variable/geist 5.x。
  - vitest 5.x + happy-dom、@vue/test-utils 2.x、@playwright/test 1.65.x、@csstools/postcss-light-dark-function 3.x。
  - **路由和状态库按概览写的版本**：vue-router 用 `^4.6`，pinia 用 `^3.0`。npm 上已有 vue-router 5 和 pinia 4，文档里注明以后再评估升级，第一期不追新。
- **官方 vue-ts 模板自带 `@tauri-apps/plugin-opener`**：初始化时删掉，保证权限只开放数据库读写这一项。
- **数据库插件的权限**：`sql:default` 只包含 load、select、close 三项，写入需要额外加 `sql:allow-execute`，与概览第 8 节一致。

### 0. 文档说明

- 与 `tech_spec.md` 的对应关系，任务编号规则（`T<里程碑>.<序号>`），完成标准的通用要求。
- 列出相对概览的细化之处，后面实施时以本文档为准：
  1. 时间计算用 dayjs 的 `utc` 插件，固定按东八区（偏移 480 分钟）计算，不用 `timezone` 插件。中国没有夏令时，固定偏移就够了，也不依赖系统里的时区数据。
  2. 内存仓储增加可选的本地存储持久化，用于浏览器模式下测试「刷新后数据仍在」。
  3. 内容安全策略（CSP）中样式允许内联：Vite 开发模式会注入 `<style>`；脚本仍只允许本地加载。
  4. TypeScript 固定为 `~6.0`。

### 1. 环境准备

- 版本要求和检查命令：Node 24 LTS（加 `.nvmrc`，`engines` 写 `>=22`）、pnpm、Rust ≥ 1.94、两个 macOS 编译目标、Xcode CLT。
- 写明本机需要补的步骤：升级 rustup，切换到 Node LTS。
- Apple Developer Program 账号、Developer ID Application 证书，以及公证用的 App Store Connect API Key。

### 2. 版本基线表

列出每个依赖的版本，并写明锁定策略：提交 `pnpm-lock.yaml` 和 `Cargo.lock`，主版本升级要单独评审。

### 3. 仓库初始化（应用直接放在仓库根目录，与 `prototype/` 并列）

- 官方脚手架要求空目录，所以先生成到临时目录 `pnpm create tauri-app@4.7.5 --template vue-ts`，再把文件移到根目录。
- 删掉 plugin-opener，执行 `pnpm tauri add sql`，再在 Cargo 中开启 `sqlite` feature。
- 补齐目录骨架，与概览第 4 节一致：`domain/ data/ stores/ views/ components/ platform/ styles/ tests/`。
- 保留 `prototype/`；`.gitignore` 加入 `src-tauri/target`、`dist`、`test-results`。

### 4. 任务分解（每项写明：内容 / 涉及文件 / 实现要点 / 完成标准 / 依赖）

**M0 脚手架与签名打通**

- T0.1 环境与账号：按第 1 节完成，确认 bundle identifier。
- T0.2 初始化工程：完成第 3 节，`pnpm tauri dev` 能启动。
- T0.3 `tauri.conf.json`：
  - productName「续订簿」，identifier 先用占位值，待确认。
  - 窗口默认 1080×720，最小 400×560。
  - `bundle.targets` 设为 `["app","dmg"]`，`bundle.macOS.minimumSystemVersion` 设为 `"13.0"`。
  - 写入 CSP，配置 `plugins.sql.preload`。
- T0.4 数据库接入：
  - 写好 `migrations/0001_init.sql`，与概览第 5.2 节一致。
  - 在 `lib.rs` 里用 `add_migrations` 和 `include_str!` 注册迁移。
  - `capabilities/default.json` 只开放 `core:default`、`sql:default`、`sql:allow-execute`。
- T0.5 兼容性探查页：在 macOS 13 和 15 上分别验证四项：
  - `light-dark()` 的降级效果；
  - `datetime-local` 输入框；
  - `Intl.NumberFormat` 的 `trailingZeroDisplay`（整数金额不显示小数）；
  - 本地 Geist 字体。

  结论写入文档的附录。
- T0.6 工具链：配置 ESLint（加 typescript-eslint 和 eslint-plugin-vue）、Prettier、Vitest、Playwright，以及 PostCSS 的 `light-dark()` 降级插件。
- T0.7 CI：完成 GitHub Actions 两条流水线（见第 8 节），并成功跑出一次签名、公证后的空壳 dmg。

**M1 领域与数据层**

- T1.1 `domain/types.ts`：定义类型和枚举，以及中文显示名映射（周付…年付、每日…每月、续费方式及其颜色色调）。
- T1.2 `domain/time.ts`：
  - `Clock` 接口，以及系统时钟和固定时钟两种实现。
  - 东八区日期时间与 ISO 字符串（`+08:00`）互转：`toIso8601Cst`、`fromInputValue`。
  - `daysUntil(expiresAt, clock)`：按自然日计算剩余天数。
- T1.3 `domain/sort.ts`、`domain/summary.ts`：先按 `expiresAt` 字符串排序，再按 `name` 兜底；摘要按概览第 6 节的口径计算。
- T1.4 `domain/format.ts`：
  - 金额从「分」格式化为人民币显示，规则与原型一致：最多两位小数，整数金额不显示小数。
  - 日期文案「12 月 2 日」，跨年时加年份；额度数字加千分位。
- T1.5 `domain/schema.ts`：
  - zod 按订阅类型分成两种 schema（discriminated union）。
  - 错误文案沿用原型，例如「请输入订阅名称。」「剩余额度不能大于总额度。」。
  - 金额先按字符串解析再换算成「分」，避免浮点误差。
  - 「预计扣款」保留规则：类型和到期时间都没变、且是自动续费时，才保留原来的值。
- T1.6 `data/`：
  - 仓储接口、行数据与领域对象的转换（mappers）。
  - 内存仓储，可选持久化到本地存储，键名 `renewbook:subscriptions:v1`。
  - SQLite 仓储：数据库连接只建一个；SQL 一律参数化，用 `INSERT … ON CONFLICT(id) DO UPDATE` 写入。
  - `data/index.ts`：用 `isTauri()` 判断运行环境，选择仓储实现。
- T1.7 `stores/subscriptions.ts`：Pinia store，state、getters、actions 与概览第 7.2 节一致，并补充加载中和保存失败时的错误状态。
- T1.8 单元测试：列出具体用例，并给出用原型示例数据和演示日期 2026-11-28 推算的期望值：
  - 剩余天数：4 / 6 / 11 / 17 / 42。
  - 7 天内到期 2 项，其中手动续费 1 项。
  - 未来 30 天预计续费 ¥656（65600 分）。
  - 额度占比：Atlas 57%，Nova 73%。

  另加边界用例：剩余天数为 −1 / 0 / 7 / 8 / 30 / 31，排除「到期不续费」，金额 0、负数、三位小数，剩余额度 0、超过总额度，总额度 0。

**M2 页面实现**

- T2.1 样式迁移：从原型中逐段拆出 `tokens.css`、`base.css`、`layout.css`，列出原型 CSS 区块与新文件的对照表。
- T2.2 `router/index.ts` 和 `App.vue`：四条路由，筛选值放在 query 里，切换页面时管理焦点。
- T2.3 首页：SummaryCard、FilterTabs、SubscriptionRow、ExpiryChip、EmptyState。
- T2.4 详情页：RenewPanel、QuotaPanel（进度条，`role="meter"`）、BillingPanel、SaveStatus（`aria-live` 提示）。
- T2.5 表单页：
  - 字段组件：FormField、DateTimeField、MoneyField、SelectField。
  - 切换订阅类型时，隐藏并禁用另一类型的专属字段。
  - 新增时的默认值：类型跟随当前筛选，月付，手动续费。
  - 编辑时用本地副本预填，取消即丢弃。
- T2.6 保存与取消：
  - 取消用 `router.back()`。
  - 保存后用 `router.replace` 进入详情页；如果筛选与新记录类型冲突，重置为「全部」。
  - 显示「订阅已新增」或「订阅已保存」；写库失败时提示错误并停留在表单。
- T2.7 演示模式：`VITE_DEMO=1` 时使用固定时钟和原型的示例数据；正式包首次启动显示空状态。

**M3 macOS 体验**

- T3.1 布局断点：用 630px 媒体查询，并在窄窗口 400px 下自测。
- T3.2 Rust 菜单：
  - 包含应用、文件（新增订阅 ⌘N、关闭窗口）、编辑（撤销、重做、剪切、复制、粘贴、全选）、窗口四个菜单。
  - 菜单事件通过 `app.emit("menu:new-subscription")` 发给前端，前端用 `listen` 接收后跳转。
- T3.3 `platform/shortcuts.ts`：
  - ⌘E 编辑、⌘S / Enter 保存、Esc 取消、⌘[ 返回。
  - 输入法组合输入（`isComposing`）期间不触发保存。
  - ⌘N 在应用里由菜单处理；只有浏览器模式才由前端监听，避免重复触发。
- T3.4 关闭与 Dock：窗口发出关闭请求时隐藏窗口而不退出（`prevent_close` + `hide`）；用户点击 Dock 图标（`RunEvent::Reopen`）时重新显示并聚焦。
- T3.5 深浅色跟随系统；按可访问性检查焦点顺序、`aria-invalid`、错误字段聚焦。
- T3.6 E2E 测试（Playwright WebKit，宽 1280 / 窄 480 两个视口）：
  - 按 PRD 验收场景拆成 `home`、`server`、`token`、`validation`、`persistence` 五个测试文件，不含手机端项。
  - 写一张 PRD 验收项与测试文件的对照表。

**M4 打包与验收**

- T4.1 图标：用 `pnpm tauri icon` 生成；版本号从 0.1.0 开始。
- T4.2 打通用包：`pnpm tauri build --target universal-apple-darwin`，然后签名、公证，并用 `spctl` 和 `stapler` 校验。
- T4.3 冒烟清单（见第 7 节）：在 Apple Silicon 和 Intel、macOS 13 和最新版上各跑一遍，并记录结果。
- T4.4 数据库升级流程：写明「迁移只增不改」的规则和升级测试步骤（拿上一版的数据库升级），本期只建立流程。
- T4.5 文档：新增 `README.md`（开发、测试、打包命令）；更新 `AGENTS.md` 的「修改与验证」，补充正式应用的命令和验证方式，原型部分保留。

### 5. 关键配置与代码骨架

给出可以直接参考的片段：

- 配置：`tauri.conf.json`（窗口、CSP、bundle、数据库预加载）、`capabilities/default.json`。
- Rust：`src-tauri/src/lib.rs`，包含插件、迁移、菜单、关闭时隐藏、Dock 重新打开；注明 API 以 Tauri 2.13 文档为准。
- 前端：`data/repository.ts`、`data/sqlite-repository.ts`（upsert 示例）、`domain/time.ts`（`daysUntil`）、`domain/schema.ts`（金额和额度规则）、`stores/subscriptions.ts`、`router/index.ts`。
- 构建配置：`vite.config.ts`、`postcss.config.js`、`playwright.config.ts`（WebKit 两个视口，通过 webServer 启动演示模式）。

### 6. 测试用例清单

- 单元测试和组件测试：逐条列出，并写明期望值。
- E2E：逐条对应到 PRD 第 6 节的验收场景。

### 7. 冒烟检查清单

勾选式清单，覆盖：

- 新增、编辑、取消、保存，退出重开后数据仍在；
- 窄窗口下的表单和保存入口；
- 快捷键、编辑菜单、Dock 行为、深浅色；
- 首次打开时 Gatekeeper 不拦截；
- 数据库文件位置。

### 8. CI/CD

- `ci.yml`：
  - ubuntu 上跑代码检查、类型检查和单元测试；
  - macOS runner 上跑 WebKit E2E，因为它更接近 Mac 应用内的网页引擎。
- `release.yml`：在 macOS runner 上，打 `v*` 标签时触发；用 `tauri-action` 打通用包，然后签名、公证，再发布 Release 草稿。
- 需要配置的 Secrets：`APPLE_CERTIFICATE`、`APPLE_CERTIFICATE_PASSWORD`、`APPLE_SIGNING_IDENTITY`、`APPLE_API_ISSUER`、`APPLE_API_KEY`、`APPLE_API_KEY_PATH`（或改用 Apple ID 加 App 专用密码）、`APPLE_TEAM_ID`。

### 9. 注意事项

- 窄窗口单列布局计入第一期验收；
- 直接分发 dmg，不上 Mac App Store；
- 最低 macOS 13，打 Apple Silicon 和 Intel 通用包；
- 示例数据只在演示模式出现；
- 「预计扣款」维持原型规则，表单不开放编辑；
- 不做删除订阅；
- 接受数据只存本机，并在应用内说明。

### 10. 完成标准（DoD）

每个任务和每个里程碑的通用完成标准：类型检查、代码检查、测试全部通过；不引入远程资源；首页、详情页和表单读的是同一份数据（`AGENTS.md` 的要求）；有对应的测试或冒烟记录。
