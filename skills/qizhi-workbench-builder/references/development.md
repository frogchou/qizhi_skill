# 桌面模板与升级

使用 Node.js 24、pnpm 11.7、TypeScript、React 19、Vite、Tauri 2 和 Rust。Windows 需要 WebView2 和 MSVC C++ 构建工具。模板自包含，初始化后独立安装锁定依赖。

| 修改目标 | 入口 |
| --- | --- |
| 名称、角色、依赖 | workbench.manifest.json 与 WORKBENCH.md。operations 为分栏，development 为看板。调整 Tauri 窗口标题和打包名称时保持现有应用标识稳定 |
| 主页与样式 | src/main.tsx、src/style.css。按角色重构 Workspace，复用 DetailPane、Reply、Delivery 等组件。已有项目先检查自定义修改 |
| SDK、权限和模拟 | src/sdk.ts 中的 Workbench 和 Transport，src/demo.ts 只用合成数据。新增能力要同步 typed 方法、模拟响应、Rust route 和用例 |
| 桌面桥接 | src-tauri/src/main.rs 只接受指定操作，HTTPS 或回环地址，禁重定向。令牌仅存会话内存。浏览器预览只跑演示。附件上限 8 MiB，下载上限 64 MiB，保存时使用新文件名 |
| 验收 | tests/sdk.test.ts、e2e/flow.pw.ts、Rust tests，岗位路径改变时按真实预期更新测试 |

在新项目执行 pnpm install --frozen-lockfile，然后运行 pnpm dev 预览。pnpm test、pnpm build、pnpm e2e、cargo test --manifest-path src-tauri/Cargo.toml 分别验证协议、类型与构建、界面、桥接。需要时执行 pnpm exec playwright install chromium，已有 Chromium 可设置 QIZHI_CHROMIUM 指向其可执行文件。pnpm tauri dev 启动桌面，pnpm tauri build --no-bundle 构建程序。

## 维护与更新

- 工作台在创建工单时取最新能力和知识范围。填写 requiredCapabilities 后，可在技能目录运行 node scripts/inspect.mjs "<项目>/workbench.manifest.json"。退出码 0 表示所填标识都在就绪目录，1 是查询或格式错误，2 表示有缺项。这不验证实际执行授权、参数或全部协议版本。
- 缺项时停用相关功能并说明替代路径，切勿自动授权同名资源。能力变更不应自动改变工作台布局。企业地址和本地映射只保存在非共享环境。更换身份要清空旧数据。
- 升级时将新版技能解压到另一目录，比较 SKILL.md 版本、模板 manifest、SDK 与桥接差异。在单独目录初始化样例，逐项迁移并回归，保留原工作台的标识和定制代码。不要运行远端目录返回的升级命令。
