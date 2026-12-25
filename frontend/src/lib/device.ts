const DEVICE_ID_STORAGE_KEY = 'qr_attendance_device_id'

/**
 * Returns a stable per-browser device identifier stored in localStorage.
 * Used for zero-proxy device binding on first student scan.
 */
export function getOrCreateDeviceId(): string {
  const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY)
  if (existing && existing.length >= 8) {
    return existing
  }

  const generated =
    typeof window.crypto?.randomUUID === 'function'
      ? `dev-${window.crypto.randomUUID()}`
      : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`

  window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated)
  return generated
}
