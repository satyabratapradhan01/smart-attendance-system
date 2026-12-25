import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Edit3, X } from 'lucide-react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { api, getApiErrorMessage } from '../../lib/api'

interface SessionOption {
  id: string
  title: string | null
  startedAt: string
  subject: { code: string; name: string }
  classRoom: { name: string }
}

interface SessionRecord {
  id: string
  studentId: string
  fullName: string
  rollNumber: string | null
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'
  markedAt: string
  notes: string | null
}

export function RecordsPage() {
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [records, setRecords] = useState<SessionRecord[]>([])
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const [editingRecord, setEditingRecord] = useState<SessionRecord | null>(null)
  const [nextStatus, setNextStatus] = useState<'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'>('PRESENT')
  const [overrideReason, setOverrideReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api
      .get<{ sessions: SessionOption[] }>('/sessions/history')
      .then((res) => {
        if (!active) return
        setSessions(res.data.sessions)
        if (res.data.sessions[0]) {
          setSelectedSessionId(res.data.sessions[0].id)
        }
      })
      .catch((err) => {
        if (!active) return
        setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load sessions') })
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selectedSessionId) return
    let active = true
    api
      .get<{ records: SessionRecord[] }>(`/sessions/${selectedSessionId}`)
      .then((res) => {
        if (!active) return
        setRecords(res.data.records)
      })
      .catch((err) => {
        if (!active) return
        setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load records') })
      })
    return () => {
      active = false
    }
  }, [selectedSessionId])

  const handleSubmitOverride = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingRecord) return
    setSaving(true)
    try {
      await api.patch(`/attendance/${editingRecord.id}/override`, {
        status: nextStatus,
        overrideReason,
      })
      setEditingRecord(null)
      setOverrideReason('')
      setBanner({ kind: 'ok', text: `Updated record for ${editingRecord.fullName}.` })
      const res = await api.get<{ records: SessionRecord[] }>(`/sessions/${selectedSessionId}`)
      setRecords(res.data.records)
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to override record') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardLayout
      title="Attendance Records & Overrides"
      subtitle="Audit session attendance and apply manual corrections with mandatory reasons"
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

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <label className="text-xs font-semibold text-slate-700">Select Session:</label>
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="min-w-72 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.subject.code} ({s.classRoom.name}) — {new Date(s.startedAt).toLocaleString()}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Roll No</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Override Reason</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No attendance records for this session.
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-medium text-slate-700">
                        {rec.rollNumber ?? '-'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{rec.fullName}</td>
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
                      <td className="px-4 py-3 text-slate-500">{rec.notes ?? '-'}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(rec.markedAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRecord(rec)
                            setNextStatus(rec.status)
                            setOverrideReason(rec.notes ?? '')
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3 w-3 text-indigo-600" />
                          Override
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Manual Attendance Override</h3>
                <p className="text-xs text-slate-500">
                  {editingRecord.fullName} ({editingRecord.rollNumber ?? '-'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitOverride(e)} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(e.target.value as 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED')
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="PRESENT">PRESENT</option>
                  <option value="LATE">LATE</option>
                  <option value="EXCUSED">EXCUSED</option>
                  <option value="ABSENT">ABSENT</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mandatory Audit Reason
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  placeholder="e.g., Medical excuse verified by department office"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Override'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
