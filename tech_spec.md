# 续订簿技术方案设计概览

## 1. 文档目的

本文基于 [产品需求文档](prd_spec.md) 和 [可点击原型](prototype/subscription-prototype.html)，定义「续订簿」首个可交付版本的技术方案。

选定技术栈：

- 应用框架：Tauri 2
- 前端：Vue 3 + Vite + TypeScript
- 本地数据库：SQLite，通过 `@tauri-apps/plugin-sql` 访问
- 目标平台：Windows、macOS、Linux、Android、iOS
- 数据方式：每个应用安装实例独立本地保存，不依赖服务端

## 2. 建设目标与边界

### 2.1 本期目标

- 在桌面端和移动端复用同一套订阅数据模型、业务规则与页面组件。
- 完成订阅首页、服务器详情、Token Plan 详情、新增和编辑。
- 使用 SQLite 持久化，应用重启后保留数据。
- 正确实现到期排序、7 天到期统计、30 天预计续费金额及 Token 额度校验。
- 支持窄屏、触屏、桌面窗口缩放和系统深浅色模式。

### 2.2 本期不做

- 删除订阅、账号体系、云同步和多设备数据同步。
- 自动获取服务器账单或 Token Plan 的真实剩余额度。
- 自动扣款、自动续费、系统通知、托盘和开机启动。
- 独立服务端、远程 API、在线协作和权限系统。

“手机端与桌面端使用同一套代码”不表示不同设备自动共享数据。没有云同步时，每台设备拥有独立数据库。

## 3. 总体架构

采用“共享 TypeScript 业务核心 + 薄 Tauri 原生层”的结构：

```text
Vue 页面与组件
    │
    ▼
应用状态与用例（加载、新增、编辑、筛选、取消）
    │
    ▼
纯 TypeScript 领域层
订阅模型 / 校验 / 日期计算 / 排序 / 摘要
    │
    ▼
SubscriptionRepository 存储接口
    │
    ▼
SqliteSubscriptionRepository
    │
    ▼
Tauri SQL Plugin → SQLite
```

职责划分：

- Vue：展示、表单输入、路由、交互反馈和响应式布局。
- TypeScript 领域层：实现全部产品规则，不依赖 Vue、Tauri 或设备 API。
- Repository：集中管理 SQL、记录映射和持久化错误，页面不直接拼接 SQL。
- Rust：Tauri 应用启动、SQL 插件注册和数据库迁移注册，不重复实现业务规则。
- SQLite：唯一正式数据源，负责持久化及关键数据约束。

浏览器开发预览可提供独立的内存或 `localStorage` Repository 适配器，但其数据不与正式应用数据库混用，也不作为生产数据源。

## 4. 建议工程结构

```text
src/
├── app/                    # 应用入口、路由、全局依赖注入
├── components/             # 通用展示和表单组件
├── pages/                  # 首页、详情、新增、编辑页面
├── domain/
│   ├── subscription.ts     # 类型、枚举和记录结构
│   ├── validation.ts       # 表单及领域校验
│   ├── dates.ts            # UTC+8 日期和相对天数
│   ├── money.ts            # 金额解析、整数分转换和格式化
│   └── summary.ts          # 排序、到期统计和费用汇总
├── repositories/
│   ├── subscription-repository.ts
│   └── sqlite-subscription-repository.ts
├── composables/            # 页面加载、表单和保存流程
└── styles/                 # 设计变量、响应式和平台适配
src-tauri/
├── src/                    # Tauri 启动、SQL 插件与迁移注册
├── capabilities/           # 最小权限配置
├── migrations/             # 版本化 SQL 迁移
└── tauri.conf.json
```

首版不强制引入 Pinia。页面状态可通过 Vue `ref`、`computed`、 composables 和依赖注入管理；出现跨页面复杂缓存或实时事件后再评估状态库。

## 5. 前端页面与交互设计

### 5.1 路由

| 路由 | 页面 | 说明 |
|---|---|---|
| `/` | 订阅首页 | 摘要、筛选、到期排序列表、新增入口 |
| `/subscriptions/new` | 新增订阅 | 空表单，默认服务器、月付、手动续费 |
| `/subscriptions/:id` | 订阅详情 | 根据类型展示服务器或 Token Plan 信息 |
| `/subscriptions/:id/edit` | 编辑订阅 | 从数据库记录预填最近保存的数据 |

