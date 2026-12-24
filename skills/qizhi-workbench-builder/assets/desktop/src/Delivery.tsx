import { useEffect, useState } from "react";
import { saveText } from "./sdk";
import { Download, Eye } from "lucide-react";
import type { Artifact, Detail, Workbench } from "./sdk";
import { Markdown } from "./Markdown";
import { deliveryFor } from "./order";
import { useAction, ErrorText } from "./shared";

function ImagePreview({ data, type }: { data: ArrayBuffer; type: string }) {
  const [url, set] = useState("");
  const [failed, fail] = useState(false);
  useEffect(() => {
    const src = URL.createObjectURL(new Blob([data], { type }));
    set(src);
    return () => URL.revokeObjectURL(src);
  }, [data, type]);
  if (failed) return <p>图片无法显示，请下载后查看。</p>;
  return url ? (
    <img alt="交付图片" src={url} onError={() => fail(true)} />
  ) : null;
}
const images: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};
function FileRow({
  api,
  id,
  file,
}: {
  api: Workbench;
  id: string;
  file: Artifact;
}) {
  const [content, show] = useState<ArrayBuffer | string>();
  const [status, notify] = useState("");
  const a = useAction();
  const ext = file.fileName.split(".").pop()?.toLowerCase() ?? "";
  const image = Object.hasOwn(images, ext)
    ? images[ext]
    : file.mediaType?.match(/^image\/(?:png|jpeg|webp)\b/i)?.[0];
  const text =
    /^(md|markdown|txt|csv|tsv|json|log)$/i.test(ext) ||
    /^(text\/(plain|markdown|csv)|application\/json)\b/i.test(
      file.mediaType ?? "",
    );
  const canPreview = (text || image) && file.sizeBytes <= 4 * 1024 * 1024;
  async function preview() {
    notify("");
    if (content !== undefined) {
      show(undefined);
      return;
    }
    const data = await api.transport.preview(id, file);
    if (image) {
      show(data);
      return;
    }
    try {
      show(new TextDecoder("utf-8", { fatal: true }).decode(data));
    } catch {
      throw Error("文件不是 UTF-8 文本，请下载后查看。");
    }
  }
  async function download() {
    notify("正在保存…");
    try {
      const saved = await api.transport.download(id, file);
      notify(saved ? "已保存" : "已取消保存");
    } catch (e) {
      notify("");
      throw e;
    }
  }
  return (
    <div className="file-row">
      <div className="inline">
        <div className="spacer">
          <strong>{file.fileName}</strong>
          <small>
            {file.sizeBytes < 1024
              ? file.sizeBytes + " B"
              : (file.sizeBytes / 1024).toFixed(1) + " KiB"}
            {!canPreview && " · 下载后查看"}
          </small>
        </div>
        {canPreview && (
          <button
            aria-label={
              (content !== undefined ? "收起预览 " : "预览 ") + file.fileName
            }
            aria-expanded={content !== undefined}
            disabled={a.busy}
            onClick={() => a.run(preview)}
          >
            <Eye size={16} />
            {content !== undefined ? "收起" : "预览"}
          </button>
        )}
        <button
          className="outline"
          aria-label={"下载 " + file.fileName}
          disabled={a.busy}
          onClick={() => a.run(download)}
        >
          <Download size={16} />
          下载
        </button>
      </div>
      {status && <small role="status">{status}</small>}
      <ErrorText text={a.message} />
      {content !== undefined && (
        <div className="preview">
          {typeof content === "string" ? (
            content ? (
              <Markdown plain={/^(csv|tsv|json|log)$/.test(ext)}>
                {content}
              </Markdown>
            ) : (
              <p>文件为空</p>
            )
          ) : (
            <ImagePreview data={content} type={image!} />
          )}
        </div>
      )}
    </div>
  );
}

type Result = ReturnType<typeof deliveryFor>;
function Answer({
  answer,
  index,
}: {
  answer: Result["answers"][number];
  index: number;
}) {
  const action = useAction();
  const [status, notify] = useState("");
  const plain = answer.format === "text";
  return (
    <article>
      <div className="inline">
        <b className="spacer">
          <Markdown inline>{answer.title}</Markdown>
        </b>
        <button
          className="outline"
          disabled={action.busy}
          onClick={() =>
            action.run(async () => {
              notify("");
              const saved = await saveText(
                "交付正文-" + (index + 1) + (plain ? ".txt" : ".md"),
                answer.body,
              );
              notify(saved ? "已导出" : "已取消导出");
            })
          }
        >
          <Download size={15} />
          导出正文
        </button>
      </div>
      {status && <small role="status">{status}</small>}
      <ErrorText text={action.message} />
      <Markdown plain={plain}>{answer.body}</Markdown>
    </article>
  );
}
export function Delivery({
  api,
  d,
  result,
}: {
  api: Workbench;
  d: Detail;
  result: Result;
}) {
  const { current, answers, preview, previous, supporting, mismatch } = result;
  function files(title: string, group: Result["current"]) {
    if (!group.files.length && !group.missing.length) return null;
    return (
      <div className="file-group">
        <h3>{title}</h3>
        {group.files.map((file) => (
          <FileRow
            api={api}
            id={d.task.id}
            file={file}
            key={file.id + ":" + file.sha256}
          />
        ))}
        {!!group.missing.length && (
          <p role="alert">
            有 {group.missing.length} 个文件缺少元数据，请刷新工单后重试。
          </p>
        )}
      </div>
    );
  }
  return (
    <section>
      {mismatch ? (
        <p role="alert">交付版本与工单不符，请刷新后核对。</p>
      ) : (
        !answers.length &&
        !current.files.length &&
        !current.missing.length && <p>本轮暂无交付内容</p>
      )}
      {files("本轮交付文件", current)}
      {answers.map((x, i) => (
        <Answer key={i} answer={x} index={i} />
      ))}
      {files("待补充材料预览", preview)}
      {files("辅助材料", supporting)}
      {files("历史交付文件 · 不参与本轮验收", previous)}
    </section>
  );
}
