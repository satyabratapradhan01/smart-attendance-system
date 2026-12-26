import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import { LandingPage } from './pages/LandingPage'

const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const AdminDashboard = lazy(() =>
  import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
)
const UsersPage = lazy(() =>
  import('./pages/admin/UsersPage').then((m) => ({ default: m.UsersPage })),
)
const DepartmentsPage = lazy(() =>
  import('./pages/admin/DepartmentsPage').then((m) => ({ default: m.DepartmentsPage })),
)
const SubjectsPage = lazy(() =>
  import('./pages/admin/SubjectsPage').then((m) => ({ default: m.SubjectsPage })),
)
const TeacherDashboard = lazy(() =>
  import('./pages/teacher/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard })),
)
const LiveSessionPage = lazy(() =>
  import('./pages/teacher/LiveSessionPage').then((m) => ({ default: m.LiveSessionPage })),
)
const RecordsPage = lazy(() =>
  import('./pages/teacher/RecordsPage').then((m) => ({ default: m.RecordsPage })),
)
const ReportsPage = lazy(() =>
  import('./pages/teacher/ReportsPage').then((m) => ({ default: m.ReportsPage })),
)
const StudentDashboard = lazy(() =>
  import('./pages/student/StudentDashboard').then((m) => ({ default: m.StudentDashboard })),
)
const ScanPage = lazy(() =>
  import('./pages/student/ScanPage').then((m) => ({ default: m.ScanPage })),
)
const HistoryPage = lazy(() =>
  import('./pages/student/HistoryPage').then((m) => ({ default: m.HistoryPage })),
)

function PageFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
      Loading view...
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />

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
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
