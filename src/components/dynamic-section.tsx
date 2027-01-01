import { lazy, Suspense  } from "react"
import type {ComponentType} from "react";
import { ClientOnly } from "@tanstack/react-router"
import { Loading } from "@/components/loading"

// Canvas and WebGL sections can't render on the server, so they sit behind
// <ClientOnly> and load their chunk lazily on the client.
export function clientSection(
  loader: () => Promise<{ default: ComponentType }>,
): ComponentType {
  const Lazy = lazy(loader)
  return function ClientSection() {
    return (
      <ClientOnly fallback={<Loading />}>
        <Suspense fallback={<Loading />}>
          <Lazy />
        </Suspense>
      </ClientOnly>
    )
  }
}

// About
export const PendulumViz = clientSection(() =>
  import("@/components/pendulum-viz").then((m) => ({ default: m.PendulumViz })),
)
