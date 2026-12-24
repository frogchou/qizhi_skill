import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import {
  ended,
  answer,
  reviewRound,
  type Detail,
  type Workbench,
  type Question,
  type Hit,
} from "./sdk";
import {
  Dialog,
  Attachment,
  ErrorText,
  useRequest,
  useAction,
  states,
  time,
  style,
} from "./shared";
import { currentPlan, defaultTab, deliveryFor, tabs, type Tab } from "./order";
import { Delivery } from "./Delivery";
import { Markdown } from "./Markdown";
import "./order.css";

function Knowledge({ api }: { api: Workbench }) {
  const ds = useRequest(() => api.datasets());
  const [id, select] = useState(""),
    [q, set] = useState(""),
    [hits, show] = useState<Hit[]>();
  const a = useAction();
  const selected = id || ds.value?.[0]?.id || "";
  return (
    <section>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            show(undefined);
            show((await api.search(selected, q.trim())).items);
          });
        }}
      >
        <label>
          授权知识库
          <select
            aria-label="授权知识库"
            disabled={a.busy}
            value={selected}
            onChange={(e) => {
              select(e.target.value);
              show(undefined);
            }}
          >
            {ds.value?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <div className="inline">
          <input
            type="search"
            placeholder="搜索资料或办事流程"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <button
            className="primary"
            disabled={!selected || !q.trim() || a.busy}
          >
            <Search size={16} />
            检索
          </button>
        </div>
      </form>
      <ErrorText text={a.message || ds.message} />
      {ds.value?.length === 0 && <p>未授权知识库</p>}
      {hits?.length === 0 && <p>没有匹配资料</p>}
      {hits?.map((h, i) => (
        <article key={i}>
          <b>{h.title || h.documentName || h.documentId}</b>
          <Markdown>{h.text}</Markdown>
          <small>
            来源 · {selected} / {h.documentId} / {h.chunkId}
          </small>
        </article>
      ))}
    </section>
  );
}
function Reply({
  api,
  d,
  q,
  refresh,
}: {
  api: Workbench;
  d: Detail;
  q: Question;
  refresh: () => void;
}) {
  const [file, pick] = useState<File>(),
    a = useAction();
  const key = useRef(crypto.randomUUID()),
    [sent, mark] = useState(false);
  const staged = useRef<{ file: File; id: string } | null>(null);
  const schema = q.responseSchema;
  if (!schema?.properties || q.previewArtifactIds?.length)
    return (
      <article>
        <b>
          <Markdown inline>{q.title}</Markdown>
        </b>
        <Markdown>{q.prompt}</Markdown>
        <p>请在栖知桌面核对完整要求和预览材料后办理。</p>
      </article>
    );
  return (
    <article className="question">
      {q.requestedAt && <time>{time(q.requestedAt)}</time>}
      <b>
        <Markdown inline>{q.title}</Markdown>
      </b>
      <form
        className="ask"
        onChange={() => {
          key.current = crypto.randomUUID();
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          void a.run(async () => {
            const response = Object.fromEntries(
              Object.entries(schema.properties).flatMap(([k, f]) => {
                const v = String(form.get(k) ?? "").trim();
                if (!v && schema.required?.includes(k))
                  throw Error("请完成必填项");
                return v ? [[k, answer(f, v)]] : [];
              }),
            );
            const channel =
              ["email", "feishu"].includes(d.task.source_system ?? "") ||
              d.intakeChatType;
            if (file && staged.current?.file !== file)
              staged.current = {
                file,
                id: await api.transport.upload(
                  file,
                  channel ? d.task.id : undefined,
                ),
              };
            const inputs = file && staged.current ? [staged.current.id] : [];
            await api.respond(d.task.id, q.id, response, inputs, key.current);
            mark(true);
            refresh();
          });
        }}
      >
        <Markdown>{q.prompt}</Markdown>
        {Object.entries(schema.properties).map(([k, f]) => {
          const choices =
            f.enum ?? (f.type === "boolean" ? [true, false] : null);
          const required = schema.required?.includes(k);
          return (
            <label key={k}>
              {k === "answer" ? "" : k}
              {choices ? (
                <select aria-label={k} required={required} name={k}>
                  <option value="">请选择</option>
                  {choices.map((v) => (
                    <option key={JSON.stringify(v)} value={JSON.stringify(v)}>
                      {String(v)}
                    </option>
                  ))}
                </select>
              ) : (
                <textarea
                  aria-label={k}
                  required={required}
                  name={k}
                  minLength={f.minLength}
                  maxLength={f.maxLength}
                  placeholder={
                    f.type === "array" ? "每行一项" : "填写补充说明…"
                  }
                />
              )}
            </label>
          );
        })}
        <ErrorText text={a.message} />
        <footer>
          <Attachment pick={pick} />
          <button disabled={a.busy || sent} className="primary">
            提交补充
          </button>
        </footer>
      </form>
    </article>
  );
}

