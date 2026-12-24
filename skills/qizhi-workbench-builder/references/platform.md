# 栖知中台 v1 接口速查

适用普通用户获准访问的桌面接口。实际部署、授权和服务可用性需要联调。使用 HTTP 或 HTTPS 根地址加接口路径，可连接公网或内网域名、IPv4、IPv6 和自定义端口。使用 Bearer 令牌。HTTP 会明文传输令牌与业务数据，直接使用用户指定的协议，不跟随重定向。不要访问内部实例接口。独立自动工单网关与装配平台使用不同契约，不能把它们当成本模板的服务地址。

## 发现与知识

- GET /v1/session 核对 role。GET /v1/tasks/capability-options 返回就绪项数组，包含 capability、displayName、description、agentId、version、effect、defaultDelegation。以能力标识绑定，智能体版本由中台锁定。完整包目录、全局变更与智能体管理属于管理员范围。缺少适用场景、输入或示例时标为待确认。
- POST /v1/knowledge/knowledge_datasets_list 使用 {page:1,pageSize:20} 并循 nextPage 到 null。知识检索 POST /v1/knowledge/knowledge_search 传 datasetId、query、page、pageSize。先按授权库分别查，再按需用 knowledge_documents_list 查看文档，knowledge_document_read 传 datasetId、documentId、page、pageSize、offset 核对上下文。nextOffset 表示当前片段未完整，不能当成翻页。保留库、文档、片段标识和标题。服务失败不等于检索无结果。
- 直接检索适用于快速查证。有计划、材料或交付要求时用工单，让中台执行和留痕。模板的检索面板只展示首批片段，完整阅读和多库聚合按业务接入 SDK。

## 从下单到交付

| 业务 | 请求 | 关键语义 |
| --- | --- | --- |
| 暂存附件 | POST /v1/task-inputs/uploads | multipart 的 file 字段，返回 upload.id。飞书和邮件工单补料用 /v1/tasks/{id}/inputs/uploads |
| 新建 | POST /v1/tasks | 模板传 goal、sourceSystem=api、executionMode=standard、acceptanceMode=human_review、inputIds、authorizedCapabilities、authorizedDatasetIds。返回 taskId 和 state。空数组表示不授权，省略可能应用服务默认范围。不要假冒其他入口或自动扩大授权 |
| 列表与活动 | GET /v1/factory/tasks、/v1/factory/monitor、/v1/factory/deliveries | limit 最大 100，offset 从 0 开始，返回 items 和 total。列表为当前账号视图，渠道身份由中台绑定。聚合事件按 taskId 与事件 id 去重 |
| 详情 | GET /v1/tasks/{id} | task.state、task.source_system、task.revision_number、activities、interactions、acceptanceRounds、currentReviewId、delivery、artifacts。注意列表是 sourceSystem，详情是 source_system |
| 实时 | POST /v1/tasks/{id}/events/stream-ticket 后 GET /v1/tasks/{id}/events/stream?ticket=一次性票据 | SSE activity 事件。重连取新票，Last-Event-ID 使用最后已处理编号。不要记录带票地址。详情决定最终状态，轮询保底 |
| 补料 | POST /v1/tasks/{id}/interactions/{qid}/respond | 只处理 pending。按 responseSchema 生成 response 对象，附 inputIds 和 Idempotency-Key。同一载荷重试保留键，改内容另发键。预览资料不全时回原入口 |
| 验收 | POST /v1/tasks/{id}/review | 仅当前 awaiting_review、本人有权且非全自主时办理。提交 decision=accept、当前 reviewId、revisionNumber 与幂等键。核对 assessment.warning 和实际交付内容。群投递需要额外决定，模板留在原入口办理 |
| 取件与停止 | GET /v1/tasks/{id}/artifacts/{artifactId}、POST /v1/tasks/{id}/stop | 只下载已选交付文件并核对大小及摘要。停止前确认目标，已发生的外部效果不会自动撤回 |

401 重新连接，403 不得升权绕过，404 核对实例与版本，409 刷新轮次和详情。超时或断网时普通开单先查是否受理。不要从失败自动切换到演示环境。事务 /v1/transactions 与周期任务 /v1/schedules 应在核验对应部署后单独扩展。/v1/workbench/contract 仍是提案。
