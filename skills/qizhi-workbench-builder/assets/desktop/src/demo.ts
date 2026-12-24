import type { Task, Detail, Transport } from "./sdk";
export function demo(development = false): Transport {
  const stamp = (minutes = 0) =>
    new Date(Date.now() - minutes * 60000).toISOString();
  const names = development
    ? [
        "账户服务接口契约评审",
        "订单查询性能优化",
        "搜索模块回归测试",
        "移动端登录改造",
        "支付回调兼容性检查",
      ]
    : [
        "生产环境接口延迟排查",
        "数据库连接数持续升高告警",
        "登录服务偶发 502 处理",
        "核心服务节点重启异常",
        "定时任务执行延迟",
      ];
  const states = [
    "awaiting_user_input",
    "running",
    "accepted",
    "failed",
    "awaiting_review",
  ];
  const initial = development
    ? "请核对账户服务新增字段对旧版客户端的影响，列出需要补充的测试用例。"
    : "近 30 分钟，生产环境用户侧反馈多个接口响应明显变慢（p95 由 320ms 升至 1.8s），请协助排查可能原因并给出处理建议。";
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
      activities: [
        {
          id: 1,
          message: "已受理 · 工单已创建",
          occurredAt: stamp(minutes + 10),
        },
        {
          id: 2,
          message: development
            ? "处理中 · 正在核对设计约束和接口变更"
            : "处理中 · 初步定位影响范围",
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
        title: development
          ? "待补充 · 请提供接口变更范围"
          : "待补充 · 请提供相关日志",
        prompt: development
          ? "请填写新字段名称、数据类型和目标客户端版本。"
          : "请提供延迟时段的接口服务日志，包含错误级别、耗时和请求标识。提交前请移除敏感信息。",
        state: "pending",
        responseSchema: {
          properties: { answer: { type: "string" } },
          required: ["answer"],
        },
      },
    ];
  }
  function deliver(d: Detail) {
    d.currentReviewId = "r1";
    d.acceptanceRounds = [{ id: "r1", round: 1 }];
    d.delivery = {
      answers: [
        {
          title: development ? "变更影响分析（演示）" : "排查摘要（演示）",
          body: development
            ? "建议为新增字段保留缺省值，补充旧客户端与空字段回归用例。"
            : "建议对照请求时间线核实上游响应与连接池等待时间。此结果仅用于演示，未连接实际生产系统。",
        },
      ],
      artifactIds: ["a1"],
    };
    d.artifacts = [
      { id: "a1", fileName: "交付摘要.txt", sizeBytes: 0, sha256: "" },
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
              displayName: development ? "变更分析" : "异常分析",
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
                name: development ? "研发规范库" : "运维处置手册",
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
                title: development ? "接口兼容性指南" : "服务异常排查指南",
                text:
                  "演示摘录 · " +
                  (development
                    ? "新增字段应考虑历史版本兼容与回滚方案。"
                    : "记录异常时段、服务版本和请求 ID，对比应用耗时与数据库等待时间。"),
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
              deliver(d);
              change(d, "awaiting_review", "已生成成果 · 请核对交付内容");
            }
          }, 950);
          return {};
        case "stop":
          d.interactions = [];
          change(d, "cancelled", "已停止");
          return {};
        case "review":
          change(d, "accepted", "已确认验收");
          return {};
        default:
          throw Error("该操作没有演示数据");
      }
    },
    async upload() {
      return "demo-upload";
    },
    async download(id, file) {
      const body = details.get(id)?.delivery?.answers[0].body ?? "";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
      a.download = file.fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      return true;
    },
  };
}