function Plan({ d }: { d: Detail }) {
  const { plan, nodes, summary, waiting } = currentPlan(d);
  const description = summary?.summary || summary?.intent;
  return (
    <div className="plan">
      <h3>任务目标</h3>
      <Markdown>{d.task.goal}</Markdown>
      {description && summary?.mode !== "direct_answer" && (
        <>
          <h3>编排说明</h3>
          <Markdown>{description}</Markdown>
        </>
      )}
      {nodes.length ? (
        <details>
          <summary>
            计划 v{plan?.version} · {nodes.length} 个步骤
          </summary>
          {nodes.map((n) => (
            <div className="step" key={n.id}>
              <Markdown inline>{n.display_title || n.node_key}</Markdown>
              <small>{states[n.state] ?? n.state}</small>
            </div>
          ))}
        </details>
      ) : (
        <small>
          {waiting
            ? "本轮正在重新编排"
            : summary?.mode === "direct_answer"
              ? "直接答复，详见交付内容"
              : "暂无编排步骤"}
        </small>
      )}
    </div>
  );
}
const labels: Record<string, string> = {
  passed: "通过",
  pass: "通过",
  failed: "未通过",
  fail: "未通过",
  partial: "部分通过",
  accept: "已验收",
  reject: "已退回",
  revise: "需修改",
  unknown: "待核实",
  pending: "待核实",
};
function Quality({ d }: { d: Detail }) {
  const rounds = (d.acceptanceRounds ?? [])
    .filter((r) => (r.revision_number ?? 0) === (d.task.revision_number ?? 0))
    .sort((a, b) => b.round - a.round);
  if (!rounds.length) return <p>本轮暂无质检结果</p>;
  return rounds.map((r, i) => {
    const result = r.assessment;
    const criteria = new Map(r.criteria?.map((c) => [c.id, c.requirement]));
    const items = result?.items ?? [];
    const title =
      "第 " +
      r.round +
      " 轮质检" +
      (r.decision ? " · " + (labels[r.decision] ?? r.decision) : "");
    const body = (
      <>
        {result?.warning && <Markdown>{result.warning}</Markdown>}
        {result?.error && <Markdown>{result.error}</Markdown>}
        {items.map((item) => (
          <article key={item.id}>
            <strong>
              {labels[item.status] ?? item.status} ·{" "}
              <Markdown inline>{criteria.get(item.id) ?? item.id}</Markdown>
            </strong>
            {item.reason && <Markdown>{item.reason}</Markdown>}
          </article>
        ))}
        {r.criteria
          ?.filter((c) => !items.some((item) => item.id === c.id))
          .map((c) => (
            <Markdown key={c.id}>{c.requirement}</Markdown>
          ))}
        {result?.reportedGaps?.map((gap, i) => (
          <Markdown key={i}>{gap}</Markdown>
        ))}
      </>
    );
    return i ? (
      <details key={r.id}>
        <summary>{title}</summary>
        {body}
      </details>
    ) : (
      <div key={r.id}>
        <h3>{title}</h3>
        {body}
      </div>
    );
  });
}
function History({ d }: { d: Detail }) {
  const [limit, show] = useState(20);
  const events = [...d.activities].sort(
    (a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt),
  );
  return (
    <div className="timeline">
      {events.slice(0, limit).map((e) => (
        <article className="event" key={e.id}>
          <time>{time(e.occurredAt)}</time>
          <Markdown>{e.message}</Markdown>
        </article>
      ))}
      {!events.length && <p>暂无执行记录</p>}
      {events.length > limit && (
        <button className="outline" onClick={() => show(limit + 20)}>
          查看更多记录
        </button>
      )}
    </div>
  );
}
function Accept({
  api,
  d,
  refresh,
  reviewable,
}: {
  api: Workbench;
  d: Detail;
  refresh: () => void;
  reviewable: boolean;
}) {
  const a = useAction(),
    key = useRef(crypto.randomUUID()),
    round = reviewRound(d);
  const ready =
    d.task.state === "awaiting_review" &&
    d.task.execution_mode !== "fully_autonomous";
  const [confirm, set] = useState(false);
  return (
    <section>
      {ready &&
        (round &&
        !round.decision &&
        d.intakeChatType !== "group" &&
        reviewable ? (
          <footer>
            <button className="primary" onClick={() => set(true)}>
              验收成果
            </button>
          </footer>
        ) : (
          <p>请在原入口核对验收版本、内容和发布范围。</p>
        ))}
      {confirm &&
        ready &&
        round &&
        !round.decision &&
        reviewable &&
        d.intakeChatType !== "group" && (
          <Dialog title="确认验收" close={() => !a.busy && set(false)}>
            <p>
              确认接受工单 {d.task.id} 第 {round?.round} 轮交付？
              {["feishu", "email"].includes(d.task.source_system ?? "")
                ? "中台可能通知原渠道。"
                : ""}
            </p>
            <ErrorText text={a.message} />
            <footer>
              <button
                className="primary"
                disabled={a.busy}
                onClick={() =>
                  a.run(async () => {
                    await api.review(d, key.current);
                    set(false);
                    refresh();
                  })
                }
              >
                确认通过
              </button>
            </footer>
          </Dialog>
        )}
      {!confirm && <ErrorText text={a.message} />}
    </section>
  );
}

