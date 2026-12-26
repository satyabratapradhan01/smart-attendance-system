import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Download,
  MailWarning,
  Percent,
  Radio,
  Users,
} from 'lucide-react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { api, getApiErrorMessage } from '../../lib/api'
import { downloadExcelBlob } from '../../lib/download'

interface OverviewMetrics {
  teacherCount: number
  studentCount: number
  subjectCount: number
  activeSessionsCount: number
  lowAttendanceStudentsCount: number
  branchAttendancePercentage: number
}

interface AnalyticsData {
  branchAttendancePercentage: number
  totalClasses: number
  totalClassGroups: number
  activeSessionsCount: number
  totalStudents: number
  belowThresholdCount: number
  studentsBelow75: Array<{
    id: string
    fullName: string
    email: string
    rollNumber: string | null
    className: string | null
    attendedCount: number
    totalCount: number
    attendancePercentage: number
    belowThresholdSubjects: Array<{
      subjectId: string
      code: string
      name: string
      percentage: number
    }>
  }>
}

interface ActiveSession {
  id: string
  subject: { code: string; name: string }
  classRoom: { name: string }
  teacher: { fullName: string }
  _count: { records: number }
}

export function AdminDashboard() {
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null)
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([
      api.get<{
        metrics: OverviewMetrics
        activeSessions: ActiveSession[]
      }>('/admin/overview'),
      api.get<AnalyticsData>('/admin/analytics'),
    ])
      .then(([ovRes, anRes]) => {
        if (!active) return
        setMetrics(ovRes.data.metrics)
        setActiveSessions(ovRes.data.activeSessions)
        setAnalytics(anRes.data)
      })
      .catch((err) => {
        if (!active) return
        setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load analytics') })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleSendAlerts = async () => {
    try {
      const res = await api.post<{ alertsDispatched: number }>('/admin/alerts/low-attendance')
      setBanner({
        kind: 'ok',
        text: `Dispatched ${res.data.alertsDispatched} low-attendance (<75%) notification(s).`,
      })
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to send alerts') })
    }
  }

  const handleExportBranch = async () => {
    setExporting(true)
    setBanner(null)
    try {
      await downloadExcelBlob('/admin/reports/export', 'branch-attendance-report.xlsx')
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to export branch Excel') })
    } finally {
      setExporting(false)
    }
  }

  return (
    <DashboardLayout
      title="Branch Analytics & Overview"
      subtitle="Main Branch attendance health, live sessions & sub-75% defaulter tracking"
    >
      <div className="space-y-6">
        {banner && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs font-medium ${
              banner.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Branch Attendance %</span>
              <Percent className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {loading ? '--' : `${analytics?.branchAttendancePercentage ?? 100}%`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across {analytics?.totalClasses ?? 0} conducted lecture(s)
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Live Classes Now</span>
              <Radio className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {loading ? '--' : `${analytics?.activeSessionsCount ?? 0} / 4`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {analytics?.totalClassGroups ?? 0} class groups configured
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Teachers & Students</span>
              <Users className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {loading ? '--' : `${metrics?.teacherCount ?? 0} / ${metrics?.studentCount ?? 0}`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {metrics?.subjectCount ?? 0} active subjects
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Below 75% Defaulters</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-rose-600">
              {loading ? '--' : analytics?.belowThresholdCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Students requiring warning</p>
          </div>
        </div>

        {/* Operations Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Branch Actions</h2>
              <p className="text-xs text-slate-500">
                Notify students below 75% or export branch-wide Excel logs.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleSendAlerts()}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <MailWarning className="h-4 w-4" />
              Send &lt;75% Alerts
            </button>
            <button
              type="button"
              onClick={() => void handleExportBranch()}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {exporting ? 'Exporting...' : 'Export Branch Excel'}
            </button>
          </div>
        </div>

        {/* Sub-75% Defaulters Table */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Students Below 75% Attendance ({analytics?.studentsBelow75.length ?? 0})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Roll No</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Attended</th>
                  <th className="px-4 py-3 font-semibold">Percentage</th>
                  <th className="px-4 py-3 font-semibold">Flagged Subjects</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!analytics || analytics.studentsBelow75.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      No students are currently below 75% attendance.
                    </td>
                  </tr>
                ) : (
                  analytics.studentsBelow75.map((st) => (
                    <tr key={st.id} className="hover:bg-rose-50/30">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-700">
                        {st.rollNumber ?? '-'}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{st.fullName}</p>
                        <p className="text-[11px] text-slate-500">{st.email}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{st.className ?? '-'}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {st.attendedCount} / {st.totalCount}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 border border-rose-200">
                          {st.attendancePercentage}%
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {st.belowThresholdSubjects.map((sub) => (
                            <span
                              key={sub.subjectId}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {sub.code} ({sub.percentage}%)
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Sessions */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Active Live Sessions ({activeSessions.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {activeSessions.length === 0 ? (
              <p className="px-5 py-6 text-center text-xs text-slate-500">
                No classes currently streaming.
              </p>
            ) : (
              activeSessions.map((ses) => (
                <div key={ses.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {ses.subject.code} — {ses.subject.name}
                    </p>
                    <p className="text-slate-500">
                      {ses.teacher.fullName} • {ses.classRoom.name}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                    {ses._count.records} checked in
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
