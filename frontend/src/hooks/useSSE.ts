import { useEffect, useRef, useState } from 'react'
import { API_BASE_URL } from '../lib/api'

export interface SseQrPayload {
  sessionId: string
  window: number
  signature: string
  expiresInSeconds: number
  qrString: string
}

export interface SseAttendanceMarkedPayload {
  recordId: string
  studentId: string
  fullName: string
  rollNumber: string | null
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'
  markedAt: string
  distanceMeters: number | null
  markedBy?: string
  presentCount?: number
  lateCount?: number
}

export interface UseSseCallbacks {
  onQrRefresh?: (qr: SseQrPayload) => void
  onAttendanceMarked?: (payload: SseAttendanceMarkedPayload) => void
  onSessionClosed?: () => void
}

export function useSSE(
  sessionId: string | undefined,
  enabled: boolean,
  callbacks: UseSseCallbacks = {},
) {
  const [streamStatus, setStreamStatus] = useState<'idle' | 'connecting' | 'live' | 'closed'>(
    enabled ? 'connecting' : 'idle',
  )
  const callbacksRef = useRef(callbacks)

  useEffect(() => {
    callbacksRef.current = callbacks
  })

  useEffect(() => {
    if (!sessionId || !enabled) {
      return
    }

    const es = new EventSource(`${API_BASE_URL}/sessions/${sessionId}/stream`, {
      withCredentials: true,
    })

    es.addEventListener('qr_refresh', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as SseQrPayload
        setStreamStatus('live')
        callbacksRef.current.onQrRefresh?.(data)
      } catch {
        // Ignore malformed SSE message
      }
    })

    es.addEventListener('init', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          qr: SseQrPayload
          status: 'ACTIVE' | 'CLOSED'
        }
        setStreamStatus(data.status === 'ACTIVE' ? 'live' : 'closed')
        callbacksRef.current.onQrRefresh?.(data.qr)
      } catch {
        // Ignore malformed SSE message
      }
    })

    es.addEventListener('attendance_marked', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as SseAttendanceMarkedPayload
        callbacksRef.current.onAttendanceMarked?.(data)
      } catch {
        // Ignore malformed SSE message
      }
    })

    es.addEventListener('session_closed', () => {
      setStreamStatus('closed')
      callbacksRef.current.onSessionClosed?.()
      es.close()
    })

    es.onerror = () => {
      setStreamStatus((prev) => (prev === 'closed' ? 'closed' : 'connecting'))
    }

    return () => {
      es.close()
    }
  }, [sessionId, enabled])

  return {
    streamStatus: !enabled ? 'closed' : streamStatus,
  }
}
