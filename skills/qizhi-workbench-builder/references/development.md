# 桌面模板与升级

使用 Node.js 24、pnpm 11.7、TypeScript、React 19、Vite、Tauri 2 和 Rust。Windows 需要 WebView2 和 MSVC C++ 构建工具。模板自包含，初始化后独立安装锁定依赖。

| 修改目标 | 入口 |
| --- | --- |
| 名称、角色、依赖 | workbench.manifest.json 与 WORKBENCH.md。layout 可设为 list 或 board，独立于岗位。生成项目只包含一个 src/scenario.json，按需修改标题和合成内容。调整 Tauri 窗口标题和打包名称时保持现有应用标识稳定 |
| 主页与样式 | src/main.tsx、src/style.css。按岗位调整 Workspace，保留工单打开入口和自检。已有项目先检查自定义修改 |
| 工单详情 | 复用 src/OrderDetail.tsx，按[详情规范](order-detail.md)合入交付、Markdown、样式与共享组件。默认保留四个页签 |
| SDK、权限和模拟 | src/sdk.ts 中的 Workbench 和 Transport，src/demo.ts 只用合成数据。新增能力要同步 typed 方法、模拟响应、Rust route 和用例 |
| 桌面桥接 | src-tauri/src/main.rs 支持 HTTP 和 HTTPS 的公网、内网和回环根地址。只接受指定操作，禁重定向。令牌仅存会话内存。浏览器预览只跑演示。附件上限 8 MiB，下载上限 64 MiB，保存时使用新文件名 |
| 验收 | tests/sdk.test.ts、e2e/flow.pw.ts、Rust tests，岗位路径改变时按真实预期更新测试 |

## Windows EXE 构建

- 从技能目录运行 `node scripts/create.mjs "<绝对新目录>" general "个人工作台"` 即可生成项目并编译。finance 和 clerk 分别提供简单的费用核对、日常事务示例。需要先定制代码则在最后加 `--source-only`，定制后在项目根目录执行 `node scripts/build-exe.mjs`。可重复执行该构建命令，无需重新初始化。
- 脚本使用 pnpm 锁文件安装依赖，执行类型检查和前端构建，用 Cargo 的 release 配置和 tauri/custom-protocol 将前端嵌入 EXE。根据本次 Cargo 返回的路径取件，即使设置了 CARGO_TARGET_DIR 也统一交付到项目内的 release 目录。名称来自 workbench.manifest.json 的 name，非法字符会被处理。以命令实际输出的绝对路径为准。
- 启动自检在只放 EXE 的目录运行。保留 src/main.tsx 中首页就绪通知及 src-tauri/src/main.rs 中 workbench_ready 命令。若替换首页，在演示数据加载且主界面挂载后发送同样的通知，传入实际项目名称。自检进程成功时专用退出码为 42，外层构建脚本成功退出码为 0。普通双击启动不会触发自检退出。
- 遇到编译、锁文件、WebView2 或自检错误时修复原因后重新运行构建命令。替换同名 EXE 前关闭用户正在运行的旧版。不能因 release 目录内存在旧文件而宣称交付成功。
- 旧版项目迁移时先检查定制差异，再从新版模板合入 scripts/build-exe.mjs、前端就绪通知、Rust 命令及注册，核对包名、窗口名称与自检匹配，保留用户现有功能和应用标识。绝不覆盖整个项目。

pnpm dev 和 pnpm tauri dev 仅供开发预览。pnpm test、pnpm e2e、cargo test --locked --manifest-path src-tauri/Cargo.toml 分别验证协议、界面与桥接。需要时执行 pnpm exec playwright install chromium，已有 Chromium 可设置 QIZHI_CHROMIUM 指向其可执行文件。

## 维护与更新

- 工作台在创建工单时取最新能力和知识范围。填写 requiredCapabilities 后，可在技能目录运行 node scripts/inspect.mjs "<项目>/workbench.manifest.json"。退出码 0 表示所填标识都在就绪目录，1 是查询或格式错误，2 表示有缺项。这不验证实际执行授权、参数或全部协议版本。
- 缺项时停用相关功能并说明替代路径，切勿自动授权同名资源。能力变更不应自动改变工作台布局。企业地址和本地映射只保存在非共享环境。更换身份要清空旧数据。
- 升级时将新版技能解压到另一目录，比较 SKILL.md 版本、模板 manifest、SDK 与桥接差异。在单独目录初始化样例，逐项迁移并回归，保留原工作台的标识和定制代码。不要运行远端目录返回的升级命令。
