# 续订簿技术方案设计概览

**项目** SubscriptionAdmin  
**关联文档** [产品需求文档](prd_spec.md) · [HTML 原型](prototype/subscription-prototype.html)  
**技术栈** Tauri 2 + Vue 3 + Vite + TypeScript + SQLite（tauri-plugin-sql）  
**第一期目标平台** macOS 桌面端

## 1. 目标与范围

把可点击原型落地为可安装的 macOS 应用。技术栈本身支持跨端，后续可以在同一套代码上扩展其他平台：

| 阶段 | 平台 | WebView | 状态 |
| --- | --- | --- | --- |
| 第一期 | macOS（Apple Silicon + Intel 通用包） | WKWebView | **本期交付** |
| 后续 | Windows / Linux | WebView2 / WebKitGTK | 预留，不开发 |
| 后续 | iOS / Android | WKWebView / Android System WebView | 预留，不开发 |

第一期功能范围与 PRD 一致：订阅首页（摘要 + 列表 + 筛选）、服务器详情、Token Plan 详情、新增与编辑表单、本地持久化。

**第一期不做**：

- Windows、Linux、iOS、Android 的构建与适配；PRD 中的手机端验收项顺延到移动端阶段。
- 多设备数据同步、账号体系、到期通知、删除订阅、导入导出、多币种。第 10 节列出扩展预留。

**与 PRD 的差异**：

- PRD 中的「手机端单列布局」在第一期用于 **macOS 窄窗口**：窗口宽度小于断点时切换为单列，保证以后上移动端时布局可以直接复用。
- 原型切换「设备预览」时共用同一份浏览器存储。正式应用中，每台 Mac 各自持有一个本地 SQLite 库，**设备之间数据不互通**。以后上移动端如需互通，须另立云同步方案。

## 2. 技术选型

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 应用外壳 | Tauri 2.x（Rust ≥ 1.94） | 第一期只构建 macOS；使用系统 WKWebView，安装包为 MB 级；后续可扩展到其他桌面端和移动端 |
| 前端框架 | Vue 3（`<script setup>` + Composition API） | SFC 模板贴近原型 HTML/CSS，表单用 `v-model` 双向绑定 |
| 构建 | Vite + TypeScript（`strict`） | Tauri 官方模板支持 |
| 路由 | vue-router 4，`createWebHashHistory` | 哈希路由不依赖自定义协议的路径回退，扩展到其他平台时行为一致 |
| 状态 | Pinia | 单一订阅 store，首页 / 详情 / 表单读同一份数据 |
| 持久化 | `tauri-plugin-sql`（`sqlite` feature）+ `@tauri-apps/plugin-sql` | 支持 macOS，后续平台也都支持；迁移在 Rust 侧注册 |
| 校验 | zod | 表单校验与入库前校验共用一份 schema |
| 日期 | dayjs + `utc` / `timezone` 插件 | 固定按 `Asia/Shanghai`（UTC+8）计算 |
| 图标 / 字体 | lucide-vue-next，Geist 本地字体包 | 替换原型中的 unpkg 与 Google Fonts，应用离线可用 |
| 测试 | Vitest、@vue/test-utils、Playwright | 见第 9 节 |
| 包管理 | pnpm | |

暂不引入 UI 组件库：原型已有完整视觉规范（`--sb-*` 设计令牌），自建少量组件即可，也方便以后适配移动端。

## 3. 总体架构

```
┌──────────────────────── Vue 3 前端（macOS WKWebView 内）──────────────────┐
│  views/       HomeView · DetailView · EditorView                          │
│  components/  SummaryCard · FilterTabs · SubscriptionRow · RenewPanel ... │
│        │ 读 getters / 调 actions                                           │
│  stores/      useSubscriptionStore（Pinia，唯一数据源）                    │
│        │                                                                   │
│  domain/      类型 · zod schema · 时间计算 · 排序 · 摘要 · 格式化（纯函数）│
│        │                                                                   │
│  data/        SubscriptionRepository 接口                                  │
│               ├─ SqliteRepository   （Tauri 环境，@tauri-apps/plugin-sql）  │
│               └─ MemoryRepository   （浏览器开发 / 单测 / E2E）            │
└──────────────────────────────┬────────────────────────────────────────────┘
                               │ Tauri IPC（capabilities 限权）
┌──────────────────────────────▼────────────────────────────────────────────┐
│  src-tauri（Rust）  tauri-plugin-sql + migrations + macOS 菜单与窗口配置   │
│                     →  ~/Library/Application Support/<identifier>/        │
│                        subscriptions.db                                    │
└───────────────────────────────────────────────────────────────────────────┘
```

