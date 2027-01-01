"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import { codeToHtml } from "shiki"

interface CodeBlockProps {
  code: string
  language?: string
  filename?: string
  showLineNumbers?: boolean
}

const COPIED_FEEDBACK_MS = 2000

// Shiki wraps its output in <pre><code>; strip those so each line can sit in its own table row.
function splitHighlightedLines(html: string): string[] {
  return html.replace(/<\/?(pre|code)[^>]*>/g, "").split("\n")
}

/** Shiki-highlighted HTML per line, or null until it is ready (or if highlighting fails). */
function useHighlightedLines(code: string, language: string): string[] | null {
  const sourceKey = `${language}\n${code}`
  const [result, setResult] = useState<{ sourceKey: string; lines: string[] } | null>(null)

  useEffect(() => {
    let isCurrent = true
    codeToHtml(code, { lang: language, theme: "github-dark-default" })
      .then((html) => {
        if (isCurrent) setResult({ sourceKey, lines: splitHighlightedLines(html) })
      })
      .catch((error: unknown) => {
        // Non-fatal: the block keeps rendering the plain-text fallback.
        console.warn(`Shiki could not highlight language "${language}"; showing plain text.`, error)
      })
    return () => {
      isCurrent = false
    }
  }, [code, language, sourceKey])

  return result?.sourceKey === sourceKey ? result.lines : null
}

function useCopyToClipboard(text: string) {
  const [isCopied, setIsCopied] = useState(false)
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(resetTimer.current), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch (error) {
      console.warn("Copy to clipboard failed (permission denied or insecure context).", error)
      return
    }
    setIsCopied(true)
    clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MS)
  }

  return { isCopied, copy }
}

export function CodeBlock({ code, language = "typescript", filename, showLineNumbers = true }: CodeBlockProps) {
  const source = code.trim()
  const lines = source.split("\n")
  const highlightedLines = useHighlightedLines(source, language)
  const { isCopied, copy } = useCopyToClipboard(source)

  return (
    <div className="group relative my-6 overflow-hidden rounded-lg border border-border bg-[#0d1117] text-[#e6edf3]">
      {filename && (
        <div className="flex items-center justify-between border-b border-border/50 bg-[#161b22] px-4 py-2">
          <span className="font-mono text-sm text-[#8b949e]">{filename}</span>
          <span className="rounded bg-[#0d1117] px-2 py-0.5 font-mono text-xs text-[#8b949e]">{language}</span>
        </div>
      )}
      <div className="relative">
        <button
          onClick={() => void copy()}
          className="absolute right-3 top-3 z-10 rounded-md border border-border/50 bg-[#161b22] p-2 opacity-0 transition-opacity hover:bg-[#21262d] group-hover:opacity-100"
          aria-label="Copy code"
        >
          {isCopied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4 text-[#8b949e]" />}
        </button>
        <div className="overflow-x-auto p-4 text-sm">
          <table className="w-full border-collapse">
            <tbody>
              {/* Lines are fixed positions in the source, so the index is their identity. */}
              {lines.map((line, index) => (
                <tr key={index} className="leading-6">
                  {showLineNumbers && (
                    <td className="select-none pr-4 text-right align-top font-mono text-[#8b949e] w-8">
                      {index + 1}
                    </td>
                  )}
                  {highlightedLines ? (
                    <td className="whitespace-pre font-mono">
                      <div dangerouslySetInnerHTML={{ __html: highlightedLines[index] || "&nbsp;" }} />
                    </td>
                  ) : (
                    <td className="whitespace-pre font-mono">{line || " "}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
