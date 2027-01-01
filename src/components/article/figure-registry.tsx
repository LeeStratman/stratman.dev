import type { ComponentType } from "react"

/**
 * The component behind each `viz:` id in src/lib/vizzes.ts. Wrap each one in
 * `clientSection()` (src/components/dynamic-section.tsx) so it loads lazily and
 * never renders on the server:
 *
 *   "my-figure": clientSection(() => import("@/components/my-figure").then((m) => ({ default: m.MyFigure }))),
 */
export const figureVisualizations: Partial<Record<string, ComponentType>> = {}
