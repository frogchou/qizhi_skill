import { describe, it, expect, vi } from "vitest";
import { Workbench, answer, phase } from "../src/sdk";
import { demo } from "../src/demo";
describe("中台接口", () => {
  it("只带具体选择的授权，普通新建不重试", async () => {
    const call = vi.fn().mockRejectedValue(Error("timeout"));
    const api = new Workbench({ ...demo(), call });
    await expect(
      api.create({
        goal: "整理材料",
        authorizedDatasetIds: [],
        inputIds: ["in"],
        authorizedCapabilities: ["read"],
      }),
    ).rejects.toThrow();
    expect(call).toHaveBeenCalledTimes(1);
    expect(call.mock.calls[0]).toEqual([
      "create",
      {
        body: {
          goal: "整理材料",
          acceptanceMode: "human_review",
          sourceSystem: "api",
          executionMode: "standard",
          authorizedDatasetIds: [],
          authorizedCapabilities: ["read"],
          inputIds: ["in"],
        },
      },
    ]);
  });
  it("知识库翻页并防止死循环", async () => {
    const call = vi
      .fn()
      .mockResolvedValueOnce({ items: [{ id: "a" }], nextPage: 2 })
      .mockResolvedValueOnce({ items: [{ id: "b" }], nextPage: null })
      .mockResolvedValue({ items: [], nextPage: 1 });
    const api = new Workbench({ ...demo(), call });
    expect((await api.datasets()).map((d) => d.id)).toEqual(["a", "b"]);
    await expect(api.datasets()).rejects.toThrow("分页");
  });
  it("错误回执不解释为空结果", async () => {
    const api = new Workbench({ ...demo(), call: async () => ({ ok: false }) });
    await expect(api.search("a", "b")).rejects.toThrow();
    await expect(api.detail("a")).rejects.toThrow();
  });
  it("补料保留字段类型、附件和幂等键", async () => {
    const call = vi.fn().mockResolvedValue({});
    const api = new Workbench({ ...demo(), call });
    const response = {
      ok: answer({ type: "boolean" }, "false"),
      ids: answer({ type: "array", items: { type: "number" } }, "1\n2"),
    };
    await api.respond("t", "q", response, ["f"], "key");
    expect(call).toHaveBeenCalledWith("respond", {
      id: "t",
      interaction: "q",
      key: "key",
      body: { response: { ok: false, ids: [1, 2] }, inputIds: ["f"] },
    });
  });
  it("拒绝跨版本、群投递和自动验收", async () => {
    const api = new Workbench(demo());
    const d = await api.detail((await api.tasks()).items[4].id);
    expect(() => api.review({ ...d, currentReviewId: "old" }, "k")).toThrow();
    expect(() => api.review({ ...d, intakeChatType: "group" }, "k")).toThrow();
    expect(() =>
      api.review(
        { ...d, task: { ...d.task, execution_mode: "fully_autonomous" } },
        "k",
      ),
    ).toThrow();
    await api.review(d, "k");
    expect((await api.detail(d.task.id)).task.state).toBe("accepted");
  });
  it("个人待办区分自动处理与人工处理", async () => {
    const sample = (await new Workbench(demo()).tasks()).items[0];
    expect(phase(sample)).toBe("待我处理");
    expect(phase({ ...sample, executionMode: "fully_autonomous" })).toBe(
      "进行中",
    );
  });
});
