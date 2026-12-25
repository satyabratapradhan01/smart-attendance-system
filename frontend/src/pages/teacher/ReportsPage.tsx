import { useEffect, useState } from 'react'
import { Calendar, Download, FileSpreadsheet } from 'lucide-react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { API_BASE_URL, api } from '../../lib/api'

interface SubjectItem {
  id: string
  code: string
  name: string
  classRoom: { name: string }
}

interface SessionItem {
  id: string
  startedAt: string
  subject: { code: string; name: string }
  classRoom: { name: string }
}

export function ReportsPage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([])
  const [sessions, setSessions] = useState<SessionItem[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))

  useEffect(() => {
    let active = true
    Promise.all([
      api.get<{ subjects: SubjectItem[] }>('/teacher/subjects'),
      api.get<{ sessions: SessionItem[] }>('/sessions/history'),
    ])
      .then(([subRes, sesRes]) => {
        if (!active) return
        setSubjects(subRes.data.subjects)
        setSessions(sesRes.data.sessions)
        if (sesRes.data.sessions[0]) setSelectedSessionId(sesRes.data.sessions[0].id)
        if (subRes.data.subjects[0]) setSelectedSubjectId(subRes.data.subjects[0].id)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  return (
    <DashboardLayout
      title="Excel Attendance Reports"
      subtitle="Download styled daily session reports and monthly matrix spreadsheets"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily Report Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Daily Session Report (.xlsx)</h2>
              <p className="text-xs text-slate-500">
                Includes Roll No, Name, Email, Status, Time, and Distance.
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Choose Session
            </label>
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subject.code} ({s.classRoom.name}) — {new Date(s.startedAt).toLocaleString()}
                </option>
              ))}
            </select>
          </div>

          <a
            href={
              selectedSessionId
                ? `${API_BASE_URL}/exports/daily/${selectedSessionId}`
                : '#!'
            }
            aria-disabled={!selectedSessionId}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white ${
              selectedSessionId
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : 'pointer-events-none bg-slate-300'
            }`}
          >
            <Download className="h-4 w-4" />
            Download Daily Excel
          </a>
        </div>

        {/* Monthly Matrix Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Monthly Matrix Report (.xlsx)</h2>
              <p className="text-xs text-slate-500">
                Students × dates matrix with Excel formulas and &lt;75% red highlighting.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Subject</label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code} — {sub.classRoom.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Month (YYYY-MM)
              </label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <a
            href={
              selectedSubjectId
                ? `${API_BASE_URL}/exports/monthly/${selectedSubjectId}?month=${encodeURIComponent(month)}`
                : '#!'
            }
            aria-disabled={!selectedSubjectId}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-white ${
              selectedSubjectId
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'pointer-events-none bg-slate-300'
            }`}
          >
            <Download className="h-4 w-4" />
            Download Monthly Matrix
          </a>
        </div>
      </div>
    </DashboardLayout>
  )
}
