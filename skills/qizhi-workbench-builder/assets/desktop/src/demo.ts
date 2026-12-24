import { saveText } from "./sdk";
import type { Task, Detail, Transport } from "./sdk";
import scenario from "./scenario.json";
export function demo(): Transport {
  const stamp = (minutes = 0) =>
    new Date(Date.now() - minutes * 60000).toISOString();
  const { names, initial } = scenario;
  const states = [
    "awaiting_user_input",
    "running",
    "accepted",
    "failed",
    "awaiting_review",
  ];

  const tasks: Task[] = [],
    details = new Map<string, Detail>();
  let sequence = 134;
  function add(
    goal: string,
    state: string,
    minutes: number,
    sourceSystem: string,
    id: string,
  ) {
    const updatedAt = stamp(minutes);
    tasks.push({ id, goal, state, updatedAt, sourceSystem });
    const d: Detail = {
      task: {
        id,
        goal,
        state,
        source_system: sourceSystem,
        revision_number: 0,
      },
      planSummary: { summary: scenario.capability },
      plans: [{ id: "p1", version: 1, plan: {} }],
      nodes: [
        {
          id: "n1",
          node_key: "prepare",
          plan_id: "p1",
          display_title: "整理材料",
          state: "completed",
        },
        {
          id: "n2",
          node_key: "result",
          plan_id: "p1",
          display_title: "生成交付内容",
          state,
        },
      ],
      activities: [
        {
          id: 1,
          message: "已受理 · 工单已创建",
          occurredAt: stamp(minutes + 10),
        },
        {
          id: 2,
          message:
            "处理中 · " +
            (state === "awaiting_user_input"
              ? scenario.progress
              : "正在整理资料"),
          occurredAt: stamp(minutes + 5),
        },
      ],
      artifacts: [],
    };
    details.set(id, d);
    if (state === "awaiting_user_input") ask(d);
    if (state === "awaiting_review" || state === "accepted") deliver(d);
    if (state === "failed")
      d.activities.push({
        id: 3,
        message: "执行失败 · 示例数据源不可用",
        occurredAt: updatedAt,
      });
    return d;
  }
  function ask(d: Detail) {
    d.interactions = [
      {
        id: "q1",
        requestedAt: tasks.find((t) => t.id === d.task.id)?.updatedAt,
        title:
          "待补充 · " +
          (d.task.id.startsWith("QZ-DEMO-") ? "请补充说明" : scenario.question),
        prompt: d.task.id.startsWith("QZ-DEMO-")
          ? "请补充本次工作的要求或参考材料。"
          : scenario.prompt,
        state: "pending",
        responseSchema: {
          properties: { answer: { type: "string" } },
          required: ["answer"],
        },
      },
    ];
  }
  function deliver(d: Detail, reply = "") {
    const sampleIndex = names.indexOf(d.task.goal.split("\n")[0]);
    const output =
      (scenario.outputs as Record<string, string>)[String(sampleIndex)] ??
      (sampleIndex === 0 ? scenario.summary : "材料已整理，供本人核对。");
    d.currentReviewId = "r1";
    d.acceptanceRounds = [
      {
        id: "r1",
        round: 1,
        decision: d.task.state === "accepted" ? "accept" : null,
        criteria: [{ id: "result", requirement: "包含工作目标与处理结果" }],
        assessment: {
          items: [
            {
              id: "result",
              status: "passed",
              reason: "已生成**交付摘要**，请核对具体内容。",
            },
          ],
        },
      },
    ];
    if (d.task.state === "accepted") d.currentReviewId = null;
    const body = [
      "## 工作目标",
      d.task.goal.split("\n")[0],
      reply && "### 补充说明",
      reply,
      "### 处理结果",
      output,
    ]
      .filter(Boolean)
      .join("\n\n");
    d.delivery = {
      answers: [
        {
          title: "交付摘要（演示）",
          body,
          format: "markdown",
        },
      ],
      artifactIds: ["a1"],
    };
    d.artifacts = [
      {
        id: "a1",
        fileName: "交付摘要.md",
        mediaType: "text/markdown",
        sizeBytes: new TextEncoder().encode(body).length,
        sha256: "",
      },
    ];
  }
  names.forEach((name, i) =>
    add(
      name + (i === 0 ? "\n" + initial : ""),
      states[i],
      [3, 54, 109, 800, 1350][i],
      ["feishu", "scheduled", "email", "api", "qizhi_desktop"][i],
      "QZ-" +
        stamp().slice(0, 10).replaceAll("-", "") +
        "-0" +
        [134, 129, 123, 117, 109][i],
    ),
  );
  function change(d: Detail, state: string, message: string) {
    d.task.state = state;
    if (d.nodes) d.nodes[1].state = state;
    const task = tasks.find((t) => t.id === d.task.id)!;
    task.state = state;
    task.updatedAt = stamp();
    d.activities.push({
      id: d.activities.length + 1,
      message,
      occurredAt: task.updatedAt,
    });
  }
  return {
    async call(op, a) {
      const d = details.get(a.id ?? "");
      switch (op) {
        case "tasks":
          return {
            items: structuredClone(
              tasks.slice(a.offset ?? 0, (a.offset ?? 0) + 50),
            ),
            total: tasks.length,
          };
        case "monitor":
          return {
            items: [...details.values()].flatMap((t) =>
              t.activities.map((e) => ({ ...e, taskId: t.task.id })),
            ),
            total: tasks.length * 2,
          };
        case "capabilities":
          return [
            {
              capability: "sample.analyze",
              displayName: scenario.capability,
              agentId: "sample",
              version: "1.0",
              effect: "read",
              description: "合成案例，仅供演示",
            },
          ];
        case "knowledge_datasets_list":
          return {
            items: [
              {
                id: "manual",
                name: scenario.library,
              },
            ],
            nextPage: null,
          };
        case "knowledge_search":
        case "knowledge_document_read":
          return {
            items: [
              {
                documentId: "sample-1",
                chunkId: "01",
                title: scenario.article,
                text: "演示摘录 · " + scenario.excerpt,
              },
            ],
            nextPage: null,
          };
        case "create": {
          const taskId = "QZ-DEMO-" + ++sequence;
          const order = add(
            String(a.body?.goal),
            "awaiting_user_input",
            0,
            "api",
            taskId,
          );
          order.activities = [
            { id: 1, message: "已受理 · 工单已创建", occurredAt: stamp() },
          ];
          tasks.unshift(tasks.pop()!);
          return { taskId };
        }
      }
      if (!d) throw Error("工单不存在");
      switch (op) {
        case "detail":
          return structuredClone(d);
        case "respond":
          if (d.task.state !== "awaiting_user_input")
            throw Error("补充请求已处理");
          d.interactions = [];
          change(d, "running", "已收到补充材料 · 正在核验");
          setTimeout(() => {
            if (d.task.state === "running") {
              const response = a.body?.response as
                { answer?: string } | undefined;
              deliver(d, response?.answer);
              change(d, "awaiting_review", "已生成成果 · 请核对交付内容");
            }
          }, 950);
          return {};
        case "stop":
          d.interactions = [];
          change(d, "cancelled", "已停止");
          return {};
        case "review":
          if (d.acceptanceRounds) d.acceptanceRounds[0].decision = "accept";
          d.currentReviewId = null;
          change(d, "accepted", "已确认验收");
          return {};
        default:
          throw Error("该操作没有演示数据");
      }
    },
    async upload() {
      return "demo-upload";
    },
    async preview(id) {
      return new TextEncoder().encode(
        details.get(id)?.delivery?.answers[0].body ?? "",
      ).buffer;
    },
    async download(id, file) {
      const body = details.get(id)?.delivery?.answers[0].body ?? "";
      return saveText(file.fileName, body);
    },
  };
}
