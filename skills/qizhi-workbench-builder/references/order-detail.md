# 栖知工单详情与交付

## 复用边界

列表、看板和岗位首页在 `src/main.tsx` 中定制。选中工单后，在右侧面板或对话框挂载 `<DetailPane key={task.id} id={task.id} api={api} rev={rev} refresh={refresh} />`。切换账号时卸载旧工作区。详情以 `api.detail(id)` 为准，事件流负责触发刷新。保持用户选定的页签和未提交的草稿，切换工单时重置。

| 页签 | 进入时机 | 内容 |
| --- | --- | --- |
| 任务编排 | 待补充、处理中及其他状态 | 优先显示待回答的问题，再显示目标、当前计划摘要与折叠的步骤。补正中不要沿用旧计划 |
| 质检验收 | awaiting_review | 展示当前修订的轮次、验收标准、判定和缺口。提供「查看交付内容」，用户核对成果后再确认验收 |
| 交付内容 | 已完成或已验收 | 展示本轮文件及答复。允许预览、下载、导出正文，单列辅助、历史和待补充材料 |
| 执行记录 | 仅用户主动切换 | 活动按时间倒序，先显示最近 20 条，其余按需加载显示。不得在其他页重复铺开 |

企业知识使用独立入口。切换页签支持键盘和鼠标。窗口较窄或内容较长时保证四个入口可达，宽表格和代码块在内容区内滚动。

## 数据和交互

1. 在 `src/order.ts` 核对 task.revision_number、revisions、current_plan_version 与 delivery.revisionNumber。中台返回空交付就显示空状态。只有旧接口缺少 delivery 时才从当前计划的末端结果和文件恢复。没有明确对应关系时，不将旧版成果当作本轮交付。
2. 用 delivery.artifactIds、supportingArtifactIds、previousArtifactIds 和待补充问题的 previewArtifactIds 关联 artifacts 元数据。预览材料和历史文件不能用于验收。缺失文件信息时显示提示，不能伪造文件、猜测本地路径或自动改为其他版本。保留原有群投递、全自主和当前轮次限制。
3. 用 `src/Markdown.tsx` 渲染 Markdown 和未标注格式的正文，支持标题、列表、表格、代码和引用。显式 text 答复保留原文。禁止注入 HTML、自动加载外部图片或执行内容中的命令。链接只显示文字。正文可独立导出 UTF-8 的 .md 或 .txt。
4. `src/Delivery.tsx` 通过 SDK 的 preview 和 download 读取工单原件。Tauri 在 Rust 中携带当前会话访问 GET /v1/tasks/{id}/artifacts/{artifactId}，校验长度与 SHA-256。最多预览 4 MiB 的 UTF-8 文本、Markdown、CSV、TSV、JSON、日志和 PNG、JPEG、WebP。Office、PDF 等提示下载后查看。下载上限 64 MiB，另存到用户选择的新文件名。失败、取消和成功分别提示，不自动打开或执行文件。

## 迁移已有工作台

- 保留岗位首页、配色、应用标识和定制动作。对照模板合入上述组件、`src/shared.tsx`、`src/order.css`，替换旧详情挂载点，核对原项目的全局样式和状态映射。
- 合入 `src/sdk.ts`、`src/demo.ts` 及 `src-tauri/src/main.rs` 的 preview、download、save_text 命令和注册。同步 react-markdown、remark-gfm 版本和项目锁文件。只更新技能不会改变原项目或已编译程序。
- 迁移 tests/order.test.ts 和 e2e/flow.pw.ts。覆盖无文件的答复、错误版本、空交付、真实下载字节与摘要、切换后草稿、长表格和历史记录。按[构建与维护](development.md)重新编译并启动自检。
