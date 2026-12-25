import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Radio,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { useSSE } from '../../hooks/useSSE'
import type { SseQrPayload } from '../../hooks/useSSE'
import { api, getApiErrorMessage } from '../../lib/api'

interface CheckedInRecord {
  id: string
  studentId: string
  fullName: string
  rollNumber: string | null
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'
  markedAt: string
  distanceMeters: number | null
}

interface SessionDetailsResponse {
  session: {
    id: string
    title: string | null
    status: 'ACTIVE' | 'CLOSED'
    radiusMeters: number
    closedAt: string | null
    subject: { id: string; code: string; name: string }
    classRoom: { id: string; name: string }
  }
  qr: SseQrPayload | null
  records: CheckedInRecord[]
  enrolledStudents: Array<{ id: string }>
}

const QR_WINDOW_SECONDS = 15

export function LiveSessionPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [details, setDetails] = useState<SessionDetailsResponse | null>(null)
  const [qr, setQr] = useState<SseQrPayload | null>(null)
  const [secondsLeft, setSecondsLeft] = useState<number>(QR_WINDOW_SECONDS)
  const [records, setRecords] = useState<CheckedInRecord[]>([])
  const [closing, setClosing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reloadSession = useCallback(async () => {
    if (!id) return
    try {
      const res = await api.get<SessionDetailsResponse>(`/sessions/${id}`)
      setDetails(res.data)
      setQr(res.data.qr)
      setSecondsLeft(res.data.qr?.expiresInSeconds ?? QR_WINDOW_SECONDS)
      setRecords(res.data.records)
      setError(null)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load session'))
    }
  }, [id])

  useEffect(() => {
    if (!id) return
    let active = true
    api
      .get<SessionDetailsResponse>(`/sessions/${id}`)
      .then((res) => {
        if (!active) return
        setDetails(res.data)
        setQr(res.data.qr)
        setSecondsLeft(res.data.qr?.expiresInSeconds ?? QR_WINDOW_SECONDS)
        setRecords(res.data.records)
      })
      .catch((err) => {
        if (!active) return
        setError(getApiErrorMessage(err, 'Failed to load session'))
      })
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    if (details?.session.status !== 'ACTIVE') return
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? QR_WINDOW_SECONDS : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [details?.session.status])

  const { streamStatus } = useSSE(id, details?.session.status === 'ACTIVE', {
    onQrRefresh: (nextQr) => {
      setQr(nextQr)
      setSecondsLeft(nextQr.expiresInSeconds)
    },
    onAttendanceMarked: (payload) => {
      setRecords((prev) => {
        const rest = prev.filter((r) => r.studentId !== payload.studentId)
        return [
          {
            id: payload.recordId,
            studentId: payload.studentId,
            fullName: payload.fullName,
            rollNumber: payload.rollNumber,
            status: payload.status,
            markedAt: payload.markedAt,
            distanceMeters: payload.distanceMeters,
          },
          ...rest,
        ]
      })
    },
    onSessionClosed: () => {
      setQr(null)
      void reloadSession()
    },
  })

  const handleCloseSession = async () => {
    if (!id) return
    setClosing(true)
    try {
      await api.post(`/sessions/${id}/close`)
      await reloadSession()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to close session'))
    } finally {
      setClosing(false)
    }
  }

  const presentCount = useMemo(
    () => records.filter((r) => r.status === 'PRESENT').length,
    [records],
  )
  const lateCount = useMemo(
    () => records.filter((r) => r.status === 'LATE').length,
    [records],
  )
  const absentCount = useMemo(
    () => records.filter((r) => r.status === 'ABSENT').length,
    [records],
  )

  const ringRadius = 26
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset =
    ringCircumference *
    (1 - Math.max(0, Math.min(secondsLeft, QR_WINDOW_SECONDS)) / QR_WINDOW_SECONDS)

  return (
    <DashboardLayout
      title={
        details
          ? `${details.session.subject.code} — ${details.session.subject.name}`
          : 'Live Attendance Session'
      }
      subtitle={
        details
          ? `${details.session.classRoom.name} • ${details.session.title ?? 'Live Lecture'}`
          : 'Connecting to SSE stream...'
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/teacher')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </button>

          <div className="flex items-center gap-2">
            {details && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                Geofence: {details.session.radiusMeters}m
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                streamStatus === 'live'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : streamStatus === 'closed'
                    ? 'border-slate-200 bg-slate-100 text-slate-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              <Radio className={`h-3.5 w-3.5 ${streamStatus === 'live' ? 'animate-pulse' : ''}`} />
              {streamStatus === 'live'
                ? 'SSE Live'
                : streamStatus === 'closed'
                  ? 'Session Closed'
                  : 'Connecting...'}
            </span>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Side: 15s Rotating QR + Countdown Ring + Close Session */}
          <div className="lg:col-span-5 flex flex-col items-center justify-between rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex w-full items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Rotating Session QR</h2>
                <p className="text-xs text-slate-500">HMAC-SHA256 refreshes every 15s</p>
              </div>
              {details?.session.status === 'ACTIVE' && (
                <div className="relative flex h-16 w-16 items-center justify-center">
                  <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                    <circle
                      cx="32"
                      cy="32"
                      r={ringRadius}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="5"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r={ringRadius}
                      fill="none"
                      stroke={secondsLeft <= 4 ? '#f59e0b' : '#4f46e5'}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute text-sm font-bold text-slate-900">
                    {secondsLeft}s
                  </span>
                </div>
              )}
            </div>

            <div className="my-6 flex flex-col items-center justify-center">
              {details?.session.status === 'ACTIVE' && qr ? (
                <div className="rounded-2xl border-2 border-indigo-100 bg-white p-5 shadow-sm">
                  <QRCodeSVG value={qr.qrString} size={260} level="M" includeMargin />
                </div>
              ) : (
                <div className="flex h-64 w-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                  <XCircle className="h-10 w-10 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">Session Closed</p>
                </div>
              )}
              {qr && (
                <p className="mt-3 font-mono text-[11px] text-slate-400">
                  Window #{qr.window}
                </p>
              )}
            </div>

            <div className="w-full border-t border-slate-100 pt-4">
              {details?.session.status === 'ACTIVE' ? (
                <button
                  type="button"
                  disabled={closing}
                  onClick={() => void handleCloseSession()}
                  className="w-full rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {closing ? 'Closing Session...' : 'Close Session'}
                </button>
              ) : (
                <div className="rounded-xl bg-slate-100 px-4 py-2.5 text-center text-xs font-semibold text-slate-600">
                  Closed at{' '}
                  {details?.session.closedAt
                    ? new Date(details.session.closedAt).toLocaleTimeString()
                    : '-'}
                </div>
              )}
            </div>
          </div>

          {/* Right Side: Live Counter Cards & Real-Time SSE Attendance Table */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Present</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-emerald-600">{presentCount}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Late</span>
                  <Clock className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-2 text-2xl font-bold text-amber-500">{lateCount}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Absent</span>
                  <ShieldAlert className="h-4 w-4 text-rose-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-rose-600">{absentCount}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Enrolled</span>
                  <Users className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {details?.enrolledStudents.length ?? 0}
                </p>
              </div>
            </div>

            <div className="flex-1 rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Live Checked-In Students ({records.length})
                </h3>
                <span className="text-[11px] text-slate-500">SSE Stream</span>
              </div>
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Roll No</th>
                      <th className="px-4 py-2.5 font-semibold">Student</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 font-semibold">Distance</th>
                      <th className="px-4 py-2.5 font-semibold">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                          Waiting for student QR scans...
                        </td>
                      </tr>
                    ) : (
                      records.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-mono font-medium text-slate-700">
                            {rec.rollNumber ?? '-'}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {rec.fullName}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                rec.status === 'PRESENT'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : rec.status === 'LATE'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {rec.status}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-slate-500">
                            {rec.distanceMeters !== null
                              ? `${Math.round(rec.distanceMeters)}m`
                              : 'Override'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-500">
                            {new Date(rec.markedAt).toLocaleTimeString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
