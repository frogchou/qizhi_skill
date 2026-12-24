import { useState, useEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  Layers,
  Settings,
  Plus,
  RefreshCw,
  Clock,
  Check,
  CircleAlert,
  Pause,
  Download,
  Paperclip,
  X,
  Search,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import {
  Workbench,
  native,
  phase,
  done,
  ended,
  answer,
  reviewRound,
  type Question,
  type Detail,
  type Task,
  type Capability,
  type Dataset,
  type Hit,
} from "./sdk";
import { demo } from "./demo";
import config from "../workbench.manifest.json";
import "./style.css";

const dev = config.role === "development";
document.title = config.name + " · 栖知";
const channels: Record<string, string> = {
  feishu: "飞书",
  email: "邮件",
  qizhi_desktop: "栖知桌面",
  api: "API",
  scheduled: "定时任务",
  console: "控制台",
};
const states: Record<string, string> = {
  awaiting_user_input: "待补充",
  awaiting_review: "待验收",
  running: "处理中",
  accepted: "已验收",
  succeeded: "已完成",
  completed: "已完成",
  failed: "失败",
  cancelled: "已停止",
  stopped: "已停止",
  received: "已接收",
  planning: "规划中",
  checking: "核验中",
  planning_failed: "规划失败",
};
const date = (s: string) =>
  new Date(s).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
const time = (s: string) =>
  date(s).replace(date(new Date().toISOString()).slice(0, 5), "今天");
function style(s: string) {
  return s === "awaiting_user_input"
    ? "amber"
    : s === "awaiting_review"
      ? "purple"
      : done(s)
        ? "green"
        : ended(s)
          ? "red"
          : "teal";
}
const error = (e: unknown) => (e instanceof Error ? e.message : String(e));
function Tabs({
  items,
  current,
  onPick,
}: {
  items: string[];
  current: string;
  onPick: (s: string) => void;
}) {
  return (
    <nav>
      {items.map((x) => (
        <button key={x} aria-pressed={x === current} onClick={() => onPick(x)}>
          {x}
        </button>
      ))}
    </nav>
  );
}
function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button aria-label="关闭" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
function useRequest<T>(load: () => Promise<T>, ms = 0, rev = 0) {
  const [value, set] = useState<T>();
  const [message, fail] = useState("");
  const [sync, stamp] = useState("");
  useEffect(() => {
    let active = true,
      timer: number;
    async function run() {
      try {
        const data = await load();
        if (active) {
          set(data);
          fail("");
          stamp(new Date().toISOString());
        }
      } catch (e) {
        if (active) {
          set(undefined);
          fail(error(e));
        }
      }
      if (active && ms) timer = window.setTimeout(run, ms);
    }
    void run();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [ms, rev]);
  return { value, message, sync };
}
function useAction() {
  const [message, fail] = useState(""),
    [busy, lock] = useState(false);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(error(e));
    } finally {
      lock(false);
    }
  }
  return { message, busy, run };
}
function Attachment({ pick }: { pick: (f?: File) => void }) {
  const [name, set] = useState("");
  return (
    <label className="file">
      <Paperclip size={17} />
      {name || "添加附件"}
      <input
        aria-label="选择附件"
        type="file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          set(f?.name ?? "");
          pick(f);
        }}
      />
    </label>
  );
}
function Create({
  api,
  finish,
  close,
}: {
  api: Workbench;
  finish: (id: string) => void;
  close: () => void;
}) {
  const caps = useRequest(() => api.capabilities()),
    ds = useRequest(() => api.datasets());
  const [goal, set] = useState(""),
    [cap, select] = useState(""),
    [dataset, choose] = useState(""),
    [file, pick] = useState<File>();
  const a = useAction();
  const options = caps.value?.filter((c) => c.effect === "read") ?? [];
  const [uncertain, hold] = useState(false);
  return (
    <Dialog title="新建工单" close={() => !a.busy && close()}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            if (uncertain) return;
            const inputIds = file ? [await api.transport.upload(file)] : [];
            hold(true);
            const id = await api.create({
              goal: goal.trim(),
              authorizedDatasetIds: dataset ? [dataset] : [],
              authorizedCapabilities: [cap],
              inputIds,
            });
            finish(id);
          });
        }}
      >
        <label>
          工作目标
          <textarea
            required
            maxLength={4000}
            placeholder={
              dev
                ? "输入需求、约束和预期交付物"
                : "描述异常现象、影响范围和排查目标"
            }
            value={goal}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          授权能力 · 只读
          <select required value={cap} onChange={(e) => select(e.target.value)}>
            <option value="">请选择已就绪的能力</option>
            {options.map((c: Capability) => (
              <option key={c.capability + c.agentId} value={c.capability}>
                {c.displayName} · {c.agentId} {c.version}
              </option>
            ))}
          </select>
        </label>
        <small>
          {caps.message ||
            (caps.value && !options.length
              ? "没有可选的只读能力"
              : options.find((c) => c.capability === cap)?.description)}
        </small>
        <label>
          知识库范围
          <select value={dataset} onChange={(e) => choose(e.target.value)}>
            <option value="">本单不使用知识库</option>
            {ds.value?.map((d: Dataset) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <small>{ds.message}</small>
        <Attachment pick={pick} />
        <p>标准执行 · 人工验收 · 只提交上方选择的资料</p>
        <ErrorText text={a.message} />
        {uncertain && !a.busy && (
          <p>请关闭窗口并刷新工单列表，核对是否受理后再决定是否重提。</p>
        )}
        <footer>
          <button
            className="primary"
            disabled={!cap || !goal.trim() || a.busy || uncertain}
          >
            确认提交
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
function ErrorText({ text }: { text: string }) {
  return text ? <p role="alert">{text}</p> : null;
}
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
            placeholder="搜索手册、流程和经验"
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
          <p>{h.text}</p>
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
    return <p>{q.title} · 请在栖知桌面核对完整要求和预览材料后办理。</p>;
  return (
    <article className="event">
      {q.requestedAt && <time>{time(q.requestedAt)}</time>}
      <b>{q.title}</b>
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
        <p>{q.prompt}</p>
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
                    f.type === "array"
                      ? "每行一项"
                      : "填写补充说明或粘贴已脱敏的日志信息…"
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
function Delivery({
  api,
  d,
  refresh,
}: {
  api: Workbench;
  d: Detail;
  refresh: () => void;
}) {
  const a = useAction(),
    key = useRef(crypto.randomUUID()),
    round = reviewRound(d);
  const files = d.artifacts.filter(
    (f) => !d.delivery || d.delivery.artifactIds.includes(f.id),
  );
  const ready =
    d.task.state === "awaiting_review" &&
    d.task.execution_mode !== "fully_autonomous";
  const [confirm, set] = useState(false);
  return (
    <section>
      {d.delivery?.answers.map((x, i) => (
        <article key={i}>
          <b>{x.title}</b>
          <p>{x.body}</p>
        </article>
      ))}
      {files.map((file) => (
        <button
          key={file.id}
          className="outline"
          disabled={a.busy}
          onClick={() =>
            a.run(async () => {
              await api.transport.download(d.task.id, file);
            })
          }
        >
          <Download size={16} />
          {file.fileName}
        </button>
      ))}
      {!d.delivery?.answers.length && !files.length && (
        <p>暂无可查看的交付成果</p>
      )}
      {ready &&
        (round &&
        !round.decision &&
        d.intakeChatType !== "group" &&
        (!!d.delivery?.answers.length || !!files.length) ? (
          <footer>
            <button className="primary" onClick={() => set(true)}>
              验收成果
            </button>
          </footer>
        ) : (
          <p>请在原入口核对验收版本、内容和发布范围。</p>
        ))}
      {confirm && (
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
function DetailPane({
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
  const [tab, switchTab] = useState("处理记录");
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
  const t = d.task,
    [title, ...text] = t.goal.split("\n");
  const revKey =
    (d.currentReviewId ?? "") + "-" + t.revision_number + "-" + t.state;
  const warning = [...(d.acceptanceRounds ?? [])]
    .filter((r) => (r.revision_number ?? 0) === (t.revision_number ?? 0))
    .sort((a, b) => b.round - a.round)[0]?.assessment?.warning;
  const auto = t.execution_mode === "fully_autonomous";
  const ready = t.state === "awaiting_review" && !auto;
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
      </div>
      <h2>{title}</h2>
      {text.length > 0 && <p>请求　{text.join("\n")}</p>}
      {warning && <p className="amber">核验提醒 · {warning}</p>}
      <Tabs
        items={["处理记录", "企业知识", "交付成果"]}
        current={tab}
        onPick={switchTab}
      />
      {tab === "企业知识" ? (
        <Knowledge api={api} />
      ) : tab === "交付成果" ? (
        <Delivery key={revKey} d={d} api={api} refresh={refresh} />
      ) : null}
      <div hidden={tab !== "处理记录"}>
        <div className="timeline">
          {!auto &&
            d.interactions
              ?.filter((q) => q.state === "pending")
              .map((q) => (
                <Reply key={q.id} api={api} d={d} q={q} refresh={refresh} />
              ))}
          {ready && (
            <article className="event">
              <button className="primary" onClick={() => switchTab("交付成果")}>
                查看并验收成果
              </button>
            </article>
          )}
          {[...d.activities]
            .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
            .map((e) => (
              <article className="event" key={e.id}>
                <time>{time(e.occurredAt)}</time>
                <b>{e.message}</b>
              </article>
            ))}
          {!d.activities.length && <p>暂无处理记录</p>}
        </div>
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
    </div>
  );
}
function Row({
  task: t,
  selected,
  pick,
}: {
  task: Task;
  selected: boolean;
  pick: () => void;
}) {
  const Icon = {
    amber: Clock,
    purple: Pause,
    green: Check,
    red: CircleAlert,
    teal: RefreshCw,
  }[style(t.state)];
  return (
    <button className="row" aria-pressed={selected} onClick={pick}>
      <i className={style(t.state)}>
        <Icon />
      </i>
      <span>
        <b>{t.goal.split("\n")[0]}</b>
        <small>
          # {t.id}　|　渠道 · {channels[t.sourceSystem] ?? t.sourceSystem}
        </small>
      </span>
      <time>{time(t.updatedAt)}</time>
    </button>
  );
}
function Workspace({ api }: { api: Workbench }) {
  const [filter, choose] = useState("全部"),
    [id, select] = useState(""),
    [rev, set] = useState(0),
    [offset, page] = useState(0),
    [creating, create] = useState(false);
  const refresh = () => set((n) => n + 1);
  const { value, dataMessage, sync } = useQueue(api, offset, rev);
  const tasks = value?.items ?? [];
  // Notify the Windows build probe only after React has mounted the demo queue.
  const mounted = tasks.length > 0;
  useEffect(() => {
    if (
      mounted &&
      isTauri() &&
      !api.transport.watch &&
      document.querySelector("main")?.textContent?.trim()
    ) {
      void invoke("workbench_ready", { name: config.name });
    }
  }, [mounted, api]);
  const visible = tasks.filter((t) => filter === "全部" || phase(t) === filter);
  const focus = visible.find((t) => t.id === id) ?? visible[0];
  useEffect(() => {
    if (!dev && !id && focus) setInitialFocus(focus.id);
  }, [focus?.id, id]);
  function setInitialFocus(next: string) {
    select((old) => old || next);
  }
  const phases = ["待我处理", "进行中", "已完成"];
  const row = (task: Task) => (
    <Row
      key={task.id}
      task={task}
      selected={dev ? id === task.id : task === focus}
      pick={() => select(task.id)}
    />
  );
  const panel = (task: Task) => (
    <DetailPane
      key={task.id}
      api={api}
      id={task.id}
      rev={rev}
      refresh={refresh}
    />
  );
  const pages = value && value.total > 50 && (
    <footer>
      <button disabled={!offset} onClick={() => page(offset - 50)}>
        <ArrowLeft />
      </button>
      第 {offset / 50 + 1} 页 · 按页筛选
      <button
        disabled={offset + 50 >= value.total}
        onClick={() => page(offset + 50)}
      >
        <ArrowRight />
      </button>
    </footer>
  );
  return (
    <main>
      <header className="heading">
        <div>
          <h1>{dev ? "研发交付看板" : "值班工单"}</h1>
          <button className="sync" onClick={refresh}>
            <RefreshCw size={16} />
            {sync ? "工单列表已同步 · 最近更新于 " + date(sync) : "刷新工单"}
          </button>
        </div>
        <button className="primary new" onClick={() => create(true)}>
          <Plus size={21} />
          {dev ? "发起需求" : "新建工单"}
        </button>
      </header>
      {dataMessage ? (
        <ErrorText text={dataMessage} />
      ) : dev ? (
        <>
          <div className="board">
            {phases.map((name, i) => (
              <div key={name}>
                <h3>{["待确认与异常", "研发中", "已交付"][i]}</h3>
                {tasks.filter((t) => phase(t) === name).map(row)}
              </div>
            ))}
          </div>
          {pages}
          {id && tasks.find((t) => t.id === id) && (
            <Dialog title="需求详情" close={() => select("")}>
              {panel(tasks.find((t) => t.id === id)!)}
            </Dialog>
          )}
        </>
      ) : (
        <div className="split">
          <aside>
            <Tabs
              items={["全部", ...phases]}
              current={filter}
              onPick={(f) => {
                choose(f);
                select("");
              }}
            />
            {visible.map(row)}
            {!visible.length && (
              <section>{value ? "本页没有匹配的工单" : "同步中…"}</section>
            )}
            {pages}
          </aside>
          <div className="right">
            {focus ? panel(focus) : <section>请选择工单</section>}
          </div>
        </div>
      )}
      {creating && (
        <Create
          api={api}
          close={() => create(false)}
          finish={(newId) => {
            create(false);
            choose("全部");
            page(0);
            select(newId);
            refresh();
          }}
        />
      )}
    </main>
  );
}
function useQueue(api: Workbench, offset: number, rev: number) {
  const { value, sync, message } = useRequest(
    () => api.tasks(offset),
    api.transport.watch ? 5000 : 1200,
    rev + offset * 100000,
  );
  return { value, sync, dataMessage: message };
}
function App() {
  const [session, change] = useState(""),
    [open, toggle] = useState(false),
    a = useAction();
  const api = useRef(new Workbench(demo(dev)));
  function switchSession(id: string) {
    api.current = new Workbench(id ? native(id) : demo(dev));
    change(id);
    toggle(false);
  }
  return (
    <>
      <header className="bar">
        <Layers color="#008b79" size={31} />
        <strong>栖知</strong>
        <span className="slash">/</span>
        {config.name}
        <div className="spacer" />
        <small className={session ? "online" : ""}>
          {session ? "企业环境" : "演示环境"}
        </small>
        <button aria-label="连接设置" onClick={() => toggle(true)}>
          <Settings size={22} />
        </button>
      </header>
      <Workspace key={session} api={api.current} />
      {open && (
        <Dialog title="连接设置" close={() => !a.busy && toggle(false)}>
          {session ? (
            <button
              className="outline"
              onClick={() =>
                a.run(async () => {
                  await invoke("disconnect");
                  switchSession("");
                })
              }
            >
              断开并返回演示
            </button>
          ) : isTauri() ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                void a.run(async () =>
                  switchSession(
                    await invoke<string>("connect", {
                      endpoint: form.get("endpoint"),
                      token: form.get("token"),
                    }),
                  ),
                );
              }}
            >
              <p>请核对企业中台地址。令牌仅在本次会话使用，关闭应用后清除。</p>
              <label>
                中台根地址
                <input
                  type="url"
                  name="endpoint"
                  required
                  placeholder="https://work.example.com"
                />
              </label>
              <label>
                普通用户令牌
                <input
                  type="password"
                  autoComplete="off"
                  name="token"
                  required
                />
              </label>
              <footer>
                <button className="primary" disabled={a.busy}>
                  连接中台
                </button>
              </footer>
            </form>
          ) : (
            <p>
              浏览器仅使用演示数据，刷新后重置。请启动 Tauri
              桌面应用连接企业中台。
            </p>
          )}
          <ErrorText text={a.message} />
        </Dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
