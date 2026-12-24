# 个人工作台
按实际工作补充这里的设计记录。项目名、角色和依赖见 workbench.manifest.json。

- 用户一天中首先需要判断什么？哪些动作要本人确认？
- 用一条合成案例记录从触发、材料、判断、异常到交付的完整过程。
- 为各模块记录中台来源、口径、刷新条件、缺失资源与降级行为。
- 初始示例以普通账号为基线。运维按待办分流，研发按交付阶段看板查看。工单状态不能代表监控或代码部署状态。
- 编辑 src/main.tsx 与 src/style.css 定制布局，src/sdk.ts 维护协议，src/demo.ts 维护合成数据。勿将真实数据或令牌放在源码、文档和测试中。

Node 24 和 pnpm 11 下运行 `pnpm install --frozen-lockfile`，`pnpm dev` 为浏览器模拟预览。安装 Rust、Windows C++ 构建工具与 WebView2 后用 `pnpm tauri dev` 连接企业中台。每次启动默认演示，需要在设置中手动连接。令牌不落盘。使用 `pnpm test`、`pnpm build`、`pnpm e2e` 和 `cargo test --manifest-path src-tauri/Cargo.toml` 回归。端到端测试需安装 Playwright Chromium。用 `pnpm tauri build --no-bundle` 构建独立程序。
