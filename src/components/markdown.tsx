import ReactMarkdown from "react-markdown"
import type {Components} from "react-markdown";
import remarkGfm from "remark-gfm"
import { CodeBlock } from "@/components/code-block"

/** Pull a `title="..."` value out of a fenced code block's meta string. */
function parseTitle(meta?: string | null): string | undefined {
  if (!meta) return undefined
  const match = /title="([^"]*)"/.exec(meta)
  return match?.[1]
}

export const markdownComponents: Components = {
  // The default would wrap our block-level CodeBlock (a <div>) in a <pre>,
  // which is invalid HTML. Unwrap it and let the `code` renderer decide.
  pre: ({ children }) => <>{children}</>,
  code({ node, className, children, ...props }) {
    const match = /language-(\w+)/.exec(className ?? "")
    if (match) {
      const meta = (node?.data as { meta?: string } | undefined)?.meta
      return (
        <CodeBlock
          code={String(children).replace(/\n$/, "")}
          language={match[1]}
          filename={parseTitle(meta)}
        />
      )
    }
    return (
      <code className={className} {...props}>
        {children}
      </code>
    )
  },
}

export function Markdown({ content }: { content: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
      {content}
    </ReactMarkdown>
  )
}
