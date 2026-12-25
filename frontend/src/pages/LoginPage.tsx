import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { KeyRound, Lock, Mail, MapPin, Radio, ShieldCheck, Smartphone } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { useDeviceId } from '../hooks/useDeviceId'
import { API_ROOT_URL, api, getApiErrorMessage } from '../lib/api'

const DEMO_ACCOUNTS = [
  { label: 'Admin (Main Branch)', email: 'admin@main.edu', password: 'Password123!' },
  { label: 'Teacher 1 (CS301)', email: 'teacher1@main.edu', password: 'Password123!' },
  { label: 'Student 1 (CS-3A)', email: 'student1@main.edu', password: 'Password123!' },
]

export function LoginPage() {
  const { user, login, verifyOtp } = useAuth()
  const navigate = useNavigate()
  const deviceId = useDeviceId()

  const [mode, setMode] = useState<'password' | 'otp'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [apiOnline, setApiOnline] = useState<'checking' | 'online' | 'offline'>('checking')

  useEffect(() => {
    if (user) {
      const dest =
        user.role === 'ADMIN' ? '/admin' : user.role === 'TEACHER' ? '/teacher' : '/student'
      navigate(dest, { replace: true })
    }
  }, [user, navigate])

  useEffect(() => {
    axios
      .get(`${API_ROOT_URL}/health`, { withCredentials: true })
      .then(() => setApiOnline('online'))
      .catch(() => setApiOnline('offline'))
  }, [])

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const loggedIn = await login(email, password)
      const dest =
        loggedIn.role === 'ADMIN'
          ? '/admin'
          : loggedIn.role === 'TEACHER'
            ? '/teacher'
            : '/student'
      navigate(dest, { replace: true })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid credentials'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSendOtp = async () => {
    setError(null)
    setNotice(null)
    setSubmitting(true)
    try {
      await api.post('/auth/otp/send', { email })
      setOtpSent(true)
      setNotice('If an account exists for that email, a 6-digit OTP has been sent.')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to send OTP'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const loggedIn = await verifyOtp(email, otp, deviceId)
      const dest =
        loggedIn.role === 'ADMIN'
          ? '/admin'
          : loggedIn.role === 'TEACHER'
            ? '/teacher'
            : '/student'
      navigate(dest, { replace: true })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired OTP'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-4xl grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-center">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <ShieldCheck className="h-4 w-4" />
            Main Branch • Zero-Proxy Smart Attendance
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            AttendPulse QR Attendance
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Real-time classroom attendance secured with 15-second rotating HMAC-SHA256 QR
            tokens, strict device binding, and Haversine GPS geofencing.
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
              <Radio className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div>
                <p className="text-sm font-semibold text-slate-900">15s Rotating Live SSE Stream</p>
                <p className="text-xs text-slate-500">
                  Instant check-in table and QR refresh pushed over isolated Server-Sent Events.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Hardware Device Binding</p>
                <p className="text-xs text-slate-500">
                  One student, one device. Only Branch Admins can authorize a device reset.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
              <div>
                <p className="text-sm font-semibold text-slate-900">GPS Geofence Enforcement</p>
                <p className="text-xs text-slate-500">
                  Validates student coordinates inside the classroom radius before recording.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Sign in</h2>
              <p className="text-xs text-slate-500">Access your branch portal</p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                apiOnline === 'online'
                  ? 'bg-emerald-50 text-emerald-700'
                  : apiOnline === 'offline'
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiOnline === 'online'
                    ? 'bg-emerald-600'
                    : apiOnline === 'offline'
                      ? 'bg-rose-600'
                      : 'bg-slate-400'
                }`}
              />
              {apiOnline === 'online'
                ? 'API Online'
                : apiOnline === 'offline'
                  ? 'API Offline'
                  : 'Checking API'}
            </span>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('password')
                setError(null)
              }}
              className={`rounded-md py-1.5 ${
                mode === 'password' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('otp')
                setError(null)
              }}
              className={`rounded-md py-1.5 ${
                mode === 'otp' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
              }`}
            >
              Email OTP
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
              {notice}
            </div>
          )}

          {mode === 'password' ? (
            <form onSubmit={(e) => void handlePasswordLogin(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@main.edu"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign in to Portal'}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Institutional Email
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@main.edu"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={!email || submitting}
                    onClick={() => void handleSendOtp()}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                  >
                    {otpSent ? 'Resend' : 'Send OTP'}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  6-Digit OTP
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm tracking-widest"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? 'Verifying...' : 'Verify OTP & Bind Device'}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-slate-100 pt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Seeded Main Branch Accounts
            </p>
            <div className="flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email)
                    setPassword(acc.password)
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
