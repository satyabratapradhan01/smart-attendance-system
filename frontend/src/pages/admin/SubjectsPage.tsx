import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, Trash2, UserPlus, Users, X } from 'lucide-react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { api, getApiErrorMessage } from '../../lib/api'

interface EnrolledStudentItem {
  id: string
  fullName: string
  email: string
  rollNumber: string | null
  classRoom: { id: string; name: string } | null
}

interface SubjectEnrollmentState {
  subject: { id: string; code: string; name: string; classRoom: { id: string; name: string } }
  enrolledStudents: EnrolledStudentItem[]
  availableStudents: EnrolledStudentItem[]
}

interface SubjectItem {
  id: string
  code: string
  name: string
  credits: number
  classRoom: { id: string; name: string }
  teacher: { id: string; fullName: string; employeeId: string | null }
  _count: { enrollments: number }
}

interface AcademicsResponse {
  departments: Array<{ id: string; code: string; name: string }>
  classes: Array<{ id: string; name: string }>
  subjects: SubjectItem[]
  teachers: Array<{ id: string; fullName: string; employeeId: string | null }>
}

export function SubjectsPage() {
  const [data, setData] = useState<AcademicsResponse | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [classId, setClassId] = useState('')
  const [teacherId, setTeacherId] = useState('')
  const [credits, setCredits] = useState('4')

  const [enrollmentModal, setEnrollmentModal] = useState<SubjectEnrollmentState | null>(null)
  const [loadingEnrollments, setLoadingEnrollments] = useState(false)
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [enrollmentError, setEnrollmentError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const res = await api.get<AcademicsResponse>('/admin/academics')
      setData(res.data)
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load subjects') })
    }
  }, [])

  useEffect(() => {
    let active = true
    api
      .get<AcademicsResponse>('/admin/academics')
      .then((res) => {
        if (!active) return
        setData(res.data)
        if (res.data.departments[0]) setDepartmentId((p) => p || res.data.departments[0]!.id)
        if (res.data.classes[0]) setClassId((p) => p || res.data.classes[0]!.id)
        if (res.data.teachers[0]) setTeacherId((p) => p || res.data.teachers[0]!.id)
      })
      .catch((err) => {
        if (!active) return
        setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load subjects') })
      })
    return () => {
      active = false
    }
  }, [])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/admin/subjects', {
        code,
        name,
        departmentId,
        classId,
        teacherId,
        credits: Number(credits),
      })
      setCode('')
      setName('')
      setBanner({ kind: 'ok', text: 'Subject created and class students enrolled.' })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to create subject') })
    }
  }

  const handleReassignTeacher = async (subjectId: string, nextTeacherId: string) => {
    try {
      await api.patch(`/admin/subjects/${subjectId}`, { teacherId: nextTeacherId })
      setBanner({ kind: 'ok', text: 'Subject teacher assignment updated.' })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to reassign teacher') })
    }
  }

  const handleDelete = async (subjectId: string) => {
    try {
      await api.delete(`/admin/subjects/${subjectId}`)
      setBanner({ kind: 'ok', text: 'Subject deleted.' })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Cannot delete subject') })
    }
  }

  const loadEnrollmentsModal = async (subjectId: string) => {
    setLoadingEnrollments(true)
    setEnrollmentError(null)
    try {
      const res = await api.get<SubjectEnrollmentState & { success: boolean }>(
        `/admin/subjects/${subjectId}/enrollments`,
      )
      setEnrollmentModal({
        subject: res.data.subject,
        enrolledStudents: res.data.enrolledStudents,
        availableStudents: res.data.availableStudents,
      })
      setSelectedStudentId(res.data.availableStudents[0]?.id ?? '')
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load enrollments') })
    } finally {
      setLoadingEnrollments(false)
    }
  }

  const handleEnrollStudent = async (e: FormEvent) => {
    e.preventDefault()
    if (!enrollmentModal || !selectedStudentId) return
    setEnrollmentError(null)
    try {
      await api.post(`/admin/subjects/${enrollmentModal.subject.id}/enrollments`, {
        studentId: selectedStudentId,
      })
      await Promise.all([loadEnrollmentsModal(enrollmentModal.subject.id), reload()])
    } catch (err) {
      setEnrollmentError(getApiErrorMessage(err, 'Failed to enroll student'))
    }
  }

  const handleUnenrollStudent = async (studentId: string) => {
    if (!enrollmentModal) return
    setEnrollmentError(null)
    try {
      await api.delete(
        `/admin/subjects/${enrollmentModal.subject.id}/enrollments/${studentId}`,
      )
      await Promise.all([loadEnrollmentsModal(enrollmentModal.subject.id), reload()])
    } catch (err) {
      setEnrollmentError(getApiErrorMessage(err, 'Failed to unenroll student'))
    }
  }

  return (
    <DashboardLayout
      title="Subjects & Teacher Assignment"
      subtitle="Create subjects, assign faculty, and auto-enroll class groups"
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

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <BookOpen className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">Assign New Subject</h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Code</label>
              <input
                type="text"
                required
                placeholder="CS504"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Name</label>
              <input
                type="text"
                required
                placeholder="Compiler Design"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Department</label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                {data?.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Class Group</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                {data?.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Teacher</label>
              <select
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                {data?.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.employeeId ?? 'Faculty'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Credits</label>
              <input
                type="number"
                min={1}
                max={10}
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Create & Auto-Enroll Class
            </button>
          </form>

          <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Branch Subjects</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Class</th>
                    <th className="px-4 py-3 font-semibold">Assigned Teacher</th>
                    <th className="px-4 py-3 font-semibold">Enrolled</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data?.subjects.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-indigo-700">{sub.code}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{sub.name}</td>
                      <td className="px-4 py-3 text-slate-600">{sub.classRoom.name}</td>
                      <td className="px-4 py-3">
                        <select
                          value={sub.teacher.id}
                          onChange={(e) => void handleReassignTeacher(sub.id, e.target.value)}
                          className="rounded-md border border-slate-200 px-2 py-1 text-xs"
                        >
                          {data.teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.fullName}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{sub._count.enrollments}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void loadEnrollmentsModal(sub.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                          >
                            <Users className="h-3 w-3" />
                            Enrollments
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(sub.id)}
                            className="rounded-md p-1 text-rose-600 hover:bg-rose-50"
                            aria-label={`Delete ${sub.code}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {enrollmentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Manage Enrollments — {enrollmentModal.subject.code}
                </h2>
                <p className="text-xs text-slate-500">
                  {enrollmentModal.subject.name} • {enrollmentModal.subject.classRoom.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnrollmentModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close enrollment modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {enrollmentError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {enrollmentError}
              </div>
            )}

            <form
              onSubmit={(e) => void handleEnrollStudent(e)}
              className="mt-4 flex flex-wrap items-center gap-2"
            >
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                disabled={enrollmentModal.availableStudents.length === 0}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                {enrollmentModal.availableStudents.length === 0 ? (
                  <option value="">All active branch students are enrolled</option>
                ) : (
                  enrollmentModal.availableStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.rollNumber ?? 'No Roll'} — {st.fullName} (
                      {st.classRoom?.name ?? 'Unassigned'})
                    </option>
                  ))
                )}
              </select>
              <button
                type="submit"
                disabled={enrollmentModal.availableStudents.length === 0 || !selectedStudentId}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Enroll
              </button>
            </form>

            <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-slate-200">
              {loadingEnrollments ? (
                <p className="p-4 text-center text-xs text-slate-500">Refreshing enrollments...</p>
              ) : enrollmentModal.enrolledStudents.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">
                  No students enrolled in this subject yet.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Roll No</th>
                      <th className="px-3 py-2 font-semibold">Student</th>
                      <th className="px-3 py-2 font-semibold">Class</th>
                      <th className="px-3 py-2 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enrollmentModal.enrolledStudents.map((st) => (
                      <tr key={st.id}>
                        <td className="px-3 py-2 font-mono text-slate-700">
                          {st.rollNumber ?? '-'}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">{st.fullName}</td>
                        <td className="px-3 py-2 text-slate-500">
                          {st.classRoom?.name ?? '-'}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => void handleUnenrollStudent(st.id)}
                            className="rounded-md border border-rose-200 px-2 py-0.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
