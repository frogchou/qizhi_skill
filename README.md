# 栖知工作台开发套件

**把你的日常工作讲给编程智能体，让它为你搭一个能调用栖知中台的桌面工作台。**

运维接班时想先看到等着补日志的工单，研发负责人更关心哪些需求等着验收。用同一套中台，两个人可以有完全不同的首页、操作顺序和提醒方式。工作台生成后是独立项目，可以继续修改，也可以在关闭编程助手后单独运行。

[下载 Skill v0.1.0 预览版](https://github.com/frogchou/qizhi_skill/releases/download/v0.1.0/qizhi-workbench-builder-0.1.0.zip) · [版本说明与校验文件](https://github.com/frogchou/qizhi_skill/releases/tag/v0.1.0) · [直接运行示例](#直接运行示例) · [连接企业中台](#连接企业中台)

| 运维值班台 · 按工单处理 | 研发交付台 · 按阶段查看 |
| --- | --- |
| [![运维值班台的工单列表、时间线和补料表单](docs/images/operations.png)](docs/images/operations.png) | [![研发交付台的待确认、研发中和已交付三列看板](docs/images/development.png)](docs/images/development.png) |

两张截图均使用演示数据。可以先试用，无需中台账号。

## 让智能体帮你搭建

### 1. 安装 Skill

下载上方 ZIP。包内的 `qizhi-workbench-builder` 文件夹包含技能入口、使用指南、脚本和桌面模板。**请保留整个文件夹**，单独复制 `SKILL.md` 会缺少生成项目所需的文件。

| 使用的助手 | 安装方法 |
| --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | 解压后把完整文件夹放到项目的 `.agents/skills/` 或用户目录的 `~/.agents/skills/`。在对话中输入 `$qizhi-workbench-builder` 调用。 |
| [Claude Code](https://code.claude.com/docs/en/skills) | 放到项目的 `.claude/skills/` 或用户目录的 `~/.claude/skills/`。在对话中输入 `/qizhi-workbench-builder` 调用。 |
| [WorkBuddy](https://www.codebuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Skills-Market) | 打开技能管理，选择「添加技能」→「上传技能」，导入下载的 Skill ZIP 并启用。 |
| 其他能读取本地文件的助手 | 解压后告诉助手「先读取这个目录中的 SKILL.md，按其中的指引使用同目录下的资料和脚本」。 |

例如，Windows 上给当前用户的 Codex 安装后，应能找到 `%USERPROFILE%\.agents\skills\qizhi-workbench-builder\SKILL.md`。若助手没有识别到技能，先检查有无多套一层同名目录，再重新打开项目。各助手的安装和脚本权限仍需在实际使用的版本中确认。

### 2. 描述一次具体工作

把下面这段话交给助手，可以直接改成自己的岗位、习惯和交付要求。

> 使用 qizhi-workbench-builder 帮我做一个 Windows 运维值班台。每天接班我先看飞书和邮件发起的工单，最怕漏掉等我补日志的请求。请把这些工单放到最前面，右边显示处理记录。我想边查运维手册边写补充说明，切换回来时保留草稿。交班前我要核对并下载成果。
>
> 请在一个新目录生成独立项目，先用演示数据跑通，不提交真实工单。告诉我哪些数据已有来源，哪些还需要企业提供。完成后启动预览并说明如何继续修改。

如果你负责研发交付，可以这样描述。

> 使用 qizhi-workbench-builder 建一个研发交付看板。把待我确认、研发中、已交付分成三列。点开需求时，我想先看到设计约束和这一轮交付文件，再决定是否验收。没有接入代码仓库时不要展示提交或构建状态。

建议说明**什么事情触发工作、你先做哪个判断、需要查哪些材料、哪些操作必须本人确认、最后交付什么**。助手应当把这些要求和缺少的资源记录在生成项目的 `WORKBENCH.md` 中。

### 3. 试用并继续修改

运行生成的项目需要 Node.js 24 和 pnpm 11.7。可以让助手按下方命令检查环境并启动预览。运维示例里可以这样走完一张工单。

1. 确认右上角显示「演示环境」，打开「生产环境接口延迟排查」。
2. 在「处理记录」中写几句模拟日志，切到「企业知识」搜索「服务」，再返回查看草稿。
3. 点击「提交补充」，等待出现「查看并验收成果」。
4. 打开交付结果，下载「交付摘要.txt」，再点击「验收成果」→「确认通过」。工单应显示「已验收」。

浏览器演示使用合成数据，刷新会重置，不会上传选择的附件。接下来可用这句话继续修改。

> 请在现有项目里修改。把待验收工单排在待补料后面，保留我改过的颜色和快捷操作，并补上排序测试。不要重新生成整个项目。

## 直接运行示例

不安装 Skill 也可以从源码生成工作台。以下命令适用于已安装 Git、Node.js 24 和 pnpm 11.7 的 PowerShell 环境。

```powershell
git clone https://github.com/frogchou/qizhi_skill.git
Set-Location qizhi_skill
node ./skills/qizhi-workbench-builder/scripts/create.mjs ../my-workbench operations "我的值班台"
Set-Location ../my-workbench
pnpm install --frozen-lockfile
pnpm dev
```

打开 [本地预览](http://127.0.0.1:1420/)。生成命令的三个参数依次为新项目目录、岗位起点和窗口名称。想用研发看板时，把 `operations` 换成 `development`，并使用新的目录名。生成器会拒绝覆盖已有目录。

### 运行 Windows 桌面程序

桌面端还需要 Rust 工具链、Visual Studio C++ 构建工具和 WebView2。在项目目录按 `Ctrl+C` 停止上面的预览服务，再运行桌面开发命令。

```powershell
pnpm tauri dev
```

开发完成后，退出开发服务并在生成项目中构建独立程序。

```powershell
pnpm tauri build --no-bundle
```

默认输出为 `src-tauri/target/release/qizhi-workbench.exe`。若设置了 `CARGO_TARGET_DIR`，请在对应的 `release` 子目录查找。

## 连接企业中台

**浏览器预览只支持演示。** 在 Tauri 桌面窗口中打开右上角齿轮，输入企业批准的中台 HTTPS 根地址和本人普通用户令牌，点击「连接中台」。本地测试允许 HTTP 回环地址。请使用支持桌面接口的服务，单独的自动工单网关无法提供完整交互。

右上角显示「企业环境」后，先核对本人可见的工单和授权知识库。**此时提交工单、补料、停止和验收都会真实生效。** 令牌只保留在当前会话，关闭后再次启动会回到演示环境。不要把令牌粘贴到对话、源码或 Git 仓库中。

| 需要做什么 | 在哪里操作 |
| --- | --- |
| 查看待办与进度 | 打开工单查看时间线。列表按页刷新，单张工单使用 SSE 事件和定时同步。飞书、邮件工单能否看到取决于账号绑定和中台权限。 |
| 查询企业资料 | 在「企业知识」选择授权库并搜索。当前面板显示首批片段和来源。 |
| 发起新任务 | 在「新建工单」或「发起需求」中填写目标，选择一项只读能力、至多一个知识库和可选附件。采用标准执行和人工验收。 |
| 取回结果 | 在「交付成果」核对本轮内容和提醒，下载文件后决定是否验收。涉及群投递或必须预览材料的操作请返回原入口办理。 |

当前单个附件上限为 8 MiB，下载文件上限为 64 MiB。提交超时请先刷新列表核对是否受理，避免重复下单。

## 中台更新后怎么办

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

**预览版验证范围**包括独立生成项目、合成账号目录隔离、两种示例的浏览器流程、Rust 事件续读及 Windows 程序启动。尚未完成三个助手的逐一安装验证和真实企业中台联调。部署前请按[联调清单](skills/qizhi-workbench-builder/references/verification.md)核对。

[技能入口](skills/qizhi-workbench-builder/SKILL.md) · [中台接口与权限](skills/qizhi-workbench-builder/references/platform.md) · [模板与升级](skills/qizhi-workbench-builder/references/development.md) · [开发计划](PLAN.md)