保存成功后进入对应详情页；新增取消返回首页，编辑取消返回该订阅详情。保存失败时停留在表单，不展示“保存成功”。

### 5.2 组件划分

- `AppShell`：应用标题栏、内容容器和平台安全区。
- `SubscriptionSummary`：30 天金额、7 天到期项和手动续费项。
- `SubscriptionFilters`：全部、服务器、Token Plan。
- `SubscriptionList`：列表、到期提示和空状态。
- `SubscriptionDetail`：通用详情，组合服务器或 Token 面板。
- `SubscriptionForm`：通用字段、校验、取消和保存。
- `ServerFields`：服务器续费方式。
- `TokenFields`：总额度、剩余额度、重置时间和重置周期。

### 5.3 状态与数据流

1. 首页进入时通过 Repository 读取全部订阅。
2. 摘要始终根据全部记录计算，分类筛选只影响列表。
3. 新增或编辑成功后重新读取或统一更新应用数据，再进入详情。
4. 编辑表单使用独立草稿，取消时不修改已保存记录。
5. 页面切回前台时刷新“今天”并重新计算到期提示和摘要。
6. 数据库写入失败、记录不存在或数据版本不兼容时提供明确错误状态。

## 6. 数据模型

### 6.1 TypeScript 领域模型

通用字段：

| 字段 | 类型建议 | 规则 |
|---|---|---|
| `id` | `string` | 使用 `crypto.randomUUID()` 生成 |
| `kind` | `'server' \| 'token'` | 订阅类型 |
| `name` | `string` | 去首尾空格后非空 |
| `note` | `string` | 选填，空值统一为空字符串 |
| `expiresAt` | `string` | 带 `+08:00` 偏移的 ISO 8601 时间 |
| `cycle` | 枚举 | 周付、月付、季付、半年付、年付 |
| `amountMinor` | `number` | 人民币金额，以“分”存非负安全整数 |
| `renewalMode` | `'manual' \| 'auto' \| 'off'` | 服务器由表单选择；Token 默认 `auto` |
| `expectedChargeOn` | `string \| null` | 已有记录的预计扣款日期，`YYYY-MM-DD` |
| `createdAt` / `updatedAt` | `string` | 创建和最后更新时间 |

服务器使用通用字段及 `renewalMode`。Token Plan 额外包含：

| 字段 | 类型建议 | 规则 |
|---|---|---|
| `totalQuota` | `number` | 正安全整数，单位 Credits |
| `remainingQuota` | `number` | 安全整数，`0 <= remainingQuota <= totalQuota` |
| `resetAt` | `string` | 带 `+08:00` 偏移的 ISO 8601 时间 |
| `resetPeriod` | `'daily' \| 'weekly' \| 'monthly' \| null` | 选填 |

预计扣款日期本期不在表单中编辑，不自动推算。沿用原型保存规则：仅在同类型、到期日期未变化且续费方式为自动续费时保留，其他情况清空。

### 6.2 SQLite 表设计

首版采用单表存储通用字段和可空类型字段，通过 `CHECK` 约束避免服务器残留 Token 数据或 Token 缺少额度数据。当前没有独立删除和复杂报表需求，无需提前拆成多表。

```sql
CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('server', 'token')),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  note TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  cycle TEXT NOT NULL CHECK (
    cycle IN ('weekly', 'monthly', 'quarterly', 'semiannual', 'yearly')
  ),
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  renewal_mode TEXT NOT NULL CHECK (
    renewal_mode IN ('manual', 'auto', 'off')
  ),
  expected_charge_on TEXT,
  total_quota INTEGER,
  remaining_quota INTEGER,
  reset_at TEXT,
  reset_period TEXT CHECK (
    reset_period IS NULL OR reset_period IN ('daily', 'weekly', 'monthly')
  ),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (
    (
      kind = 'server'
      AND total_quota IS NULL
      AND remaining_quota IS NULL
      AND reset_at IS NULL
      AND reset_period IS NULL
    )
    OR
    (
      kind = 'token'
      AND total_quota > 0
      AND remaining_quota >= 0
      AND remaining_quota <= total_quota
      AND reset_at IS NOT NULL
    )
  )
);

CREATE INDEX idx_subscriptions_expires_at
  ON subscriptions(expires_at, id);
```

所有日期时间的合法性、固定 UTC+8 偏移及安全整数范围由 TypeScript 校验；数据库约束作为最后一道防线。

