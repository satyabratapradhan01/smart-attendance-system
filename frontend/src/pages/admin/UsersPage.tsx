import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Pencil,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react'
import { DashboardLayout } from '../../components/DashboardLayout'
import { api, getApiErrorMessage } from '../../lib/api'

interface DirectoryUser {
  id: string
  email: string
  fullName: string
  role: 'TEACHER' | 'STUDENT'
  rollNumber: string | null
  employeeId: string | null
  boundDeviceId: string | null
  isActive: boolean
  department: { id: string; name: string; code: string } | null
  classRoom: { id: string; name: string } | null
}

interface DepartmentOption {
  id: string
  name: string
  code: string
}

interface ClassOption {
  id: string
  name: string
}

export function UsersPage() {
  const [users, setUsers] = useState<DirectoryUser[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [classes, setClasses] = useState<ClassOption[]>([])
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'STUDENT' | 'TEACHER'>('ALL')
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const [newRole, setNewRole] = useState<'STUDENT' | 'TEACHER'>('STUDENT')
  const [newFullName, setNewFullName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newCode, setNewCode] = useState('')
  const [newPassword, setNewPassword] = useState('Password123!')
  const [newDeptId, setNewDeptId] = useState('')
  const [newClassId, setNewClassId] = useState('')

  const [editingUser, setEditingUser] = useState<DirectoryUser | null>(null)
  const [editFullName, setEditFullName] = useState('')
  const [editCode, setEditCode] = useState('')
  const [editDeptId, setEditDeptId] = useState('')
  const [editClassId, setEditClassId] = useState('')
  const [editIsActive, setEditIsActive] = useState(true)
  const [savingEdit, setSavingEdit] = useState(false)

  const reload = useCallback(async () => {
    try {
      const [uRes, aRes] = await Promise.all([
        api.get<{ users: DirectoryUser[] }>('/admin/users'),
        api.get<{ departments: DepartmentOption[]; classes: ClassOption[] }>('/admin/academics'),
      ])
      setUsers(uRes.data.users)
      setDepartments(aRes.data.departments)
      setClasses(aRes.data.classes)
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load users') })
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      api.get<{ users: DirectoryUser[] }>('/admin/users'),
      api.get<{ departments: DepartmentOption[]; classes: ClassOption[] }>('/admin/academics'),
    ])
      .then(([uRes, aRes]) => {
        if (!active) return
        setUsers(uRes.data.users)
        setDepartments(aRes.data.departments)
        setClasses(aRes.data.classes)
        if (aRes.data.departments[0]) {
          setNewDeptId((prev) => prev || aRes.data.departments[0]!.id)
        }
        if (aRes.data.classes[0]) {
          setNewClassId((prev) => prev || aRes.data.classes[0]!.id)
        }
      })
      .catch((err) => {
        if (!active) return
        setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to load users') })
      })
    return () => {
      active = false
    }
  }, [])

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/admin/users', {
        email: newEmail,
        password: newPassword,
        fullName: newFullName,
        role: newRole,
        ...(newRole === 'STUDENT'
          ? { rollNumber: newCode || undefined, classId: newClassId || undefined }
          : { employeeId: newCode || undefined }),
        departmentId: newDeptId || undefined,
      })
      setNewFullName('')
      setNewEmail('')
      setNewCode('')
      setBanner({ kind: 'ok', text: `${newRole} created successfully.` })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to create user') })
    }
  }

  const handleResetDevice = async (userId: string) => {
    try {
      const res = await api.patch<{ message: string }>(`/admin/users/${userId}/reset-device`)
      setBanner({ kind: 'ok', text: res.data.message })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Device reset failed') })
    }
  }

  const handleToggleActive = async (user: DirectoryUser) => {
    try {
      await api.patch(`/admin/users/${user.id}`, { isActive: !user.isActive })
      setBanner({
        kind: 'ok',
        text: `${user.fullName} marked ${user.isActive ? 'inactive' : 'active'}.`,
      })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to update user') })
    }
  }

  const handleDeleteUser = async (user: DirectoryUser) => {
    try {
      await api.delete(`/admin/users/${user.id}`)
      setBanner({ kind: 'ok', text: `Deleted ${user.fullName}.` })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Cannot delete user') })
    }
  }

  const openEditModal = (user: DirectoryUser) => {
    setEditingUser(user)
    setEditFullName(user.fullName)
    setEditCode(
      user.role === 'STUDENT' ? (user.rollNumber ?? '') : (user.employeeId ?? ''),
    )
    setEditDeptId(user.department?.id ?? '')
    setEditClassId(user.classRoom?.id ?? '')
    setEditIsActive(user.isActive)
  }

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingUser) return
    setSavingEdit(true)
    try {
      await api.patch(`/admin/users/${editingUser.id}`, {
        fullName: editFullName,
        departmentId: editDeptId || null,
        isActive: editIsActive,
        ...(editingUser.role === 'STUDENT'
          ? {
              rollNumber: editCode || null,
              classId: editClassId || null,
            }
          : {
              employeeId: editCode || null,
            }),
      })
      setBanner({ kind: 'ok', text: `Updated ${editFullName}.` })
      setEditingUser(null)
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Failed to update user') })
    } finally {
      setSavingEdit(false)
    }
  }

  const handleBulkImport = async (file: File | undefined) => {
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)
    if (newClassId) {
      formData.append('classId', newClassId)
    }
    try {
      const res = await api.post<{
        importedCount: number
        skippedCount: number
        enrollmentsCreated: number
      }>('/admin/students/bulk-import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setBanner({
        kind: 'ok',
        text: `Imported ${res.data.importedCount} student(s), ${res.data.enrollmentsCreated} enrollment(s) (${res.data.skippedCount} skipped).`,
      })
      await reload()
    } catch (err) {
      setBanner({ kind: 'err', text: getApiErrorMessage(err, 'Bulk Excel import failed') })
    }
  }

  const visibleUsers =
    roleFilter === 'ALL' ? users : users.filter((u) => u.role === roleFilter)

  return (
    <DashboardLayout
      title="Users & Device Management"
      subtitle="Manage teachers & students, bulk-import via Excel, and reset bound devices"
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
            onSubmit={(e) => void handleCreateUser(e)}
            className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <UserPlus className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">Create User</h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'STUDENT' | 'TEACHER')}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                <option value="STUDENT">Student</option>
                <option value="TEACHER">Teacher</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {newRole === 'STUDENT' ? 'Roll Number' : 'Employee ID'}
              </label>
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Department</label>
              <select
                value={newDeptId}
                onChange={(e) => setNewDeptId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            {newRole === 'STUDENT' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Class</label>
                <select
                  value={newClassId}
                  onChange={(e) => setNewClassId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Initial Password
              </label>
              <input
                type="text"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Create Account
            </button>
          </form>

          <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                {(['ALL', 'STUDENT', 'TEACHER'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      roleFilter === r
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5 text-indigo-600" />
                Bulk Import (.xlsx)
                <input
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  onChange={(e) => {
                    void handleBulkImport(e.target.files?.[0])
                    e.currentTarget.value = ''
                  }}
                />
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">User</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">ID / Class</th>
                    <th className="px-4 py-3 font-semibold">Device Binding</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{u.fullName}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            u.role === 'TEACHER'
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {u.role === 'STUDENT'
                          ? `${u.rollNumber ?? '-'} • ${u.classRoom?.name ?? '-'}`
                          : u.employeeId ?? '-'}
                      </td>
                      <td className="px-4 py-3">
                        {u.role === 'STUDENT' ? (
                          u.boundDeviceId ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                              <ShieldCheck className="h-3 w-3" />
                              {u.boundDeviceId.slice(0, 10)}...
                            </span>
                          ) : (
                            <span className="text-slate-400">Unbound</span>
                          )
                        ) : (
                          <span className="text-slate-400">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {u.role === 'STUDENT' && u.boundDeviceId && (
                            <button
                              type="button"
                              onClick={() => void handleResetDevice(u.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reset Device
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                            aria-label={`Edit ${u.fullName}`}
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(u)}
                            className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                          >
                            {u.isActive ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteUser(u)}
                            className="rounded-md border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                            aria-label={`Delete ${u.fullName}`}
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

      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Edit {editingUser.role === 'STUDENT' ? 'Student' : 'Teacher'}
                </h2>
                <p className="text-xs text-slate-500">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEdit(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {editingUser.role === 'STUDENT' ? 'Roll Number' : 'Employee ID'}
                </label>
                <input
                  type="text"
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Department</label>
                <select
                  value={editDeptId}
                  onChange={(e) => setEditDeptId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="">None</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {editingUser.role === 'STUDENT' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Class</label>
                  <select
                    value={editClassId}
                    onChange={(e) => setEditClassId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="">None</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Account Active
              </label>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
