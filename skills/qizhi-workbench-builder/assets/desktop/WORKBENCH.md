# 个人工作台

在这个目录运行 `node scripts/build-exe.mjs` 可重新生成 Windows Release EXE。脚本会安装锁定依赖、构建前端和桌面程序，单独启动 EXE 自检。成功后双击 `release` 目录中以工作台名称命名的文件。运行环境需要 WebView2，不需要本地开发服务器。
按实际工作补充这里的设计记录。项目名、角色和依赖见 workbench.manifest.json。

- 用户一天中首先需要判断什么？哪些动作要本人确认？
- 用一条合成案例记录从触发、材料、判断、异常到交付的完整过程。
- 为各模块记录中台来源、口径、刷新条件、缺失资源与降级行为。
- 按实际工作选择布局，清单中的 layout 控制列表或看板，src/scenario.json 保存标题和合成材料。修改岗位时同步调整任务、补料、知识来源与成果示例。演示内容不代表企业真实制度。
- 编辑 src/main.tsx 与 src/style.css 定制布局，src/sdk.ts 维护协议，src/demo.ts 维护合成数据。勿将真实数据或令牌放在源码、文档和测试中。
- 工单详情复用 src/OrderDetail.tsx，默认依次保留「任务编排」「质检验收」「交付内容」「执行记录」。记录仅在选中后按需显示。src/order.ts 负责按版本归类，src/Markdown.tsx 排版正文，src/Delivery.tsx 提供文件预览、原件下载和正文导出。修改后回归四个页签和保存内容。

构建需要 Node.js 24、pnpm 11.7、Rust、Windows C++ 构建工具和 WebView2。每次启动默认演示，在设置中手动连接企业中台，令牌不落盘。开发时可用 `pnpm dev` 预览，使用 `pnpm test`、`pnpm build`、`pnpm e2e` 和 `cargo test --manifest-path src-tauri/Cargo.toml` 回归。端到端测试需安装 Playwright Chromium。