### 6.3 Repository 接口

```ts
interface SubscriptionRepository {
  list(): Promise<Subscription[]>;
  getById(id: string): Promise<Subscription | null>;
  create(input: NewSubscription): Promise<Subscription>;
  update(id: string, input: EditSubscription): Promise<Subscription>;
}
```

实现要求：

- SQL 使用参数绑定，不拼接用户输入。
- `create` 和 `update` 成功后返回数据库中的最新记录。
- 编辑类型时显式清除另一类型的字段，不能残留旧额度或重置信息。
- 数据库异常映射为可读的应用错误，同时保留日志所需的原始原因。
- 首版只有单行写入，无需引入复杂事务管理；后续拆分多表时必须使用事务。

## 7. 核心业务规则

### 7.1 日期与时区

- 业务时区固定为 UTC+8，不跟随设备系统时区改变。
- 日期时间统一保存为带 `+08:00` 偏移的 ISO 8601 字符串，避免 `datetime-local` 被误解释为设备本地时区。
- 列表按实际到期时间升序排列；同一时间到期时以 `id` 保证稳定顺序。
- “已到期”“今天到期”和剩余天数以 UTC+8 的自然日计算。
- “7 天内到期”包含当天及随后 7 天；“未来 30 天”包含当天及随后第 30 天。
- 日期计算封装为纯函数，并注入当前时间，避免在业务规则中散落 `new Date()`。
- 应用启动、从后台恢复及跨 UTC+8 零点时刷新相关计算。

### 7.2 金额与额度

- 金额输入先按字符串检查最多两位小数，再转换为整数分，禁止直接累加浮点元值。
- 金额允许为 0，不允许负数、非数字或超出安全整数范围。
- 汇总时排除 `renewalMode === 'off'` 的记录。
- Token 剩余额度允许为 0，总额度必须大于 0，剩余额度不得超过总额度。
- 剩余额度百分比使用 `Math.round(remainingQuota / totalQuota * 100)`。
- 金额与 Credits 的界面格式化和底层存储分离。

### 7.3 表单与保存

- 前端同时执行原生必填校验和统一领域校验，避免只依赖 HTML 控件。
- 切换订阅类型时只显示并启用当前类型字段。
- 保存顺序为：读取草稿 → 领域校验 → Repository 写入 → 更新应用状态 → 跳转详情。
- 任一步骤失败均不丢弃表单草稿，并保留可修正的错误提示。
- 数据库返回的数据是保存后的唯一依据，避免页面、列表与详情出现不同版本。

## 8. Tauri 与 SQLite 配置

### 8.1 插件与迁移

- 在 Rust 启动代码中注册 `tauri-plugin-sql`，仅启用 SQLite。
- 使用版本化迁移创建和升级表结构，迁移只追加、不修改已发布版本。
- 每次启动在 Repository 可用前完成数据库打开和迁移。
- 首版数据库可命名为 `sqlite:subscription-admin.db`，由 Tauri 管理应用数据位置。
- 提交 `Cargo.toml` 与 `Cargo.lock`，前端提交包管理器锁文件，保证可重复构建。

### 8.2 权限与安全

- Capabilities 只开放当前窗口所需的数据库加载、查询和写入权限。
- SQL 仅存在于 Repository 中，不向 Vue 组件暴露通用 SQL 执行入口。
- 使用严格 CSP；生产环境加载本地打包资源，不加载第三方页面或远程脚本。
- 不在数据库或前端代码中保存 Token API 密钥等未在 PRD 中定义的敏感信息。
- 不为浏览器预览适配器开放任何 Tauri 原生权限。

### 8.3 数据可靠性

- 每次发布升级均在旧版本数据库副本上验证迁移和回滚策略。
- SQLite 写入错误必须反馈给用户，不能只更新内存制造保存成功的假象。
- 示例数据通过独立 seed 模块注入，不与数据库迁移混合。
- 后续增加导入导出时，应先校验版本和完整记录，再执行事务写入。

## 9. 桌面端与移动端适配

