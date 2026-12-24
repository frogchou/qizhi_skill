# 栖知工作台开发套件

**把你的日常工作讲给编程智能体，拿到一个能双击运行的 Windows 工作台 EXE 和一份可继续修改的源码。**

## 一句话安装 Skill

**把下面这句话复制给你的 Agent（Codex、WorkBuddy、Claude Code 等），让它一键安装 Skill。**

```text
请从 https://github.com/frogchou/qizhi_skill/releases/download/v0.1.3/qizhi-workbench-builder-0.1.3.zip 下载栖知工作台 Skill，按你支持的方式为当前用户安装完整的 qizhi-workbench-builder 文件夹，并检查 SKILL.md、scripts 和 assets 是否可用。
```

如果助手只能通过界面导入技能，请按下方[手动安装说明](#手动安装-skill)上传 ZIP。安装 Skill 本身不会创建工作台。

## 使用示例

**安装后，再把下面这段话发给同一个 Agent。** 把岗位、工作习惯和想看到的内容换成你自己的即可。

```text
请用 qizhi-workbench-builder 为我做一个名叫“财务工作台”的 Windows 工作台。
我负责核对报销材料，想先看到还缺票据或出差事由的单子。
点开一张单子后，我要查报销流程、补充说明，最后下载核对摘要。
先用演示数据验证，不要提交真实工单。完成后请直接交付能双击运行的 EXE 和源码目录。
```

完成后，打开助手返回的 `release/财务工作台.exe`。程序首次启动进入演示环境，无需中台账号。**构建端**需要 Windows、Node.js 24、pnpm 11.7、Rust、MSVC C++ 构建工具和 WebView2。**运行端**需要兼容的 Windows 和 WebView2，无需安装编程助手、Node.js、Rust 或启动开发服务器。

默认从通用工作台开始，按你的工作内容设计。财务和文员是两个可选示例，只有选择对应岗位时才会把那一套演示资料复制到新项目。你也可以描述其他岗位，无需沿用示例的页面布局。

[下载 Skill v0.1.3 预览版](https://github.com/frogchou/qizhi_skill/releases/download/v0.1.3/qizhi-workbench-builder-0.1.3.zip) · [版本说明与校验文件](https://github.com/frogchou/qizhi_skill/releases/tag/v0.1.3) · [直接运行示例](#直接运行示例) · [连接企业中台](#连接企业中台)

| 财务 · 核对报销材料 | 文员 · 整理日常事务 |
| --- | --- |
| [![财务工作台核对差旅报销单和补充出差事由](docs/images/finance.png)](docs/images/finance.png) | [![文员工作台的通知、纪要和归档事项](docs/images/clerk.png)](docs/images/clerk.png) |

两张截图均使用演示数据。可以先试用，无需中台账号。

## 工单详情默认怎么展示

从 v0.1.3 开始，用户只需描述岗位需求，工单详情就会沿用栖知桌面的四个页签。定制首页布局时，智能体可以直接复用[详情组件](skills/qizhi-workbench-builder/assets/desktop/src/OrderDetail.tsx)。

| 页签 | 打开后能看到什么 |
| --- | --- |
| 任务编排 | 进行中的工单默认打开此页。先处理需要补充的材料，再按需展开计划步骤 |
| 质检验收 | 待验收的工单默认打开此页。核对质检标准、判定和缺口后，点击「查看交付内容」 |
| 交付内容 | 已完成的工单默认打开此页。阅读排版后的 Markdown，导出答复正文，预览或下载交付文件。辅助材料和历史版本分别列出 |
| 执行记录 | 主动打开后才展示时间线。先看最近 20 条，再按需查看更多 |

[![财务工作台中独立展示的交付内容和文件操作](docs/images/delivery.png)](docs/images/delivery.png)

支持直接预览 4 MiB 以内的 Markdown、UTF-8 文本、CSV、TSV、JSON、日志和 PNG、JPEG、WebP 图片。Office、PDF 等文件请下载后用本机应用打开。原件下载上限 64 MiB，程序核对大小和 SHA-256 后保存到新文件。只有文字答复时，点击「导出正文」可保存为 Markdown 或纯文本。

### 升级已有工作台

更新 Skill 后，打开原工作台的源码目录，把下面的话复制给智能体。已生成的 EXE 需要重新编译才会包含这些改动。

```text
请用新版 qizhi-workbench-builder，按 references/order-detail.md 升级当前项目的工单详情。
保留我的首页、配色和业务操作，合入四个页签、Markdown 显示、交付物预览、下载及正文导出。
用演示数据验证，不提交真实工单。重新编译并自检，给我新版 EXE 路径。
```

## 手动安装 Skill

下载上方 ZIP。包内的 `qizhi-workbench-builder` 文件夹包含技能入口、使用指南、脚本和桌面模板。**请保留整个文件夹**，单独复制 `SKILL.md` 会缺少生成项目所需的文件。

| 使用的助手 | 安装方法 |
| --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | 解压后把完整文件夹放到项目的 `.agents/skills/` 或用户目录的 `~/.agents/skills/`。在对话中输入 `$qizhi-workbench-builder` 调用。 |
| [Claude Code](https://code.claude.com/docs/en/skills) | 放到项目的 `.claude/skills/` 或用户目录的 `~/.claude/skills/`。在对话中输入 `/qizhi-workbench-builder` 调用。 |
| [WorkBuddy](https://www.codebuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Skills-Market) | 打开技能管理，选择「添加技能」→「上传技能」，导入下载的 Skill ZIP 并启用。 |
| 其他能读取本地文件的助手 | 解压后告诉助手「先读取这个目录中的 SKILL.md，按其中的指引使用同目录下的资料和脚本」。 |

例如，Windows 上给当前用户的 Codex 安装后，应能找到 `%USERPROFILE%\.agents\skills\qizhi-workbench-builder\SKILL.md`。若助手没有识别到技能，先检查有无多套一层同名目录，再重新打开项目。各助手的安装和脚本权限仍需在实际使用的版本中确认。

## 换一个岗位试试

如果你是办公室文员，可以这样描述。

```text
请用 qizhi-workbench-builder 做一个文员工作台，按待我处理、进行中和已完成整理日常事务。
我经常要写会议通知和整理纪要。通知缺少会议地点时提醒我补充，生成草稿后等我确认，不自动发送。
请构建并验证 Windows EXE，给我程序和源码路径。
```

建议说明**什么事情触发工作、你先做哪个判断、需要查哪些材料、哪些操作必须本人确认、最后交付什么**。助手应当把这些要求和缺少的资源记录在生成项目的 `WORKBENCH.md` 中。

## 试用并继续修改

双击工作台 EXE 后，在财务示例里可以这样走完一张工单。

1. 确认右上角显示「演示环境」，打开「核对差旅报销单」。
2. 在「任务编排」填写「参加项目交流会」，打开「企业知识」搜索「差旅报销」，关闭搜索窗口后核对草稿。
3. 点击「提交补充」，等工单进入「待验收」，打开「质检验收」核对结果。
4. 点击「查看交付内容」，预览并下载「交付摘要.md」，或用「导出正文」单独保存答复。
5. 点击「验收成果」→「确认通过」。工单应显示「已验收」。需要追溯时再打开「执行记录」。

演示模式使用合成数据，重启会重置，不会上传选择的附件。接下来可用这句话继续修改。

> 请在现有项目里修改。把缺少材料的单子排在待验收的单子前面，保留我改过的颜色和快捷操作，并补上排序测试。不要重新生成整个项目。

## 直接运行示例

如果你喜欢命令行，可以在满足上述构建条件并安装 Git 的 Windows 电脑上打开 PowerShell，直接从源码生成示例。首次编译需要下载依赖，请等待出现「已验证 Windows Release 程序」。

```powershell
git clone https://github.com/frogchou/qizhi_skill.git
Set-Location qizhi_skill
node ./skills/qizhi-workbench-builder/scripts/create.mjs ../my-workbench finance "财务工作台"
```

生成命令的三个参数依次为新项目目录、岗位起点和工作台名称。上述命令生成 `../my-workbench/release/财务工作台.exe`。其他岗位可换用 `general`（默认通用模板）或 `clerk`（文员示例），并使用新的目录名和工作台名称。生成项目中的 `src/scenario.json` 保存合成数据，`workbench.manifest.json` 的 `layout` 独立控制列表或看板。生成器拒绝覆盖已有项目。

构建会在只放有 EXE 的目录启动一次自检。演示数据和界面加载成功后窗口自动退出，脚本输出文件的绝对路径。正常双击不会触发自检退出。若无法编译或验证，请检查缺失依赖及日志，修复后进入刚才的项目目录重新运行构建，**不要重复初始化**。

```powershell
Set-Location ../my-workbench
node scripts/build-exe.mjs
```

只想生成源码再定制时，在 `create.mjs` 命令末尾加 `--source-only`。前端预览可在生成项目中运行 `pnpm install --frozen-lockfile` 和 `pnpm dev`，访问 [本地预览](http://127.0.0.1:1420/)。修改后仍需执行上面的构建命令才能得到新版 EXE。

## 连接企业中台

**浏览器预览只支持演示。** 在 Tauri 桌面窗口中打开右上角齿轮，输入中台根地址和本人普通用户令牌，点击「连接中台」。支持 **HTTP 和 HTTPS，公网和内网均可**。可以填写域名、IPv4 或带方括号的 IPv6 地址和端口，例如 `http://work.example.com:3010`。请勿在地址后附加 `/v1`、账号或令牌。请使用支持桌面接口的服务，单独的自动工单网关无法提供完整交互。

**HTTP 会明文传输令牌、资料和工单内容。** 公网连接建议使用 [HTTPS](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security)，客户端会保留你填写的协议。通过 `QIZHI_URL` 查询能力也适用相同的地址规则。

右上角显示「企业环境」后，先核对本人可见的工单和授权知识库。**此时提交工单、补料、停止和验收都会真实生效。** 令牌只保留在当前会话，关闭后再次启动会回到演示环境。不要把令牌粘贴到对话、源码或 Git 仓库中。

| 需要做什么 | 在哪里操作 |
| --- | --- |
| 查看待办与进度 | 打开工单查看时间线。列表按页刷新，单张工单使用 SSE 事件和定时同步。飞书、邮件工单能否看到取决于账号绑定和中台权限。 |
| 查询企业资料 | 在「企业知识」选择授权库并搜索。当前面板显示首批片段和来源。 |
| 发起新任务 | 在「新建工单」中填写目标，选择一项只读能力、至多一个知识库和可选附件。采用标准执行和人工验收。 |
| 取回结果 | 在「交付内容」核对本轮内容和提醒，下载文件后决定是否验收。涉及群投递或必须预览材料的操作请返回原入口办理。 |

当前单个附件上限为 8 MiB，下载文件上限为 64 MiB。提交超时请先刷新列表核对是否受理，避免重复下单。

## 中台更新后怎么办

早于 v0.1.2 的工作台若需支持公网或 HTTP，还应把新版 [Rust 连接校验](skills/qizhi-workbench-builder/assets/desktop/src-tauri/src/main.rs) 中的 `origin` 函数和连接提示合入原项目，再运行 `node scripts/build-exe.mjs`。升级 Skill 不会改动已有 EXE。

新建工单时会重新读取就绪能力和授权知识库。企业增加资源通常无需重装 Skill。若要调整页面，直接让助手修改已有项目。接口不兼容时，先比较新版 SDK 与项目中的实现，再迁移和测试。安装新 Skill 不会自动覆盖已生成的工作台。

在企业允许的开发环境中预先配置 `QIZHI_URL` 和 `QIZHI_TOKEN`，可从本仓库根目录运行只读检查。桌面端手动输入的凭据不会传给这些脚本。

```powershell
node ./skills/qizhi-workbench-builder/scripts/inspect.mjs
node ./skills/qizhi-workbench-builder/scripts/inspect.mjs ../my-workbench/workbench.manifest.json
```

默认输出角色、就绪能力数、知识库数和缺项数。只有允许助手查看企业目录信息时才加 `--details`。退出码 `0` 表示声明的能力没有缺项，`1` 表示查询或格式错误，`2` 表示有缺项。检查只覆盖 `requiredCapabilities` 中列出的标识，实际执行权限仍由中台决定。

## 开发与验证

模板采用 Tauri 2、Rust、React 19、TypeScript 和 Vite。接口封装位于 [src/sdk.ts](skills/qizhi-workbench-builder/assets/desktop/src/sdk.ts)，桌面桥接位于 [src-tauri/src/main.rs](skills/qizhi-workbench-builder/assets/desktop/src-tauri/src/main.rs)。在仓库根目录运行以下命令进行测试和打包。打包脚本仅需 Python 3.10+ 标准库。

```powershell
node --test tests/skill.test.mjs
python tooling/package.py
Set-Location skills/qizhi-workbench-builder/assets/desktop
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm e2e
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

输出的 Skill ZIP 和 SHA-256 文件位于仓库的 `release/` 目录。已安装 Chromium 时可设置 `QIZHI_CHROMIUM` 指向其可执行文件并跳过浏览器安装。新增模板文件时请同步维护打包和初始化脚本。

在可启动桌面程序的 Windows 构建机上，可以从仓库根目录执行下面的集成测试。它会生成真实 EXE，将其单独复制到空目录，核对首页加载和项目名称，并验证错误的名称会被拒绝。

```powershell
$env:QIZHI_TEST_EXE = "1"
node --test tests/windows-exe.test.mjs
```

**预览版验证范围**包括独立生成项目、合成账号目录隔离、两种示例的浏览器流程、Markdown 渲染、预览、下载及导出内容核对、本机模拟中台的文件校验、Rust 事件续读及 Windows Release EXE 首页启动自检。尚未完成三个助手的逐一安装验证和真实企业中台联调。部署前请按[联调清单](skills/qizhi-workbench-builder/references/verification.md)核对。

[技能入口](skills/qizhi-workbench-builder/SKILL.md) · [中台接口与权限](skills/qizhi-workbench-builder/references/platform.md) · [工单详情规范](skills/qizhi-workbench-builder/references/order-detail.md) · [模板与升级](skills/qizhi-workbench-builder/references/development.md) · [开发计划](PLAN.md)
