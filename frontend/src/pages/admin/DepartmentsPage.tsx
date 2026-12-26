import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Building, Pencil, Plus, Trash2, X } from 'lucide-react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { api, getApiErrorMessage } from '../../lib/api'

interface DepartmentItem {
  id: string
  code: string
  name: string
  _count?: { classGroups: number; subjects: number; users: number }
}

interface ClassItem {
  id: string
  name: string
  semester: number
  academicYear: string
  department: { id: string; code: string; name: string }
  _count?: { students: number; subjects: number }
}

export function DepartmentsPage() {
  const [departments, setDepartments] = useState<DepartmentItem[]>([])
  const [classes, setClasses] = useState<ClassItem[]>([])
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const [deptCode, setDeptCode] = useState('')
  const [deptName, setDeptName] = useState('')

  const [className, setClassName] = useState('')
  const [classDeptId, setClassDeptId] = useState('')
  const [semester, setSemester] = useState('3')
  const [academicYear, setAcademicYear] = useState('2026-27')

  const [editingDept, setEditingDept] = useState<{
    id: string
    code: string
    name: string
  } | null>(null)
  const [editingClass, setEditingClass] = useState<{
    id: string
    name: string
    departmentId: string
    semester: string
    academicYear: string
  } | null>(null)

  const reload = useCallback(async () => {
    try {
      const [dRes, cRes] = await Promise.all([
        api.get<{ departments: DepartmentItem[] }>('/admin/departments'),
        api.get<{ classes: ClassItem[] }>('/admin/classes'),
      ])
      setDepartments(dRes.data.departments)
      setClasses(cRes.data.classes)
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load data') })
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      api.get<{ departments: DepartmentItem[] }>('/admin/departments'),
      api.get<{ classes: ClassItem[] }>('/admin/classes'),
    ])
      .then(([dRes, cRes]) => {
        if (!active) return
        setDepartments(dRes.data.departments)
        setClasses(cRes.data.classes)
        if (dRes.data.departments[0]) {
          setClassDeptId((prev) => prev || dRes.data.departments[0]!.id)
        }
      })
      .catch((err) => {
        if (!active) return
        setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load data') })
      })
    return () => {
      active = false
    }
  }, [])

  const handleCreateDept = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/admin/departments', { code: deptCode, name: deptName })
      setDeptCode('')
      setDeptName('')
      setBanner({ kind: 'ok', text: 'Department created.' })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to create department') })
    }
  }

  const handleDeleteDept = async (id: string) => {
    try {
      await api.delete(`/admin/departments/${id}`)
      setBanner({ kind: 'ok', text: 'Department deleted.' })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Cannot delete department') })
    }
  }

  const handleCreateClass = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/admin/classes', {
        name: className,
        departmentId: classDeptId,
        semester: Number(semester),
        academicYear,
      })
      setClassName('')
      setBanner({ kind: 'ok', text: 'Class group created.' })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to create class') })
    }
  }

  const handleDeleteClass = async (id: string) => {
    try {
      await api.delete(`/admin/classes/${id}`)
      setBanner({ kind: 'ok', text: 'Class group deleted.' })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Cannot delete class') })
    }
  }

  const handleUpdateDept = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingDept) return
    try {
      await api.patch(`/admin/departments/${editingDept.id}`, {
        code: editingDept.code,
        name: editingDept.name,
      })
      setBanner({ kind: 'ok', text: 'Department updated.' })
      setEditingDept(null)
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to update department') })
    }
  }

  const handleUpdateClass = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingClass) return
    try {
      await api.patch(`/admin/classes/${editingClass.id}`, {
        name: editingClass.name,
        departmentId: editingClass.departmentId,
        semester: Number(editingClass.semester),
        academicYear: editingClass.academicYear,
      })
      setBanner({ kind: 'ok', text: 'Class group updated.' })
      setEditingClass(null)
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to update class group') })
    }
  }

  return (
    <DashboardLayout
      title="Departments & Class Groups"
      subtitle="Configure academic structure for Main Branch"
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

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Departments */}
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleCreateDept(e)}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Building className="h-4 w-4 text-indigo-600" />
                Add Department
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Code (CSE)"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Department Name"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  className="col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Department
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Classes</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-bold text-indigo-700">{d.code}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{d.name}</td>
                      <td className="px-4 py-3 text-slate-500">{d._count?.classGroups ?? 0}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingDept({ id: d.id, code: d.code, name: d.name })
                            }
                            className="rounded-md p-1 text-slate-600 hover:bg-slate-100"
                            aria-label={`Edit ${d.code}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteDept(d.id)}
                            className="rounded-md p-1 text-rose-600 hover:bg-rose-50"
                            aria-label={`Delete ${d.code}`}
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

          {/* ClassGroups */}
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleCreateClass(e)}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Plus className="h-4 w-4 text-indigo-600" />
                Add Class Group
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Class (CS-5C)"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                <select
                  value={classDeptId}
                  onChange={(e) => setClassDeptId(e.target.value)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={12}
                  required
                  placeholder="Semester"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Academic Year (2026-27)"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Class Group
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Class</th>
                    <th className="px-4 py-3 font-semibold">Dept</th>
                    <th className="px-4 py-3 font-semibold">Sem / Year</th>
                    <th className="px-4 py-3 font-semibold">Students</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classes.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                      <td className="px-4 py-3 text-slate-600">{c.department.code}</td>
                      <td className="px-4 py-3 text-slate-500">
                        Sem {c.semester} • {c.academicYear}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{c._count?.students ?? 0}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingClass({
                                id: c.id,
                                name: c.name,
                                departmentId: c.department.id,
                                semester: String(c.semester),
                                academicYear: c.academicYear,
                              })
                            }
                            className="rounded-md p-1 text-slate-600 hover:bg-slate-100"
                            aria-label={`Edit ${c.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteClass(c.id)}
                            className="rounded-md p-1 text-rose-600 hover:bg-rose-50"
                            aria-label={`Delete ${c.name}`}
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

      {editingDept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">Edit Department</h2>
              <button
                type="button"
                onClick={() => setEditingDept(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close department modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleUpdateDept(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Code</label>
                <input
                  type="text"
                  required
                  value={editingDept.code}
                  onChange={(e) => setEditingDept({ ...editingDept, code: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Name</label>
                <input
                  type="text"
                  required
                  value={editingDept.name}
                  onChange={(e) => setEditingDept({ ...editingDept, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDept(null)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">Edit Class Group</h2>
              <button
                type="button"
                onClick={() => setEditingClass(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close class modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleUpdateClass(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Class Name</label>
                <input
                  type="text"
                  required
                  value={editingClass.name}
                  onChange={(e) => setEditingClass({ ...editingClass, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Department</label>
                <select
                  value={editingClass.departmentId}
                  onChange={(e) =>
                    setEditingClass({ ...editingClass, departmentId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Semester</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    required
                    value={editingClass.semester}
                    onChange={(e) =>
                      setEditingClass({ ...editingClass, semester: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Academic Year
                  </label>
                  <input
                    type="text"
                    required
                    value={editingClass.academicYear}
                    onChange={(e) =>
                      setEditingClass({ ...editingClass, academicYear: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingClass(null)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