export function DetailPane({
  id,
  api,
  rev,
  refresh,
}: {
  id: string;
  api: Workbench;
  rev: number;
  refresh: () => void;
}) {
  const [selection, switchTab] = useState<Tab>();
  const [knowledge, toggle] = useState(false);
  const uid = useId();
  const [tick, bump] = useState(0);
  const { value: d, message } = useRequest(
    () => api.detail(id),
    api.transport.watch ? 8000 : 700,
    rev + tick,
  );
  const live = !!d && !ended(d.task.state),
    a = useAction();
  const cursor = useRef("0");
  useEffect(() => {
    for (const event of d?.activities ?? [])
      if (
        /^\d+$/.test(String(event.id)) &&
        BigInt(event.id) > BigInt(cursor.current)
      )
        cursor.current = String(event.id);
  }, [d]);
  const [stop, setStop] = useState(false);
  const [stream, signal] = useState(false);
  useEffect(() => {
    const watch = api.transport.watch;
    if (!watch || !live) return;
    let active = true;
    async function loop() {
      let after = cursor.current;
      while (active) {
        try {
          const next = await watch!(id, after);
          if (!active) return;
          signal(true);
          if (next !== after) {
            after = next;
            bump((t) => t + 1);
            await new Promise((r) => setTimeout(r, 800));
            if (BigInt(cursor.current) > BigInt(after)) after = cursor.current;
          }
        } catch {
          if (!active) return;
          signal(false);
          await new Promise((r) => setTimeout(r, 12000));
        }
      }
    }
    void loop();
    return () => {
      active = false;
    };
  }, [id, api, live]);
  if (!d)
    return (
      <section>
        <ErrorText text={message} />
        {!message && "读取中…"}
      </section>
    );

  const t = d.task;
  const tab = selection ?? defaultTab(d);
  const result = deliveryFor(d);
  const ready =
    t.state === "awaiting_review" && t.execution_mode !== "fully_autonomous";
  const revKey = [t.revision_number, t.state, reviewRound(d)?.id].join("-");
  const title = t.goal.trim().split("\n")[0];
  const warning = reviewRound(d)?.assessment?.warning;
  const pending =
    t.execution_mode === "fully_autonomous"
      ? []
      : (d.interactions?.filter((q) => q.state === "pending") ?? []);
  return (
    <div className="detail">
      <div className="inline">
        <span className={"badge " + style(t.state)}>
          {states[t.state] ?? t.state}
        </span>
        <span className="meta"># {id}</span>
        {api.transport.watch && live && (
          <small>{stream ? "事件已连接" : "定时同步"}</small>
        )}
        <button className="knowledge" onClick={() => toggle(true)}>
          <Search size={15} />
          企业知识
        </button>
      </div>
      <h2 className="order-title">
        <Markdown inline>{title}</Markdown>
      </h2>
      <nav role="tablist" aria-label="工单详情">
        {tabs.map((name, i) => (
          <button
            key={name}
            id={uid + "-tab" + i}
            role="tab"
            aria-selected={tab === name}
            aria-controls={uid + "-panel" + i}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => switchTab(name)}
            onKeyDown={(e) => {
              const pos: Record<string, number> = {
                ArrowLeft: (i + tabs.length - 1) % tabs.length,
                ArrowRight: (i + 1) % tabs.length,
                Home: 0,
                End: tabs.length - 1,
              };
              const next = pos[e.key];
              if (typeof next !== "number") return;
              e.preventDefault();
              switchTab(tabs[next]);
              document.getElementById(uid + "-tab" + next)?.focus();
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      {ready && tab !== "质检验收" && tab !== "交付内容" && (
        <button className="outline jump" onClick={() => switchTab("质检验收")}>
          查看质检并验收
        </button>
      )}
      {!!pending.length && tab !== "任务编排" && (
        <button className="outline jump" onClick={() => switchTab("任务编排")}>
          返回补充材料
        </button>
      )}
      {tabs.map((name, i) => (
        <div
          role="tabpanel"
          key={name}
          hidden={tab !== name}
          aria-labelledby={uid + "-tab" + i}
          id={uid + "-panel" + i}
        >
          {name === "任务编排" && (
            <>
              {pending.map((q) => (
                <Reply key={q.id} api={api} d={d} q={q} refresh={refresh} />
              ))}
              {pending.some((q) => q.previewArtifactIds?.length) && (
                <button
                  className="outline"
                  onClick={() => switchTab("交付内容")}
                >
                  查看待补充材料
                </button>
              )}
              {tab === name && <Plan d={d} />}
            </>
          )}
          {tab === name && name === "质检验收" && (
            <>
              <Quality d={d} />
              <button className="primary" onClick={() => switchTab("交付内容")}>
                查看交付内容
              </button>
            </>
          )}
          {tab === name && name === "交付内容" && (
            <>
              {warning && (
                <div className="amber">
                  <Markdown>{warning}</Markdown>
                </div>
              )}
              <Delivery api={api} d={d} result={result} />
              <Accept
                key={revKey}
                api={api}
                d={d}
                refresh={refresh}
                reviewable={result.reviewable}
              />
            </>
          )}
          {tab === name && name === "执行记录" && <History d={d} />}
        </div>
      ))}
      {knowledge && (
        <Dialog title="企业知识" close={() => toggle(false)}>
          <Knowledge api={api} />
        </Dialog>
      )}
      {live && !ready && (
        <button className="quiet" onClick={() => setStop(true)}>
          停止工单
        </button>
      )}
      {stop && (
        <Dialog title="停止工单" close={() => !a.busy && setStop(false)}>
          <p>确认停止 {id}？已发生的外部操作无法撤销。</p>
          <ErrorText text={a.message} />
          <footer>
            <button
              className="primary"
              disabled={a.busy}
              onClick={() =>
                a.run(async () => {
                  await api.stop(id);
                  setStop(false);
                  refresh();
                })
              }
            >
              确认停止
            </button>
          </footer>
        </Dialog>
      )}
    </div>
  );
}