设计原则：

1. **业务逻辑全部放在 TypeScript 纯函数**（`domain/`），不依赖 Vue 与 Tauri，可直接单测。
2. **Rust 侧只做外壳**：注册插件、迁移、权限。本期不写自定义 command。若以后需要后台任务或加密，再把仓储迁到 Rust command，前端只改 `data/` 一层。
3. **仓储接口隔离存储**：通过 `isTauri()`（`@tauri-apps/api/core`）选择实现，`pnpm dev` 在普通浏览器里也能跑完整流程。
4. **前端不依赖 macOS 专属能力**：macOS 特有的行为（菜单、快捷键、窗口）集中在 Rust 配置和一个 `platform/` 适配模块里，以后扩展平台时，业务代码不需要改。

## 4. 目录结构

```
subscription-admin/
├─ index.html
├─ src/
│  ├─ main.ts · App.vue
│  ├─ router/index.ts
│  ├─ stores/subscriptions.ts
│  ├─ domain/
│  │  ├─ types.ts          # Subscription、ServerSubscription、TokenSubscription
│  │  ├─ schema.ts         # zod：表单输入 → 领域对象
│  │  ├─ time.ts           # UTC+8 解析、剩余天数、Clock 注入
│  │  ├─ sort.ts           # 到期排序
│  │  ├─ summary.ts        # 7 天 / 30 天摘要
│  │  └─ format.ts         # 金额、周期、日期文案
│  ├─ data/
│  │  ├─ repository.ts     # 接口定义
│  │  ├─ sqlite-repository.ts
│  │  ├─ memory-repository.ts
│  │  ├─ mappers.ts        # 行 ⇄ 领域对象
│  │  └─ index.ts          # 按运行环境选择实现
│  ├─ platform/
│  │  └─ shortcuts.ts      # 键盘快捷键（⌘N / ⌘S / Esc 等），按平台注册
│  ├─ views/  HomeView.vue · DetailView.vue · EditorView.vue
│  ├─ components/
│  └─ styles/ tokens.css（迁移原型 --sb-* 变量）· base.css · layout.css
├─ src-tauri/
│  ├─ Cargo.toml · tauri.conf.json
│  ├─ capabilities/default.json
│  ├─ migrations/0001_init.sql
│  ├─ icons/               # 应用图标（含 icon.icns）
│  ├─ Entitlements.plist   # macOS 签名权限（按需）
│  └─ src/lib.rs           # 插件与迁移注册、菜单
│  # gen/android · gen/apple 在移动端阶段执行 tauri android/ios init 时生成
├─ tests/  unit/ · e2e/
└─ prototype/              # 保留原型作为视觉与交互基准
```

## 5. 数据设计

### 5.1 领域模型（TypeScript）

字段名尽量沿用原型（`name`、`context`、`cycle`、`amount`、`renew`、`charge`、`quota.*`）。原型中拆开的「日期 + 时分」合并为一个时间字段。

```ts
type Kind = 'server' | 'token';
type Cycle = 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly';
type RenewMode = 'manual' | 'auto' | 'off';
type ResetPeriod = 'daily' | 'weekly' | 'monthly';

interface SubscriptionBase {
  id: string;            // crypto.randomUUID()
  kind: Kind;
  name: string;          // 去首尾空格后非空，≤ 80 字
  context: string;       // 备注，可为空，≤ 120 字
  expiresAt: string;     // '2026-12-02T23:59:00+08:00'
  cycle: Cycle;
  amountCents: number;   // 人民币分，整数 ≥ 0
  renew: RenewMode;      // Token Plan 固定为 'auto'，表单不展示
  charge?: string;       // 预计扣款日期 'YYYY-MM-DD'，仅来自已有记录
  createdAt: string;
  updatedAt: string;
}
interface ServerSubscription extends SubscriptionBase { kind: 'server' }
interface TokenSubscription extends SubscriptionBase {
  kind: 'token';
  quota: {
    total: number;        // Credits，正整数
    remaining: number;    // 整数，0 ≤ remaining ≤ total
    resetAt: string;      // '2026-11-30T00:00:00+08:00'
    period?: ResetPeriod; // 选填
  };
}
type Subscription = ServerSubscription | TokenSubscription;
```

