/** Text saved on this device under one key. */
export interface DeviceStorage {
  read: () => string | null
  write: (value: string) => void
}

/** `localStorage` under `key`, falling back to memory for the session if the browser refuses it. */
export function deviceStorage(key: string): DeviceStorage {
  let memory: string | null = null
  let isAvailable = true
  return {
    read() {
      if (!isAvailable) return memory
      try {
        return window.localStorage.getItem(key)
      } catch {
        // Private modes and blocked storage throw; the value then lives only for this session.
        isAvailable = false
        return memory
      }
    },
    write(value) {
      memory = value
      if (!isAvailable) return
      try {
        window.localStorage.setItem(key, value)
      } catch {
        // Quota or policy errors: keep the in-memory copy; the visitor never sees a storage error.
        isAvailable = false
      }
    },
  }
}
