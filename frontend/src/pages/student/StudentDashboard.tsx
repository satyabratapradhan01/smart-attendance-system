import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  QrCode,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { api, getApiErrorMessage } from '../../lib/api'

interface SubjectStat {
  subjectId: string
  code: string
  name: string
  teacherName: string
  className: string
  totalConducted: number
  present: number
  late: number
  absent: number
  excused: number
  attended: number
  percentage: number
  belowThreshold: boolean
}

interface SummaryResponse {
  summary: {
    overallPercentage: number
    totalConducted: number
    totalAttended: number
    belowThresholdCount: number
    deviceBound: boolean
    boundDevicePreview: string | null
  }
  subjects: SubjectStat[]
}

export function StudentDashboard() {
  const navigate = useNavigate()
  const [data, setData] = useState<SummaryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    api
      .get<SummaryResponse>('/attendance/my-summary')
      .then((res) => {
        if (!active) return
        setData(res.data)
      })
      .catch((err) => {
        if (!active) return
        setError(getApiErrorMessage(err, 'Failed to load attendance summary'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <DashboardLayout
      title="My Attendance"
      subtitle="Subject-wise attendance tracking & zero-proxy check-in"
    >
      <div className="space-y-6 pb-20">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Overall Attendance</span>
              <CheckCircle2
                className={`h-4 w-4 ${
                  (data?.summary.overallPercentage ?? 100) < 75
                    ? 'text-rose-600'
                    : 'text-emerald-600'
                }`}
              />
            </div>
            <p
              className={`mt-2 text-3xl font-bold ${
                (data?.summary.overallPercentage ?? 100) < 75
                  ? 'text-rose-600'
                  : 'text-slate-900'
              }`}
            >
              {loading ? '--' : `${data?.summary.overallPercentage ?? 100}%`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {data ? `${data.summary.totalAttended} of ${data.summary.totalConducted} classes` : ''}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Sub-75% Warnings</span>
              <AlertTriangle
                className={`h-4 w-4 ${
                  (data?.summary.belowThresholdCount ?? 0) > 0
                    ? 'text-rose-600'
                    : 'text-emerald-600'
                }`}
              />
            </div>
            <p
              className={`mt-2 text-3xl font-bold ${
                (data?.summary.belowThresholdCount ?? 0) > 0
                  ? 'text-rose-600'
                  : 'text-emerald-600'
              }`}
            >
              {loading ? '--' : data?.summary.belowThresholdCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {(data?.summary.belowThresholdCount ?? 0) > 0
                ? 'Attention required'
                : 'All subjects above 75%'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Device Binding</span>
              <Smartphone className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 flex items-center gap-2 text-base font-bold text-slate-900">
              {loading ? (
                '--'
              ) : data?.summary.deviceBound ? (
                <>
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                  Bound ({data.summary.boundDevicePreview})
                </>
              ) : (
                'Unbound (Binds on 1st scan)'
              )}
            </p>
            <p className="mt-1 text-xs text-slate-500">Admin reset required to switch devices</p>
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
              Do not clear site data or use Incognito mode—resetting browser storage changes
              your local device ID and locks check-in until an Admin resets it.
            </p>
          </div>
        </div>

        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            Subject-Wise Attendance
          </h2>
          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : !data || data.subjects.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No enrolled subjects found.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.subjects.map((sub) => (
                <div
                  key={sub.subjectId}
                  className={`rounded-xl border bg-white p-5 shadow-2xs ${
                    sub.belowThreshold ? 'border-rose-200' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                      {sub.code}
                    </span>
                    {sub.belowThreshold ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                        <AlertTriangle className="h-3 w-3" />
                        Below 75%
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        On Track
                      </span>
                    )}
                  </div>

                  <h3 className="mt-3 text-base font-semibold text-slate-900">{sub.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {sub.teacherName} • {sub.className}
                  </p>

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600">
                        {sub.attended}/{sub.totalConducted} sessions
                      </span>
                      <span
                        className={`font-bold ${
                          sub.belowThreshold ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {sub.percentage}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          sub.belowThreshold ? 'bg-rose-600' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, sub.percentage))}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center text-[11px]">
                    <div>
                      <span className="block font-bold text-emerald-600">{sub.present}</span>
                      <span className="text-slate-500">Present</span>
                    </div>
                    <div>
                      <span className="block font-bold text-amber-500">{sub.late}</span>
                      <span className="text-slate-500">Late</span>
                    </div>
                    <div>
                      <span className="block font-bold text-rose-600">{sub.absent}</span>
                      <span className="text-slate-500">Absent</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate('/student/scan')}
        className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2.5 rounded-full bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-700"
      >
        <QrCode className="h-5 w-5" />
        Scan QR
      </button>
    </DashboardLayout>
  )
}