枚举在库内存英文编码，界面用映射表显示中文（周付 / 月付 / 季付 / 半年付 / 年付；每日 / 每周 / 每月；手动续费 / 自动续费 / 到期不续费）。

### 5.2 SQLite 表结构（`migrations/0001_init.sql`）

```sql
CREATE TABLE IF NOT EXISTS subscriptions (
  id                 TEXT PRIMARY KEY,
  kind               TEXT NOT NULL CHECK (kind IN ('server','token')),
  name               TEXT NOT NULL CHECK (length(trim(name)) > 0),
  context            TEXT NOT NULL DEFAULT '',
  expires_at         TEXT NOT NULL,                 -- ISO 8601，固定 +08:00
  cycle              TEXT NOT NULL CHECK (cycle IN ('weekly','monthly','quarterly','semiannual','yearly')),
  amount_cents       INTEGER NOT NULL CHECK (amount_cents >= 0),
  renew              TEXT NOT NULL CHECK (renew IN ('manual','auto','off')),
  charge_date        TEXT,                          -- 'YYYY-MM-DD'
  quota_total        INTEGER,
  quota_remaining    INTEGER,
  quota_reset_at     TEXT,
  quota_reset_period TEXT CHECK (quota_reset_period IN ('daily','weekly','monthly')),
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL,
  CHECK (
    (kind = 'server' AND quota_total IS NULL AND quota_remaining IS NULL AND quota_reset_at IS NULL)
    OR
    (kind = 'token' AND quota_total > 0
                    AND quota_remaining BETWEEN 0 AND quota_total
                    AND quota_reset_at IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_expires_at ON subscriptions(expires_at);
```

要点：

- **单表 + 可空列 + CHECK**：两种类型共用字段多、专属字段少，单表查询最简单。CHECK 是 zod 之外的第二道防线。
- **金额存「分」**，避免浮点误差。界面用 `Intl.NumberFormat('zh-CN')` 格式化，整数金额不显示小数（与原型一致）。
- **时间统一存带 `+08:00` 的 ISO 字符串**。格式固定后，字典序就是时间序，`ORDER BY expires_at` 可直接用。
- 数据库文件 `sqlite:subscriptions.db`，位于 Tauri `AppConfig` 目录（macOS 上为 `~/Library/Application Support/<bundle identifier>/`）。卸载应用不会自动删除这个目录。通过 `tauri.conf.json` 的 `plugins.sql.preload` 在启动时执行迁移。

### 5.3 仓储接口

```ts
interface SubscriptionRepository {
  list(): Promise<Subscription[]>;
  get(id: string): Promise<Subscription | null>;
  upsert(sub: Subscription): Promise<void>;   // INSERT ... ON CONFLICT(id) DO UPDATE
}
```

SQL 一律参数化（`$1, $2 …`），禁止字符串拼接。

## 6. 业务规则实现（`domain/`）

| 规则 | 实现口径 |
| --- | --- |
| 剩余天数 | `days = 到期日(UTC+8) − 今天(UTC+8)`，按自然日计，忽略时分 |
| 列表排序 | 先按 `days` 升序，同日再按到期时分升序；时间完全相同时按 `name` 兜底，保证稳定 |
| 到期提示 | `days < 0` 已到期；`= 0` 今天到期；`1–7` 显示「N 天后」；其余不显示 |
| 7 天内到期 | `0 ≤ days ≤ 7` 的条数；其中 `renew = 'manual'` 的条数为「需手动续费」 |
| 未来 30 天预计续费 | `0 ≤ days ≤ 30` 且 `renew ≠ 'off'` 的 `amountCents` 求和 |
| 筛选 | 只作用于列表；摘要始终基于全部订阅 |
| 额度占比 | `Math.round(remaining / total × 100)` |
| 预计扣款 | 新增记录不生成。编辑时，仅当类型、到期时间不变且 `renew = 'auto'`，才保留原 `charge`（沿用原型规则） |
| 服务器到期未填时分 | 默认 `23:59` |

