import { useEffect, useState } from 'react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { api, getApiErrorMessage } from '../../lib/api'

interface HistoryRecord {
  id: string
  subjectCode: string
  subjectName: string
  className: string
  sessionTitle: string | null
  sessionDate: string
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'
  markedAt: string
  distanceMeters: number | null
  markedBy: string
  overrideReason: string | null
}

export function HistoryPage() {
  const [records, setRecords] = useState<HistoryRecord[]>([])
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const query = statusFilter !== 'ALL' ? `?status=${statusFilter}` : ''
    api
      .get<{ records: HistoryRecord[] }>(`/attendance/my-history${query}`)
      .then((res) => {
        if (!active) return
        setRecords(res.data.records)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(getApiErrorMessage(err, 'Failed to load attendance history'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [statusFilter])

  return (
    <DashboardLayout
      title="Attendance History"
      subtitle="Personal scan & override log across enrolled subjects"
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'PRESENT', 'LATE', 'EXCUSED', 'ABSENT'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setLoading(true)
                setStatusFilter(status)
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                statusFilter === status
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Subject</th>
                  <th className="px-4 py-3 font-semibold">Session</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Distance / Method</th>
                  <th className="px-4 py-3 font-semibold">Notes</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Loading history...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No matching attendance records.
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {rec.subjectCode} — {rec.subjectName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {rec.sessionTitle ?? 'Lecture'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            rec.status === 'PRESENT'
                              ? 'bg-emerald-50 text-emerald-700'
                              : rec.status === 'LATE'
                                ? 'bg-amber-50 text-amber-700'
                                : rec.status === 'EXCUSED'
                                  ? 'bg-indigo-50 text-indigo-700'
                                  : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {rec.distanceMeters !== null
                          ? `${Math.round(rec.distanceMeters)} m`
                          : rec.markedBy}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{rec.overrideReason ?? '-'}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(rec.markedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
