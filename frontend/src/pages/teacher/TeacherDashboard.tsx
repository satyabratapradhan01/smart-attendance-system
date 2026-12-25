import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  MapPin,
  Play,
  Radio,
  Users,
  X,
} from 'lucide-react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { useGeolocation } from '../../hooks/useGeolocation'
import { api, getApiErrorMessage } from '../../lib/api'

interface SubjectItem {
  id: string
  code: string
  name: string
  credits: number
  classRoom: { id: string; name: string; semester: number }
  department: { id: string; name: string; code: string }
  enrolledCount: number
  totalSessions: number
  activeSession: { id: string; startedAt: string; radiusMeters: number } | null
}

interface SessionHistoryItem {
  id: string
  title: string | null
  status: 'ACTIVE' | 'CLOSED'
  startedAt: string
  subject: { id: string; code: string; name: string }
  classRoom: { id: string; name: string }
  presentCount: number
  lateCount: number
  absentCount: number
}

export function TeacherDashboard() {
  const navigate = useNavigate()
  const { coords } = useGeolocation()

  const [subjects, setSubjects] = useState<SubjectItem[]>([])
  const [history, setHistory] = useState<SessionHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedSubject, setSelectedSubject] = useState<SubjectItem | null>(null)
  const [sessionTitle, setSessionTitle] = useState('')
  const [latitude, setLatitude] = useState('28.6139')
  const [longitude, setLongitude] = useState('77.2090')
  const [radiusMeters, setRadiusMeters] = useState('50')
  const [lateAfterMinutes, setLateAfterMinutes] = useState('10')
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([
      api.get<{ subjects: SubjectItem[] }>('/teacher/subjects'),
      api.get<{ sessions: SessionHistoryItem[] }>('/sessions/history'),
    ])
      .then(([subRes, histRes]) => {
        if (!active) return
        setSubjects(subRes.data.subjects)
        setHistory(histRes.data.sessions)
      })
      .catch((err) => {
        if (!active) return
        setError(getApiErrorMessage(err, 'Failed to load teaching dashboard'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const openStartModal = (sub: SubjectItem) => {
    setSelectedSubject(sub)
    setSessionTitle(`${sub.code} Lecture`)
    setStartError(null)
    if (coords) {
      setLatitude(coords.latitude.toFixed(6))
      setLongitude(coords.longitude.toFixed(6))
    }
  }

  const handleStartSession = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedSubject) return
    setStarting(true)
    setStartError(null)
    try {
      const res = await api.post<{ session: { id: string } }>('/sessions/start', {
        subjectId: selectedSubject.id,
        title: sessionTitle.trim() || undefined,
        latitude: Number(latitude),
        longitude: Number(longitude),
        radiusMeters: Number(radiusMeters),
        lateAfterMinutes: Number(lateAfterMinutes),
      })
      navigate(`/teacher/session/${res.data.session.id}`)
    } catch (err) {
      setStartError(getApiErrorMessage(err, 'Failed to start session'))
    } finally {
      setStarting(false)
    }
  }

  return (
    <DashboardLayout
      title="Teacher Dashboard"
      subtitle="Assigned classes, live QR sessions & attendance history"
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            Assigned Classes & Subjects
          </h2>
          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {subjects.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                        {sub.code}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        {sub.classRoom.name}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-slate-900">{sub.name}</h3>
                    <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {sub.enrolledCount} Students
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {sub.totalSessions} Sessions
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    {sub.activeSession ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/teacher/session/${sub.activeSession!.id}`)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Radio className="h-4 w-4 animate-pulse" />
                        Open Live Session
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openStartModal(sub)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start Session
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Recent Sessions</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Subject</th>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Present / Late / Absent</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((ses) => (
                  <tr key={ses.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {ses.subject.code} — {ses.subject.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{ses.classRoom.name}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {new Date(ses.startedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          ses.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {ses.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      <span className="text-emerald-600">{ses.presentCount}</span> /{' '}
                      <span className="text-amber-500">{ses.lateCount}</span> /{' '}
                      <span className="text-rose-600">{ses.absentCount}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/teacher/session/${ses.id}`)}
                        className="font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        {ses.status === 'ACTIVE' ? 'Open Live' : 'View'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {selectedSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Start Attendance Session</h3>
                <p className="text-xs text-slate-500">
                  {selectedSubject.code} • {selectedSubject.classRoom.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubject(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {startError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {startError}
              </div>
            )}

            <form onSubmit={(e) => void handleStartSession(e)} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Title</label>
                <input
                  type="text"
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Radius (meters)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    required
                    value={radiusMeters}
                    onChange={(e) => setRadiusMeters(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-amber-500" />
                    Late After (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={lateAfterMinutes}
                    onChange={(e) => setLateAfterMinutes(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedSubject(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={starting}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {starting ? 'Starting...' : 'Launch Live QR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