- 复用原型的信息层级和视觉变量，生产环境通过真实 viewport/container 宽度切换布局，不保留“设备预览”按钮作为业务功能。
- 窄屏使用单列详情和表单；桌面端使用列表字段并排、详情与表单双栏布局。
- 触屏交互目标至少保持约 44px 高度，输入框字号避免触发移动 Safari 自动放大。
- 适配 iOS 安全区、Android 返回行为、软键盘遮挡及横竖屏变化。
- 验证 `datetime-local`、数字键盘、焦点管理和校验提示在系统 WebView 中的表现。
- 对原型中的 `light-dark()`、`color-mix()`、`:has()` 和容器查询建立目标系统兼容性基线；不满足最低系统版本时提供降级样式。
- 桌面端验证窗口缩放、键盘导航和焦点顺序；移动端验证所有保存入口无需横向滚动即可操作。

## 10. 测试与验收

### 10.1 自动化测试

- 领域单元测试：合法及非法日期、UTC+8 跨日、到期边界、稳定排序、金额精度、30 天汇总、7 天统计、额度为 0 和额度越界。
- Repository 测试：新增后读取、编辑预填、类型切换清理字段、预计扣款保留规则、重启后的数据恢复、迁移执行。
- 组件测试：类型切换、必填提示、取消不保存、保存失败保留草稿。
- 浏览器端到端测试：新增/编辑服务器、新增/编辑 Token Plan、筛选不影响摘要、刷新后保留预览数据。

### 10.2 原生端验收矩阵

至少在以下环境执行真实应用验收，而不只运行 Vite 页面：

- Windows + WebView2
- macOS + WKWebView
- Linux + WebKitGTK
- Android 真机或模拟器
- iOS 真机或模拟器

每个平台覆盖：启动空库、创建两类订阅、编辑、取消、强制退出后重开、日期/数字输入、深浅色和窄屏布局。移动端额外覆盖后台恢复、旋转、软键盘和应用升级后的数据保留。

## 11. 构建与发布

- 前端统一通过 Vite 构建，Tauri 将静态资源打包进应用。
- 桌面端在对应操作系统执行构建、签名和安装包验证。
- Android 使用 Android SDK/Studio 完成构建与签名；iOS 使用 Xcode 完成构建、签名和真机验证。
- CI 至少执行格式检查、TypeScript 类型检查、领域测试和前端生产构建。
- 发布流水线按平台生成制品，并记录应用版本、数据库迁移版本和提交版本。
- 首个公开版本前验证干净安装、旧版本升级、签名后启动以及数据库路径权限。

## 12. 实施顺序

1. **工程骨架**：建立 Tauri 2、Vue 3、Vite、TypeScript 和 SQLite 插件，跑通桌面及移动开发构建。
2. **领域核心**：实现模型、校验、UTC+8 日期、金额、排序和摘要，并覆盖边界测试。
3. **持久化**：实现迁移、Repository、错误处理和重启恢复。
4. **页面流程**：完成首页、详情、新增、编辑和取消，复用原型视觉与响应式规则。
5. **双端适配**：处理触屏、安全区、软键盘、WebView 差异和平台返回行为。
6. **发布验证**：完成迁移升级、签名、安装包及各平台验收。

建议第一阶段先用一条完整链路验证技术风险：启动空 SQLite 数据库 → 新增 Token Plan → 剩余额度保存为 0 → 重启 → 编辑 → 首页重新计算，并在桌面与至少一个移动平台实际运行。

## 13. 关键决策记录

| 决策 | 结论 | 原因 |
|---|---|---|
| 双端容器 | Tauri 2 | 单套 Web 前端覆盖桌面、Android 和 iOS |
| 前端框架 | Vue 3 + Vite + TypeScript | 适合表单型应用，模板和响应式状态实现直接 |
| 业务规则位置 | 共享 TypeScript 领域层 | 避免 Rust/TypeScript 双重实现，便于测试 |
| 正式存储 | SQLite | 支持迁移、约束、可靠持久化和后续查询扩展 |
| 原生层职责 | 启动、插件、迁移和系统能力 | 保持薄原生层，降低 Rust 学习及维护成本 |
| 数据同步 | 本期不支持 | PRD 仅要求本地保存，不引入服务端和账号体系 |
| 状态管理 | 首版不强制 Pinia | 当前状态规模较小，避免不必要的架构复杂度 |

## 14. 参考资料

- [Tauri 2 官方文档](https://v2.tauri.app/start/)
- [Tauri SQL Plugin](https://v2.tauri.app/plugin/sql/)
- [Vue 3 工具链](https://vuejs.org/guide/scaling-up/tooling.html)
- [Vite 官方文档](https://vite.dev/guide/)
