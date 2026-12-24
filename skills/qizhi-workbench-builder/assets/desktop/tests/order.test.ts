import { expect, test } from "vitest";
import { deliveryFor, currentPlan, defaultTab } from "../src/order";
import { reviewRound, type Detail } from "../src/sdk";
function task(): Detail {
  return {
    task: { id: "t", goal: "申请", state: "running", current_plan_version: 1 },
    activities: [],
    artifacts: ["main", "proof", "prior", "question", "other"].map((id) => ({
      id,
      fileName: id + ".md",
      sizeBytes: 10,
      sha256: "demo",
    })),
    plans: [{ id: "p", version: 1, plan: {} }],
    nodes: [
      {
        id: "n",
        node_key: "a",
        plan_id: "p",
        state: "completed",
        output: { output: { answer: "**完成**" } },
      },
    ],
  };
}
test("只显示当前计划、当前交付，并按中台给出的用途分组", () => {
  const d = task();
  d.delivery = {
    revisionNumber: 0,
    answers: [],
    artifactIds: ["main", "main"],
    supportingArtifactIds: ["proof", "question"],
    previousArtifactIds: ["prior"],
  };
  d.interactions = [
    {
      id: "q",
      title: "说明",
      prompt: "用途",
      state: "pending",
      previewArtifactIds: ["question"],
    },
  ];
  const view = deliveryFor(d);
  expect(view.answers).toEqual([]);
  expect(view.current.files.map((f) => f.id)).toEqual(["main"]);
  expect(view.supporting.files.map((f) => f.id)).toEqual(["proof"]);
  expect(view.previous.files.map((f) => f.id)).toEqual(["prior"]);
  expect(view.preview.files.map((f) => f.id)).toEqual(["question"]);
  d.delivery.artifactIds = ["missing"];
  expect(deliveryFor(d).current.missing).toEqual(["missing"]);
  expect(deliveryFor(d).reviewable).toBe(false);
});
test("无 delivery 的旧工单可读取末端答复，显式空交付不能回退到旧文件", () => {
  const d = task();
  expect(deliveryFor(d).answers[0].body).toBe("**完成**");
  expect(deliveryFor(d).current.files).toHaveLength(5);
  d.delivery = { answers: [], artifactIds: [], previousArtifactIds: ["prior"] };
  expect(deliveryFor(d).current.files).toEqual([]);
  expect(deliveryFor(d).answers).toEqual([]);
  expect(deliveryFor(d).reviewable).toBe(false);
});
test("补正期间不沿用上一版的计划、答复、交付及验收轮次", () => {
  const d = task();
  d.task.revision_number = 1;
  d.revisions = [{ revisionNumber: 1, planVersion: null }];
  d.currentReviewId = "old";
  d.acceptanceRounds = [{ id: "old", round: 1, revision_number: 0 }];
  expect(currentPlan(d).nodes).toEqual([]);
  expect(deliveryFor(d).answers).toEqual([]);
  expect(deliveryFor(d).current.files).toEqual([]);
  expect(reviewRound(d)).toBeUndefined();
  d.delivery = { answers: [], artifactIds: ["main"], revisionNumber: 0 };
  expect(deliveryFor(d).mismatch).toBe(true);
  expect(deliveryFor(d).current.files).toEqual([]);
});
test("执行记录始终按需打开", () => {
  const d = task();
  expect(defaultTab(d)).toBe("任务编排");
  d.task.state = "awaiting_review";
  expect(defaultTab(d)).toBe("质检验收");
  d.task.state = "accepted";
  expect(defaultTab(d)).toBe("交付内容");
  d.task.state = "failed";
  expect(defaultTab(d)).toBe("任务编排");
});
