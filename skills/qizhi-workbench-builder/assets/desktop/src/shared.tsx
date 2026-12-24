import { useState, useEffect, useRef, type ReactNode } from "react";
import { Paperclip, X } from "lucide-react";
import { done, ended } from "./sdk";
export const states: Record<string, string> = {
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
export const date = (s: string) =>
  new Date(s).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
export const time = (s: string) =>
  date(s).replace(date(new Date().toISOString()).slice(0, 5), "今天");
export function style(s: string) {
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
export function Dialog({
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
export function useRequest<T>(load: () => Promise<T>, ms = 0, rev = 0) {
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
export function useAction() {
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
export function Attachment({ pick }: { pick: (f?: File) => void }) {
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
export function ErrorText({ text }: { text: string }) {
  return text ? <p role="alert">{text}</p> : null;
}
