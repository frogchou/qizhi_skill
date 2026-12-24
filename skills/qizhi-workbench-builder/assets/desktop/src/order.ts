import type { Artifact, Detail } from "./sdk";
import { done, reviewRound } from "./sdk";

export const tabs = ["任务编排", "质检验收", "交付内容", "执行记录"] as const;
export type Tab = (typeof tabs)[number];
export function defaultTab(d: Detail): Tab {
  if (d.task.state === "awaiting_review") return "质检验收";
  if (done(d.task.state)) return "交付内容";
  return "任务编排";
}
export function currentPlan(d: Detail) {
  const number = d.task.revision_number ?? 0;
  const revision = d.revisions?.find((r) => r.revisionNumber === number);
  // Replanning can leave the old plan pointer in place.
  if ((number > 0 && !revision) || revision?.planVersion === null)
    return { nodes: [], waiting: true };
  const version = revision?.planVersion ?? d.task.current_plan_version;
  const plans = d.plans ?? [];
  const plan =
    version != null
      ? plans.find((p) => p.version === version)
      : [...plans].sort((a, b) => b.version - a.version)[0];
  const nodes = (d.nodes ?? []).filter(
    (n) => plan && n.plan_id === plan.id && !n.parent_node_id,
  );
  const summary =
    plan?.plan.planner ?? (number === 0 || plan ? d.planSummary : null);
  return { plan, summary, nodes, waiting: false };
}

type Delivery = NonNullable<Detail["delivery"]>;
// Older servers may omit delivery. Never use this path for an explicit empty delivery.
function legacy(d: Detail): Delivery {
  const { plan, nodes, summary, waiting } = currentPlan(d);
  const answers: Delivery["answers"] = [];
  const files = new Map<string, Artifact>();
  const supportingArtifactIds: string[] = [],
    artifactIds: string[] = [];
  if (!waiting) {
    if (summary?.mode === "direct_answer" && summary.summary)
      answers.push({ title: "中台答复", body: summary.summary });
    const specs = new Map(plan?.plan.nodes?.map((n) => [n.id, n]));
    const producers = nodes.filter(
      (n) =>
        done(n.state) &&
        !n.capability?.startsWith("quality.") &&
        specs.get(n.node_key)?.type !== "end",
    );
    const consumed = new Set(
      producers.flatMap(
        (n) => n.depends_on ?? specs.get(n.node_key)?.dependsOn ?? [],
      ),
    );
    const reviewed = reviewRound(d)?.assessment?.deliveries;
    for (const n of producers) {
      if (consumed.has(n.node_key) || n.capability === "knowledge.retrieve")
        continue;
      const out = n.output?.output;
      const body =
        out?.answer ||
        out?.text ||
        out?.findings
          ?.map((f) => f.message)
          .filter(Boolean)
          .join("\n\n") ||
        reviewed?.find((x) => x.node === n.node_key)?.answer;
      if (body) answers.push({ title: n.display_title || n.node_key, body });
    }
    const byId = new Map(nodes.map((n) => [n.id, n]));
    for (const f of d.artifacts) {
      if (f.taskNodeId ? !byId.has(f.taskNodeId) : !!d.task.revision_number)
        continue;
      const key = JSON.stringify([f.taskNodeId, f.originalPath || f.fileName]);
      if (
        !files.has(key) ||
        (files.get(key)?.revision ?? 0) < (f.revision ?? 0)
      )
        files.set(key, f);
    }
    for (const f of files.values()) {
      const quality = byId
        .get(f.taskNodeId ?? "")
        ?.capability?.startsWith("quality.");
      (quality ? supportingArtifactIds : artifactIds).push(f.id);
    }
  }
  return { answers, artifactIds, supportingArtifactIds };
}

export function deliveryFor(d: Detail) {
  const mismatch =
    !!d.delivery &&
    (d.delivery.revisionNumber ?? 0) !== (d.task.revision_number ?? 0);
  const result = mismatch ? undefined : (d.delivery ?? legacy(d));
  const answers = (result?.answers ?? []).filter(
    (a, i, all) =>
      a.body?.trim() && all.findIndex((other) => other.body === a.body) === i,
  );
  const index = new Map(d.artifacts.map((f) => [f.id, f]));
  const used = new Set<string>();
  function group(ids: string[] = []) {
    const files: Artifact[] = [],
      missing: string[] = [];
    for (const id of ids) {
      if (used.has(id)) continue;
      used.add(id);
      const file = index.get(id);
      if (file) files.push(file);
      else missing.push(id);
    }
    return { files, missing };
  }
  const preview = group(
    d.interactions
      ?.filter((q) => q.state === "pending")
      .flatMap((q) => q.previewArtifactIds ?? []),
  );
  const current = group(result?.artifactIds);
  const previous = group(result?.previousArtifactIds);
  const supporting = group(result?.supportingArtifactIds);
  const reviewable =
    !mismatch &&
    !current.missing.length &&
    !!(answers.length || current.files.length);
  return {
    answers,
    current,
    supporting,
    previous,
    preview,
    mismatch,
    reviewable,
  };
}