**时钟注入**：`time.ts` 暴露 `Clock` 接口，生产用系统时间，测试和演示模式用固定日期（原型固定为 2026-11-28），保证边界用例可复现。

### 表单校验（zod，按 `kind` 区分两种 schema）

- 名称：去首尾空格后非空，≤ 80 字；备注 ≤ 120 字。
- 到期时间、重置时间：须为合法 `YYYY-MM-DDTHH:mm`，转换为 `+08:00`。
- 金额：≥ 0，最多两位小数（`/^\d+(\.\d{1,2})?$/`），转为整数分。
- 总额度：正安全整数；剩余额度：`0 ≤ remaining ≤ total` 的整数。
- 校验失败时停留在表单，按字段显示错误，并聚焦第一个错误字段；保留 `aria-invalid` / `aria-describedby` 等可访问性属性。

## 7. 前端设计

### 7.1 路由

| 路径 | 页面 | 说明 |
| --- | --- | --- |
| `#/` | HomeView | 摘要 + 筛选 + 列表；筛选值放在 query `?kind=server` |
| `#/subscriptions/new` | EditorView（新增） | 默认类型跟随当前筛选；周期默认月付，续费方式默认手动 |
| `#/subscriptions/:id` | DetailView | 按 `kind` 渲染 RenewPanel 或 QuotaPanel，另含 BillingPanel |
| `#/subscriptions/:id/edit` | EditorView（编辑） | 从 store 读取最近保存的记录预填 |

