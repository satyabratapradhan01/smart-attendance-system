import { useCallback, useEffect, useRef, useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'

interface HealthPayload {
  success: true
  status: string
  message: string
  uptime: number
  timestamp: string
}

type HealthState =
  | { kind: 'loading' }
  | { kind: 'healthy'; data: HealthPayload }
  | { kind: 'error'; errorMessage: string }

function isHealthPayload(value: unknown): value is HealthPayload {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    candidate.success === true &&
    typeof candidate.status === 'string' &&
    candidate.status.length > 0 &&
    typeof candidate.message === 'string' &&
    typeof candidate.uptime === 'number' &&
    Number.isFinite(candidate.uptime) &&
    candidate.uptime >= 0 &&
    typeof candidate.timestamp === 'string' &&
    !Number.isNaN(Date.parse(candidate.timestamp))
  )
}

const HEALTH_REQUEST_TIMEOUT_MS = 5000

async function fetchBackendHealth(
  signal: AbortSignal,
): Promise<HealthState | null> {
  const requestController = new AbortController()
  let timedOut = false

  const onParentAbort = () => {
    requestController.abort()
  }

  if (signal.aborted) {
    return null
  }
  signal.addEventListener('abort', onParentAbort, { once: true })

  const timeoutId = window.setTimeout(() => {
    timedOut = true
    requestController.abort()
  }, HEALTH_REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch('/api/health', {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: requestController.signal,
    })

    if (!response.ok) {
      return {
        kind: 'error',
        errorMessage: `Backend returned HTTP ${response.status}`,
      }
    }

    const rawBody: unknown = await response.json()
    if (!isHealthPayload(rawBody)) {
      return {
        kind: 'error',
        errorMessage: 'Unexpected health response format from backend',
      }
    }

    return { kind: 'healthy', data: rawBody }
  } catch (err: unknown) {
    if (timedOut) {
      return {
        kind: 'error',
        errorMessage: 'Backend health request timed out',
      }
    }
    if (
      signal.aborted ||
      (err instanceof DOMException && err.name === 'AbortError')
    ) {
      return null
    }
    return {
      kind: 'error',
      errorMessage: 'Unable to reach backend service on /api/health',
    }
  } finally {
    window.clearTimeout(timeoutId)
    signal.removeEventListener('abort', onParentAbort)
  }
}

function App() {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' })
  const activeControllerRef = useRef<AbortController | null>(null)

  const refreshHealth = useCallback(async () => {
    activeControllerRef.current?.abort()
    const controller = new AbortController()
    activeControllerRef.current = controller

    setHealth({ kind: 'loading' })
    const nextState = await fetchBackendHealth(controller.signal)
    if (nextState && !controller.signal.aborted) {
      setHealth(nextState)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    activeControllerRef.current = controller

    void fetchBackendHealth(controller.signal).then((nextState) => {
      if (nextState && !controller.signal.aborted) {
        setHealth(nextState)
      }
    })

    return () => {
      activeControllerRef.current?.abort()
      activeControllerRef.current = null
    }
  }, [])

  return (
    <>
      <section id="center">
        <div className="hero">
          <img src={heroImg} className="base" width="170" height="179" alt="" />
          <img src={reactLogo} className="framework" alt="React logo" />
          <img src={viteLogo} className="vite" alt="Vite logo" />
        </div>
        <div>
          <h1>QR Smart Attendance System</h1>
          <p>
            Frontend connected via same-origin Vite proxy <code>/api</code>
          </p>
        </div>

        <div className="health-card" aria-live="polite">
          <div className="health-header">
            <span className="health-title">Backend Health</span>
            <span className={`health-badge health-badge--${health.kind}`}>
              {health.kind === 'loading' && 'Checking...'}
              {health.kind === 'healthy' && health.data.status.toUpperCase()}
              {health.kind === 'error' && 'OFFLINE'}
            </span>
          </div>

          {health.kind === 'healthy' && (
            <dl className="health-details">
              <div>
                <dt>Message</dt>
                <dd>{health.data.message}</dd>
              </div>
              <div>
                <dt>Uptime</dt>
                <dd>{health.data.uptime.toFixed(1)}s</dd>
              </div>
              <div>
                <dt>Timestamp</dt>
                <dd>{new Date(health.data.timestamp).toLocaleString()}</dd>
              </div>
            </dl>
          )}

          {health.kind === 'error' && (
            <p className="health-error" role="alert">
              {health.errorMessage}
            </p>
          )}

          <button
            type="button"
            className="counter"
            onClick={() => void refreshHealth()}
            disabled={health.kind === 'loading'}
          >
            {health.kind === 'loading' ? 'Checking...' : 'Refresh Status'}
          </button>
        </div>
      </section>

      <div className="ticks"></div>
      <section id="spacer"></section>
    </>
  )
}

export default App
