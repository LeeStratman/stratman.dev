import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import type { ReactNode } from "react"
import { toast } from "sonner"
import {
  DISCOVERIES,
  EMPTY_PROGRESS,
  STORAGE_KEY,
  mergeProgress,
  parseProgress,
  recordDiscovery,
  serializeProgress,
} from "@/lib/discoveries"
import { deviceStorage } from "@/lib/device-storage"
import type { DiscoveryId, Progress } from "@/lib/discoveries"
import type { DeviceStorage } from "@/lib/device-storage"

export interface DiscoveryContextValue {
  readonly progress: Progress
  /** Records a find; announces it with a toast only the first time on this device. */
  discover: (id: DiscoveryId) => void
}

const TOAST_DURATION_MS = 4_000

function announce(id: DiscoveryId, count: number) {
  const name = DISCOVERIES.find((discovery) => discovery.id === id)?.name ?? id
  toast(`✦ Discovery ${count} of ${DISCOVERIES.length}: ${name}`, { duration: TOAST_DURATION_MS })
}

const DiscoveryContext = createContext<DiscoveryContextValue>({
  progress: EMPTY_PROGRESS,
  discover: () => {},
})

/**
 * Holds discovery progress for the page. Progress is browser-only, so the
 * server render (and the first client render) start empty and the saved
 * progress loads after hydration — or sooner, if something is discovered first.
 */
export function DiscoveryProvider({ children, storage }: { children: ReactNode; storage?: DeviceStorage }) {
  const storageRef = useRef<DeviceStorage | null>(storage ?? null)
  const progressRef = useRef<Progress | null>(null)
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS)

  /** Children's mount effects can discover before ours runs, so loading is lazy and shared. */
  const loadedProgress = useCallback((): Progress => {
    storageRef.current ??= deviceStorage(STORAGE_KEY)
    progressRef.current ??= parseProgress(storageRef.current.read())
    return progressRef.current
  }, [])

  /** Folds in anything another tab saved since this tab last looked. */
  const syncWithSaved = useCallback((): Progress => {
    const saved = parseProgress(storageRef.current?.read() ?? null)
    progressRef.current = mergeProgress(loadedProgress(), saved)
    return progressRef.current
  }, [loadedProgress])

  useEffect(() => setProgress(loadedProgress()), [loadedProgress])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setProgress(syncWithSaved())
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [syncWithSaved])

  const discover = useCallback(
    (id: DiscoveryId) => {
      const result = recordDiscovery(syncWithSaved(), id)
      progressRef.current = result.progress
      setProgress(result.progress)
      if (!result.isNew) return
      storageRef.current?.write(serializeProgress(result.progress))
      announce(id, result.count)
    },
    [syncWithSaved],
  )

  const value = useMemo(() => ({ progress, discover }), [progress, discover])
  return <DiscoveryContext.Provider value={value}>{children}</DiscoveryContext.Provider>
}

export function useDiscoveries(): DiscoveryContextValue {
  return useContext(DiscoveryContext)
}
