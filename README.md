# 续订簿

续订簿是面向服务器和 Token Plan 的 macOS 订阅管理应用，支持到期总览、续费金额汇总、分类筛选、新增和编辑。金额使用人民币，日期和时间按 UTC+8 记录。正式应用首次启动时显示空列表，订阅保存在本机的 SQLite 数据库中。

## 开发

需要 Node 24 LTS、pnpm 9.5、Rust 1.94 或更新版本，以及 Xcode Command Line Tools。安装 Node 后，可通过 Corepack 或 npm 安装 `package.json` 指定的 pnpm 版本。首次配置 Mac 可使用以下命令。

```sh
xcode-select --install
rustup update stable
rustup target add aarch64-apple-darwin x86_64-apple-darwin
pnpm install --frozen-lockfile
```

- `pnpm tauri dev` 启动 macOS 应用及其开发服务器。关闭窗口后仍可从 Dock 恢复，用 ⌘Q 退出应用。
- `pnpm dev` 启动浏览器版，使用系统日期和浏览器本地存储。
- `pnpm dev:demo` 启动演示版，使用 2026-11-28 和原型的五条示例数据。也可设置 `VITE_DEMO=1` 启用演示模式。演示数据存放在独立的浏览器或 WebView 本地存储中。
- [可点击原型](prototype/subscription-prototype.html)、[技术概览](tech_spec.md)和[实施细节](tech_detail.md)提供设计与实现依据。

## 验证

```sh
pnpm lint
pnpm format:check
pnpm build
pnpm test
pnpm exec playwright install webkit
pnpm test:e2e
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo check --manifest-path src-tauri/Cargo.toml --locked --features tauri/custom-protocol
```

WebKit 端到端测试在 1280 和 480 像素视口各跑一遍。

| PRD 验收项                                       | 端到端测试                                   |
| ------------------------------------------------ | -------------------------------------------- |
| 首页排序、金额、周期、筛选和独立摘要             | [home](tests/e2e/home.spec.ts)               |
| 服务器新增、取消、编辑、续费状态、排序及摘要更新 | [server](tests/e2e/server.spec.ts)           |
| Token Plan 新增、取消、编辑、零额度与重置时间    | [token](tests/e2e/token.spec.ts)             |
| 字段校验、错误聚焦、取消、快捷键及窄窗保存栏     | [validation](tests/e2e/validation.spec.ts)   |
| 刷新、切换窗口宽度、编辑预填和预计扣款的保留规则 | [persistence](tests/e2e/persistence.spec.ts) |

### 原型样式迁移

| 原型区域                                 | 应用中的位置             |
| ---------------------------------------- | ------------------------ |
| `--sb-*` 色彩和系统外观                  | `src/styles/tokens.css`  |
| 字体、元素基础样式和焦点                 | `src/styles/base.css`    |
| 顶栏、列表、详情表单、630px 断点与保存栏 | `src/styles/layout.css`  |
| 摘要时间轴、续费状态、额度进度条         | 对应组件的 `scoped` 样式 |

## macOS 打包和发布

```sh
pnpm tauri build --target universal-apple-darwin -- --locked
```

产物位于 `src-tauri/target/universal-apple-darwin/release/bundle/`，最低系统版本为 macOS 13。当前 bundle identifier 为 `com.subscriptionadmin.renewbook`，首次对外发布前需确认。标识符决定应用数据目录，发布后更换需要迁移已有数据库。

推送 `v*` 标签会触发 [macOS Release](.github/workflows/release.yml)。流水线用 Developer ID Application 证书签名、通过 Apple 公证并验证产物，再生成 Release 草稿。仓库需要以下 Secrets。

| Secret                               | 值                                                            |
| ------------------------------------ | ------------------------------------------------------------- |
| `APPLE_CERTIFICATE`                  | Developer ID Application 签名证书的 Base64 编码 `.p12`        |
| `APPLE_CERTIFICATE_PASSWORD`         | `.p12` 密码                                                   |
| `APPLE_SIGNING_IDENTITY`             | 证书签名标识                                                  |
| `APPLE_API_ISSUER` / `APPLE_API_KEY` | App Store Connect 公证密钥的 issuer ID 和 key ID              |
| `APPLE_API_KEY_P8`                   | `.p8` 文件内容，流水线写入临时目录并设置 `APPLE_API_KEY_PATH` |
| `APPLE_TEAM_ID`                      | Apple Developer Team ID                                       |

### 原生冒烟清单

在 Apple Silicon 和 Intel Mac 上覆盖最低支持系统与最新版 macOS。记录机型、系统版本、包版本和结果。

- [ ] 从磁盘镜像安装后打开应用，确认 Gatekeeper 验证通过。
- [ ] 新增并编辑两类订阅，取消未保存的修改，退出并重启检查 SQLite 数据。
- [ ] 调至最小窗口 400 × 560，确认日期、时间和固定保存栏可操作。
- [ ] 验证 ⌘N、⌘E、⌘S、Enter、Esc、⌘[ 和原生编辑菜单。
- [ ] 关闭窗口后从 Dock 恢复，切换系统深浅色。
- [ ] 确认数据库位于 `~/Library/Application Support/com.subscriptionadmin.renewbook/subscriptions.db`。

2026-11-29 在 Apple Silicon、macOS 15.7.9 上验证了正式模式空库启动、两类订阅新增和编辑、取消、SQLite 持久化、窄窗口保存，以及原生编辑菜单。通过 ⌘W 关闭窗口后，重新激活应用可恢复原页面。Dock 图标点击、Intel 和 macOS 13 实机验收仍待验证。当前本地包使用临时签名，正式发布需配置 Developer ID 并通过公证。

### WebView 兼容性

最低支持版本以该版本系统内的 WKWebView 验收为准。构建时用 PostCSS 生成 `light-dark()` 的媒体查询兼容样式。表单封装独立的原生日期和时间控件，金额格式化按整数分处理，Geist 随应用打包。

| 环境                                | 深浅色     | 日期时间控件                            | 整数金额   | 本地 Geist |
| ----------------------------------- | ---------- | --------------------------------------- | ---------- | ---------- |
| macOS 15.7.9 上的 Playwright WebKit | 通过       | 日期和时间可填写，识别 `datetime-local` | ¥656       | 正常加载   |
| macOS 13 WKWebView                  | 待实机验证 | 待实机验证                              | 待实机验证 | 待实机验证 |

## 数据库升级

使用新编号追加 SQL 迁移，并在 `src-tauri/src/lib.rs` 注册。保持已经发布的迁移文本和编号。升级验证时，用 SQLite 的 `.backup` 命令复制上一版的数据库，在测试环境中保留副本，用新应用启动并验证迁移版本、记录数量和关键字段。随后新增、编辑并重新打开，验证新旧记录都可读取和保存。
