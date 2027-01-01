import { Focus } from "lucide-react"
import { useFocusMode } from "@/components/focus-mode-context"

/** Turns focus mode on or off: a still sky and a dark backing behind the article. */
export function FocusToggle() {
  const { isOn, setOn } = useFocusMode()

  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={() => setOn(!isOn)}
      className={`inline-flex items-center gap-1 align-bottom motion-safe:transition-colors ${
        isOn ? "text-primary" : "hover:text-primary"
      }`}
    >
      <Focus className="size-3.5" aria-hidden="true" />
      Focus mode
    </button>
  )
}
