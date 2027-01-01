// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { useEffect } from "react"
import { toast } from "sonner"
import { afterEach, describe, expect, it, vi } from "vitest"
import { DiscoveryProvider, useDiscoveries } from "@/components/discovery-context"
import { serializeProgress } from "@/lib/discoveries"
import type { DeviceStorage } from "@/lib/device-storage"
import type { DiscoveryId } from "@/lib/discoveries"

vi.mock("sonner", () => ({ toast: vi.fn() }))
const toastMock = vi.mocked(toast)

function memoryStorage(initial: string | null = null): DeviceStorage & { saved: () => string | null } {
  let value = initial
  return {
    read: () => value,
    write: (next) => {
      value = next
    },
    saved: () => value,
  }
}

/** Makes the browser refuse storage, as private modes and blocked cookies do. */
function blockLocalStorage() {
  const refuse = () => {
    throw new DOMException("blocked", "SecurityError")
  }
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse })
}

/** Calls discover(id) from its own mount effect, like a trigger firing on page load. */
function DiscoverOnMount({ id }: { id: DiscoveryId }) {
  const { discover } = useDiscoveries()
  useEffect(() => discover(id), [discover, id])
  return null
}

/** Exposes `discover` so a test can call it later, like a visitor acting in an already-open tab. */
function DiscoverHandle({ onReady }: { onReady: (discover: (id: DiscoveryId) => void) => void }) {
  onReady(useDiscoveries().discover)
  return null
}

function FoundCount() {
  return <output>{useDiscoveries().progress.found.size}</output>
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  toastMock.mockClear()
})

describe("DiscoveryProvider", () => {
  it("announces a new discovery with its number and name", () => {
    render(
      <DiscoveryProvider storage={memoryStorage()}>
        <DiscoverOnMount id="big-bang" />
      </DiscoveryProvider>,
    )

    expect(toastMock).toHaveBeenCalledWith("✦ Discovery 1 of 6: Big Bang", expect.anything())
  })

  it("stays silent for a discovery already saved on this device", () => {
    const saved = memoryStorage(serializeProgress({ found: new Set<DiscoveryId>(["big-bang"]) }))

    render(
      <DiscoveryProvider storage={saved}>
        <DiscoverOnMount id="big-bang" />
      </DiscoveryProvider>,
    )

    expect(toastMock).not.toHaveBeenCalled()
  })

  it("saves a discovery so it is remembered after a reload", () => {
    const storage = memoryStorage()
    render(
      <DiscoveryProvider storage={storage}>
        <DiscoverOnMount id="wish-granted" />
      </DiscoveryProvider>,
    )
    cleanup()

    render(
      <DiscoveryProvider storage={storage}>
        <FoundCount />
      </DiscoveryProvider>,
    )

    expect(screen.getByRole("status").textContent).toBe("1")
  })

  it("still announces discoveries, without error, when the browser blocks storage", () => {
    blockLocalStorage()

    render(
      <DiscoveryProvider>
        <DiscoverOnMount id="first-contact" />
      </DiscoveryProvider>,
    )

    expect(toastMock).toHaveBeenCalledWith("✦ Discovery 1 of 6: First Contact", expect.anything())
  })

  it("treats corrupt saved progress as no progress", () => {
    render(
      <DiscoveryProvider storage={memoryStorage("{not json")}>
        <FoundCount />
      </DiscoveryProvider>,
    )

    expect(screen.getByRole("status").textContent).toBe("0")
  })

  it("keeps another tab's discovery when this tab saves an older snapshot", () => {
    const sharedStorage = memoryStorage()
    let discoverInStaleTab: (id: DiscoveryId) => void = () => {}
    render(
      <DiscoveryProvider storage={sharedStorage}>
        <DiscoverHandle onReady={(discover) => (discoverInStaleTab = discover)} />
      </DiscoveryProvider>,
    )
    render(
      <DiscoveryProvider storage={sharedStorage}>
        <DiscoverOnMount id="big-bang" />
      </DiscoveryProvider>,
    )
    toastMock.mockClear()

    act(() => discoverInStaleTab("first-contact"))

    expect(sharedStorage.saved()).toBe(serializeProgress({ found: new Set<DiscoveryId>(["first-contact", "big-bang"]) }))
    expect(toastMock).toHaveBeenCalledWith("✦ Discovery 2 of 6: First Contact", expect.anything())
  })

  it("announces a discovery only once when it happens twice in a session", () => {
    let discover: (id: DiscoveryId) => void = () => {}
    render(
      <DiscoveryProvider storage={memoryStorage()}>
        <DiscoverHandle onReady={(d) => (discover = d)} />
      </DiscoveryProvider>,
    )

    act(() => {
      discover("big-bang")
      discover("big-bang")
    })

    expect(toastMock).toHaveBeenCalledOnce()
  })

  it("forgets discoveries after a reload when the browser blocks storage", () => {
    blockLocalStorage()
    render(
      <DiscoveryProvider>
        <DiscoverOnMount id="first-contact" />
      </DiscoveryProvider>,
    )
    cleanup()

    render(
      <DiscoveryProvider>
        <FoundCount />
      </DiscoveryProvider>,
    )

    expect(screen.getByRole("status").textContent).toBe("0")
  })
})
