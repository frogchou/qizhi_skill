import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Render untrusted business text without navigation, raw HTML or remote media.
export const Markdown = memo(function Markdown({
  children,
  inline = false,
  plain = false,
}: {
  children: string;
  inline?: boolean;
  plain?: boolean;
}) {
  if (plain) return <div className="plain">{children}</div>;
  const Body = inline ? "span" : "div";
  return (
    <Body className={inline ? "inline-md" : "markdown"}>
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        allowedElements={
          inline ? ["strong", "em", "code", "del", "img", "a"] : undefined
        }
        unwrapDisallowed={inline}
        components={{
          a: ({ href, children }) => (
            <span title={href || undefined} className="reference">
              {children}
            </span>
          ),
          img: ({ alt }) => <span>{alt || "图片"}</span>,
          table: ({ children }) => (
            <div className="table-scroll">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </Body>
  );
});