- **取消**：`router.back()` 回到来源页。表单状态是组件内的局部副本，离开即丢弃，store 不受影响。
- **保存**：`store.save()` 成功后，用 `router.replace` 跳到详情页，避免返回时又回到表单。若当前筛选与新记录类型不符，把筛选重置为「全部」（沿用原型规则）。
- **键盘操作（macOS）**：

  | 快捷键 | 作用 | 生效页面 |
  | --- | --- | --- |
  | ⌘N | 新增订阅 | 首页、详情 |
  | ⌘E | 编辑订阅 | 详情 |
  | ⌘S / Enter（焦点在文本或数字输入框时） | 保存 | 表单 |
  | Esc | 取消，回到来源页 | 表单 |
  | ⌘[ | 返回上一页 | 详情 |

  快捷键在 `platform/shortcuts.ts` 中注册，与应用菜单里的同名菜单项保持一致。输入法组合输入（`isComposing`）期间不触发 Enter 保存，沿用原型的做法。

### 7.2 状态管理（Pinia）

```ts
state:   { items: Subscription[], loaded: boolean, filter: 'all' | Kind }
getters: sorted, visible（受 filter 影响）, summary（基于全部）, byId(id)
actions: load(), save(input) → schema 校验 → repository.upsert → 重新 load()
```

保存后重新从仓储加载，首页、详情和表单读到的都是库里的同一份最新数据，满足「三处读取同一份更新后的记录」的要求。

### 7.3 窗口与布局

- **窗口配置**（`tauri.conf.json`）：默认大小 1080 × 720，最小 400 × 560，允许调整大小；标题为「续订簿」。
- **布局随窗口宽度切换**：原型通过 `data-device` 手动切换；正式应用改为按窗口宽度自动切换，断点沿用原型的 `630px`。
  - 窄窗口（< 630px）：单列；列表行内把周期并入金额下方（原型的 `.sb-mobile-cycle`）；表单底部固定保存栏。
  - 宽窗口（≥ 630px）：列表按列展示「服务 / 到期 / 周期 / 金额」；详情和表单两栏，左边订阅信息，右边类型专属信息。
- 原型的设计令牌（`--sb-paper`、`--sb-accent` 等）原样迁到 `styles/tokens.css`；类名前缀 `sb-` 保留，组件用 `scoped` 样式。
- **深浅色**跟随 macOS 系统外观（原型已用 `color-scheme: light dark`）。
- **macOS 体验细节**：
  - 保留 Tauri 在 macOS 上的默认菜单，其中「编辑」菜单保证输入框里 ⌘C / ⌘V / ⌘Z 可用；另加「文件 › 新增订阅（⌘N）」。
  - 关闭最后一个窗口时，应用保持在 Dock 中（macOS 惯例）；点击 Dock 图标时重新显示窗口。
  - 文字用系统字体回退链（原型中的 `-apple-system`、`PingFang SC`），Geist 字体随应用打包。
- 移动端专属适配（安全区、软键盘、返回键、触控热区）顺延到移动端阶段。原型里的 `@media (pointer: coarse)` 和 `inputmode` 属性先保留，不影响桌面端。

### 7.4 组件清单

`SummaryCard`（30 天金额、7 天到期、手动续费数、时间轴刻度）· `FilterTabs` · `SubscriptionRow` · `ExpiryChip` · `RenewPanel` · `QuotaPanel`（进度条，`role="meter"`）· `BillingPanel` · `FormField` / `DateTimeField` / `MoneyField` / `SelectField` · `EmptyState` · `SaveStatus`（`aria-live` 提示「订阅已新增 / 已保存」）

## 8. 安全与配置

- **Capabilities**（`src-tauri/capabilities/default.json`）：只开放 `core:default`、`sql:default`（含 load / select / close）和 `sql:allow-execute`，不开放文件系统、shell 和 HTTP 插件。
- **CSP**：`default-src 'self'`，不加载远程脚本、字体和图片。原型依赖的 unpkg（lucide、floating-ui）和 Google Fonts 全部改为本地打包。
- 本期不涉及敏感凭据，SQLite 不加密。以后如需记录面板密码、API Key 等，另行评估 macOS 钥匙串（Keychain）方案。
- 应用不需要网络、摄像头或通讯录等权限；如果走 Mac App Store 渠道，需开启 App Sandbox，并确认数据库目录在沙盒容器内仍可读写。

## 9. 测试与验收

| 层级 | 工具 | 覆盖 |
| --- | --- | --- |
| 领域单测 | Vitest | 排序（同日不同时分、跨年）；摘要边界（`days` = −1 / 0 / 7 / 8 / 30 / 31，`off` 排除）；占比取整；校验（金额 0、负数、三位小数；剩余 = 0、剩余 > 总额、总额 = 0）；预计扣款保留规则 |
| 仓储测试 | Vitest | MemoryRepository 与 mappers 往返一致；SQLite 的 CHECK 约束通过 Tauri 环境冒烟测试验证 |
| 组件测试 | @vue/test-utils | 表单切换类型时专属字段的显隐与禁用；错误提示与聚焦 |
| E2E | Playwright（Vite 网页版 + MemoryRepository/localStorage，使用 **WebKit** 引擎，尽量接近 WKWebView） | PRD 第 6 节验收场景（手机端项除外），在宽窗口 1280px 与窄窗口 480px 两种视口下各跑一遍 |
| 应用冒烟 | 手动清单 | 在 Apple Silicon 和 Intel 各一台 Mac 上测试，覆盖最低支持版本和最新版本的 macOS：<br>• 新增、编辑、取消、保存，退出重开后数据仍在<br>• 窄窗口下的表单与保存入口<br>• 日期时间选择器、快捷键、编辑菜单可用<br>• 深浅色切换 |

Tauri 官方的 WebDriver 方案（tauri-driver）目前不支持 macOS，打包后应用的端到端测试以手动清单为主。

## 10. 构建、发布与扩展预留

**开发命令**：`pnpm tauri dev`（macOS 应用）；`pnpm dev` 为纯浏览器模式。

**构建**：

- `pnpm tauri build --target universal-apple-darwin`，产出同时支持 Apple Silicon 和 Intel 的 `.app` 和 `.dmg`。
- 需要 Xcode Command Line Tools，以及 Rust 的 `aarch64-apple-darwin` 和 `x86_64-apple-darwin` 两个编译目标。
- 在 `tauri.conf.json` 的 `bundle.macOS.minimumSystemVersion` 中写明最低支持版本（建议 macOS 13 Ventura）。
- CI 使用 GitHub Actions 的 macOS runner + `tauri-action`。

**签名与分发**：

- 默认走官网或直接分发 `.dmg`：使用 Developer ID Application 证书签名，并经 Apple 公证（notarization），否则其他用户首次打开时会被 Gatekeeper 拦截。需要 Apple Developer Program 账号。
- 如果改走 Mac App Store，需要另配沙盒权限（entitlements）和 App Store 证书，审核周期也要计入排期（见第 13 节）。

**扩展预留**（不在本期开发）：

| 方向 | 预留方式 |
| --- | --- |
| 到期通知 | `tauri-plugin-notification`；在 `domain/` 中补「提醒计划」计算 |
| 多设备同步 | 每条记录已有 `updated_at`；以后可增加 `deleted_at`（软删除）和同步服务 |
| 删除 / 归档 | 迁移 `0002` 增加 `archived_at` 列 |
| 导入导出 | JSON 格式与领域模型一致，复用 zod schema 校验 |
| 自动更新 | `tauri-plugin-updater`（直接分发渠道适用） |
| 记住窗口大小和位置 | `tauri-plugin-window-state` |
| Windows / Linux | 补充对应平台的构建、签名和 WebView 兼容性验证；业务代码不变 |
| iOS / Android | 执行 `tauri ios init` / `tauri android init`；补移动端适配（安全区、软键盘、返回键）；完成 PRD 手机端验收项 |

## 11. 风险与对策

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| WKWebView 版本跟随系统 | 原型用的 `light-dark()` 要求 WebKit 达到 Safari 17.5 的版本；Safari 没有更新的旧版 macOS 会失去配色 | 用 PostCSS 插件把 `light-dark()` 降级为 `prefers-color-scheme` 变量；明确最低系统版本，并在该版本上冒烟测试 |
| `datetime-local` 原生控件 | WKWebView 上可用，但样式和交互与原型不完全一致；以后扩展到 WebKitGTK 等平台时差异更大 | `DateTimeField` 封装为日期 + 时分两个控件，第一期用原生控件，必要时再自绘选择器 |
| 签名与公证 | 没有签名公证的包会被 Gatekeeper 拦截；证书申请需要时间 | 在 M0 阶段就申请 Apple Developer 账号，并在 CI 中跑通一次签名和公证 |
| 以后扩展平台时返工 | 如果第一期写死 macOS 行为，后续平台要改业务代码 | 平台相关代码集中在 `platform/` 和 Rust 配置里；保留窄窗口单列布局，作为移动端的基础 |
| 用户以为数据会同步 | 预期落差 | 在 PRD 和应用内明确说明「数据仅保存在本机」 |
| SQLite 迁移出错 | 升级后数据丢失 | 迁移只增不改、在事务中执行；发布前用上一版的库做升级测试 |

## 12. 里程碑

| 阶段 | 内容 | 产出 |
| --- | --- | --- |
| M0 脚手架与签名打通 | `create-tauri-app`（Vue + TS），接入 SQL 插件与迁移；在最低支持版本的 macOS 上验证原型 CSS 和日期控件；在 CI 中跑通通用包的构建、签名和公证 | 可安装的 macOS 空壳和兼容性结论 |
| M1 领域与数据层 | `domain/`、zod schema、两个仓储实现、Pinia store，配齐单测 | 规则单测全部通过 |
| M2 页面实现 | 首页、详情、表单；迁移原型样式与组件 | 浏览器模式下跑通 PRD 全部流程 |
| M3 macOS 体验 | 窄窗口和宽窗口两种布局、菜单与快捷键、深浅色、Dock 行为 | 两种窗口宽度下 E2E 通过 |
| M4 打包与验收 | 签名并公证的 `.dmg`，在两种芯片上完成冒烟清单 | 可分发版本与验收记录 |

## 13. 待确认事项

1. PRD 需要同步调整：第一期只交付 macOS，手机端的验收项顺延；窄窗口单列布局是否作为第一期的验收内容？
2. 分发渠道选直接分发 `.dmg`（需要签名和公证），还是 Mac App Store（需要沙盒和审核）？
3. 最低支持的 macOS 版本（建议 13 Ventura）；是否需要支持 Intel Mac，还是只做 Apple Silicon？
4. 首次启动是否预置示例数据和固定演示日期，还是只在开发模式或演示模式中提供？
5. 新增和编辑表单不录入「预计扣款日期」，正式版中这个字段从哪里来，是否要开放编辑？
6. PRD 未包含删除订阅，正式版是否需要？
7. 是否接受「数据仅存本机、各设备不互通」？（第一期只有 macOS，影响较小；扩展到移动端前必须定下来）
