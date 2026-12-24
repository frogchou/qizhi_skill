import { invoke, isTauri } from "@tauri-apps/api/core";

export async function saveText(name: string, body: string) {
  if (isTauri()) return invoke<boolean>("save_text", { name, body });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([body], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return true;
}
export type Task = {
  id: string;
  goal: string;
  state: string;
  updatedAt: string;
  sourceSystem: string;
  executionMode?: string;
};
export type Activity = {
  id: number | string;
  message: string;
  occurredAt: string;
  taskId?: string;
};
export type Field = {
  type: string;
  enum?: unknown[];
  items?: { type: string };
  minLength?: number;
  maxLength?: number;
};
export type Question = {
  id: string;
  title: string;
  prompt: string;
  requestedAt?: string;
  previewArtifactIds?: string[];
  state: string;
  responseSchema?: { properties: Record<string, Field>; required?: string[] };
};
export type Artifact = {
  id: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  mediaType?: string;
  taskNodeId?: string;
  originalPath?: string;
  revision?: number;
};
type Planner = { mode?: string; summary?: string; intent?: string };
type NodeOutput = {
  answer?: string;
  text?: string;
  findings?: { title?: string; message?: string }[];
};
type PlanNode = {
  id: string;
  plan_id: string;
  node_key: string;
  state: string;
  display_title?: string;
  capability?: string;
  depends_on?: string[];
  parent_node_id?: string | null;
  output?: { output?: NodeOutput } | null;
};
export type Detail = {
  task: {
    id: string;
    goal: string;
    state: string;
    current_plan_version?: number;
    revision_number?: number;
    execution_mode?: string;
    source_system?: string;
  };
  revisions?: { revisionNumber: number; planVersion: number | null }[];
  plans?: {
    id: string;
    version: number;
    plan: {
      planner?: Planner;
      nodes?: { id: string; type: string; dependsOn?: string[] }[];
    };
  }[];
  planSummary?: Planner | null;
  nodes?: PlanNode[];
  activities: Activity[];
  interactions?: Question[];
  delivery?: {
    revisionNumber?: number;
    answers: { title: string; body: string; format?: "text" | "markdown" }[];
    artifactIds: string[];
    supportingArtifactIds?: string[];
    previousArtifactIds?: string[];
  };
  artifacts: Artifact[];
  currentReviewId?: string | null;
  intakeChatType?: string;
  acceptanceRounds?: {
    id: string;
    round: number;
    revision_number?: number;
    decision?: string | null;
    criteria?: { id: string; requirement: string }[];
    assessment?: {
      warning?: string;
      error?: string;
      reportedGaps?: string[];
      items?: { id: string; status: string; reason: string }[];
      deliveries?: { node: string; answer: string }[];
    };
  }[];
};
export type Capability = {
  capability: string;
  displayName: string;
  description: string;
  agentId: string;
  version: string;
  effect: string;
};
export type Dataset = { id: string; name: string };
export type Hit = {
  documentId: string;
  documentName?: string;
  title?: string;
  chunkId?: string;
  text: string;
  nextOffset?: number | null;
};
export type Page<T> = { items: T[]; nextPage: number | null };
type List<T> = { items: T[]; total: number };
export type Order = {
  goal: string;
  authorizedDatasetIds: string[];
  authorizedCapabilities: string[];
  inputIds: string[];
};
export type Args = {
  id?: string;
  offset?: number;
  body?: Record<string, unknown>;
  key?: string;
  interaction?: string;
};
export type Transport = {
  call: (op: string, args: Args) => Promise<unknown>;
  upload: (file: File, id?: string) => Promise<string>;
  preview: (id: string, file: Artifact) => Promise<ArrayBuffer>;
  download: (id: string, file: Artifact) => Promise<boolean>;
  watch?: (id: string, after: string) => Promise<string>;
};
export const native = (session: string): Transport => ({
  call: (op, args) => invoke("call", { session, op, args }),
  upload: async (file, id) => {
    if (file.size > 8 * 1024 * 1024) throw Error("单个附件上限 8 MiB");
    return invoke("upload", {
      session,
      id: id ?? null,
      name: file.name,
      data: Array.from(new Uint8Array(await file.arrayBuffer())),
    });
  },
  preview: (id, file) => invoke("preview", { session, id, file }),
  download: (id, file) => invoke("download", { session, id, file }),
  watch: (id, after) => invoke("watch", { session, id, after }),
});
export const pending = (s: string) =>
  ["awaiting_review", "awaiting_user_input"].includes(s);
export const done = (s: string) =>
  ["accepted", "succeeded", "completed", "delivered"].includes(s);
export const ended = (s: string) =>
  done(s) ||
  ["failed", "stopped", "cancelled", "planning_failed", "rejected"].includes(s);
export function phase(task: Task) {
  if (done(task.state)) return "已完成";
  if (
    ended(task.state) ||
    (pending(task.state) && task.executionMode !== "fully_autonomous")
  )
    return "待我处理";
  return "进行中";
}
export function reviewRound(d: Detail) {
  return [...(d.acceptanceRounds ?? [])]
    .sort((a, b) => b.round - a.round)
    .find(
      (r) =>
        (r.revision_number ?? 0) === (d.task.revision_number ?? 0) &&
        (d.currentReviewId === undefined || r.id === d.currentReviewId),
    );
}
export function answer(field: Field, value: string): unknown {
  if (field.enum) return JSON.parse(value);
  if (field.type === "boolean") {
    if (value !== "true" && value !== "false")
      throw Error("布尔值请填写 true 或 false");
    return value === "true";
  }
  if (field.type === "number") {
    const n = Number(value);
    if (!Number.isFinite(n)) throw Error("请填写有效数字");
    return n;
  }
  if (field.type === "array")
    return value
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => answer(field.items ?? { type: "string" }, s));
  if (field.type !== "string") throw Error("该字段请在栖知桌面办理");
  return value;
}
export class Workbench {
  transport: Transport;
  constructor(transport: Transport) {
    this.transport = transport;
  }
  async request<T>(op: string, args: Args = {}): Promise<T> {
    const data = await this.transport.call(op, args);
    if (data && typeof data === "object" && "ok" in data && data.ok === false)
      throw Error("中台未完成请求");
    return data as T;
  }
  async tasks(offset = 0) {
    const data = await this.request<List<Task>>("tasks", { offset });
    if (
      !Array.isArray(data?.items) ||
      !Number.isFinite(data.total) ||
      data.items.some((t) => !t.id || !t.state || typeof t.goal !== "string")
    )
      throw Error("工单列表格式不兼容");
    return data;
  }
  monitor(offset = 0) {
    return this.request<List<Activity>>("monitor", { offset });
  }
  deliveries(offset = 0) {
    return this.request<List<unknown>>("deliveries", { offset });
  }
  async capabilities() {
    const items = await this.request<Capability[]>("capabilities");
    if (
      !Array.isArray(items) ||
      items.some((x) => !x.capability || !x.agentId || !x.effect)
    )
      throw Error("能力目录格式不兼容");
    return items;
  }
  async datasets() {
    const result: Dataset[] = [];
    for (let page = 1; page <= 500;) {
      const data: Page<Dataset> = await this.request(
        "knowledge_datasets_list",
        { body: { page, pageSize: 20 } },
      );
      if (!Array.isArray(data?.items)) throw Error("知识库目录格式无效");
      result.push(...data.items);
      if (data.nextPage === null) return result;
      if (!Number.isSafeInteger(data.nextPage) || data.nextPage <= page) break;
      page = data.nextPage;
    }
    throw Error("知识库分页异常");
  }
  async search(datasetId: string, query: string, page = 1) {
    const data = await this.request<Page<Hit>>("knowledge_search", {
      body: { datasetId, query, page, pageSize: 5 },
    });
    if (!Array.isArray(data?.items)) throw Error("知识检索结果格式不兼容");
    return data;
  }
  documents(datasetId: string, page = 1) {
    return this.request<Page<unknown>>("knowledge_documents_list", {
      body: { datasetId, page, pageSize: 10 },
    });
  }
  read(datasetId: string, documentId: string, page = 1, offset = 0) {
    return this.request<Page<Hit>>("knowledge_document_read", {
      body: { datasetId, documentId, page, offset, pageSize: 5 },
    });
  }
  async detail(id: string) {
    const d = await this.request<Detail>("detail", { id });
    if (
      d?.task?.id !== id ||
      typeof d.task.goal !== "string" ||
      typeof d.task.state !== "string" ||
      (d.delivery &&
        (!Array.isArray(d.delivery.answers) ||
          !Array.isArray(d.delivery.artifactIds))) ||
      !Array.isArray(d.activities) ||
      !Array.isArray(d.artifacts)
    )
      throw Error("工单详情格式不兼容");
    for (const q of d.interactions ?? [])
      if (q.state === "pending" && !q.responseSchema)
        Object.assign(
          q,
          await this.request<Question>("interaction", {
            id,
            interaction: q.id,
          }),
        );
    return d;
  }
  async create(order: Order) {
    if (!order.goal.trim() || !order.authorizedCapabilities.length)
      throw Error("请填写目标并选择能力");
    const r = await this.request<{ taskId: string }>("create", {
      body: {
        ...order,
        acceptanceMode: "human_review",
        sourceSystem: "api",
        executionMode: "standard",
      },
    });
    if (!r?.taskId) throw Error("未收到工单编号，请先刷新核对");
    return r.taskId;
  }
  respond(
    id: string,
    interaction: string,
    response: Record<string, unknown>,
    inputIds: string[],
    key: string,
  ) {
    return this.request("respond", {
      id,
      interaction,
      key,
      body: { response, inputIds },
    });
  }
  review(d: Detail, key: string) {
    const current = reviewRound(d);
    if (
      d.task.state !== "awaiting_review" ||
      d.task.execution_mode === "fully_autonomous" ||
      (d.delivery &&
        (d.delivery.revisionNumber ?? 0) !== (d.task.revision_number ?? 0)) ||
      !current ||
      current.decision ||
      d.intakeChatType === "group"
    )
      throw Error("请在原入口核对验收版本和发布范围");
    return this.request("review", {
      id: d.task.id,
      key,
      body: {
        decision: "accept",
        reviewId: current.id,
        revisionNumber: d.task.revision_number ?? 0,
      },
    });
  }
  stop(id: string) {
    return this.request("stop", { id, body: {} });
  }
}
