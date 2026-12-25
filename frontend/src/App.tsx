import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/useAuth'
import { LoginPage } from './pages/LoginPage'
import { AdminDashboard } from './pages/admin/AdminDashboard'
import { DepartmentsPage } from './pages/admin/DepartmentsPage'
import { SubjectsPage } from './pages/admin/SubjectsPage'
import { UsersPage } from './pages/admin/UsersPage'
import { HistoryPage } from './pages/student/HistoryPage'
import { ScanPage } from './pages/student/ScanPage'
import { StudentDashboard } from './pages/student/StudentDashboard'
import { LiveSessionPage } from './pages/teacher/LiveSessionPage'
import { RecordsPage } from './pages/teacher/RecordsPage'
import { ReportsPage } from './pages/teacher/ReportsPage'
import { TeacherDashboard } from './pages/teacher/TeacherDashboard'

function HomeRedirect() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Loading...
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />
  if (user.role === 'TEACHER') return <Navigate to="/teacher" replace />
  return <Navigate to="/student" replace />
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<HomeRedirect />} />

          {/* Admin Routes (/admin/*) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/departments"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <DepartmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/subjects"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <SubjectsPage />
              </ProtectedRoute>
            }
          />

          {/* Teacher Routes (/teacher/*) */}
          <Route
            path="/teacher"
            element={
              <ProtectedRoute allowedRoles={['TEACHER']}>
                <TeacherDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/session/:id"
            element={
              <ProtectedRoute allowedRoles={['TEACHER']}>
                <LiveSessionPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/records"
            element={
              <ProtectedRoute allowedRoles={['TEACHER']}>
                <RecordsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/reports"
            element={
              <ProtectedRoute allowedRoles={['TEACHER']}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />

          {/* Student Routes (/student/*) */}
          <Route
            path="/student"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/scan"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <ScanPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/history"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <HistoryPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
