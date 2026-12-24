import { useState, useEffect, useRef } from "react";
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
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import {
  Workbench,
  native,
  phase,
  type Task,
  type Capability,
  type Dataset,
} from "./sdk";
import { demo } from "./demo";
import config from "../workbench.manifest.json";
import { DetailPane } from "./OrderDetail";
import { Markdown } from "./Markdown";
import {
  Dialog,
  useRequest,
  useAction,
  Attachment,
  ErrorText,
  date,
  style,
  time,
} from "./shared";
import "./style.css";

import scenario from "./scenario.json";
const board = config.layout === "board";
document.title = config.name + " · 栖知";
const channels: Record<string, string> = {
  feishu: "飞书",
  email: "邮件",
  qizhi_desktop: "栖知桌面",
  api: "API",
  scheduled: "定时任务",
  console: "控制台",
};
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
            placeholder="说明要做的事、参考材料和希望得到的结果"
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
        <b>
          <Markdown inline>{t.goal.split("\n")[0]}</Markdown>
        </b>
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
    if (!board && !id && focus) setInitialFocus(focus.id);
  }, [focus?.id, id]);
  function setInitialFocus(next: string) {
    select((old) => old || next);
  }
  const phases = ["待我处理", "进行中", "已完成"];
  const row = (task: Task) => (
    <Row
      key={task.id}
      task={task}
      selected={board ? id === task.id : task === focus}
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
          <h1>{scenario.heading}</h1>
          <button className="sync" onClick={refresh}>
            <RefreshCw size={16} />
            {sync ? "工单列表已同步 · 最近更新于 " + date(sync) : "刷新工单"}
          </button>
        </div>
        <button className="primary new" onClick={() => create(true)}>
          <Plus size={21} />
          新建工单
        </button>
      </header>
      {dataMessage ? (
        <ErrorText text={dataMessage} />
      ) : board ? (
        <>
          <div className="board">
            {phases.map((name, i) => (
              <div key={name}>
                <h3>{phases[i]}</h3>
                {tasks.filter((t) => phase(t) === name).map(row)}
              </div>
            ))}
          </div>
          {pages}
          {id && tasks.find((t) => t.id === id) && (
            <Dialog title="工单详情" close={() => select("")}>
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
  const api = useRef(new Workbench(demo()));
  function switchSession(id: string) {
    api.current = new Workbench(id ? native(id) : demo());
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
              <p>
                支持 HTTP 和 HTTPS，可填写公网或内网地址。HTTP
                会明文传输令牌和业务数据，请确认地址可信。令牌仅在本次会话使用。
              </p>
              <label>
                中台根地址
                <input
                  type="url"
                  name="endpoint"
                  required
                  placeholder="http://work.example.com:3010"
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
