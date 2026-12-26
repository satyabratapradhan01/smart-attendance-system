import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { KeyRound, Mail } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { useDeviceId } from '../hooks/useDeviceId'
import { API_ROOT_URL, api, getApiErrorMessage } from '../lib/api'

interface GoogleAccountsIdApi {
  initialize: (config: {
    client_id: string
    callback: (response: { credential?: string }) => void
  }) => void
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: string
      size?: string
      width?: number
      text?: string
      shape?: string
    },
  ) => void
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi
      }
    }
  }
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

export function LoginPage() {
  const { user, verifyOtp, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const deviceId = useDeviceId()

  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [showManualToken, setShowManualToken] = useState(false)
  const [googleIdToken, setGoogleIdToken] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [apiOnline, setApiOnline] = useState<'checking' | 'online' | 'offline'>('checking')

  const googleBtnRef = useRef<HTMLDivElement | null>(null)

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

  // Load Google Identity Services button on mount when VITE_GOOGLE_CLIENT_ID is set
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleBtnRef.current) {
      return
    }

    const initButton = () => {
      const gsi = window.google?.accounts?.id
      if (!gsi || !googleBtnRef.current) return
      googleBtnRef.current.innerHTML = ''
      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          if (!response.credential) return
          setError(null)
          setSubmitting(true)
          void loginWithGoogle(response.credential, deviceId)
            .then((loggedIn) => {
              const dest =
                loggedIn.role === 'ADMIN'
                  ? '/admin'
                  : loggedIn.role === 'TEACHER'
                    ? '/teacher'
                    : '/student'
              navigate(dest, { replace: true })
            })
            .catch((err) => {
              setError(getApiErrorMessage(err, 'Google sign-in failed'))
            })
            .finally(() => setSubmitting(false))
        },
      })
      gsi.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.min(360, Math.max(240, googleBtnRef.current.clientWidth || 340)),
      })
    }

    if (window.google?.accounts?.id) {
      initButton()
      return
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    )
    if (existingScript) {
      existingScript.addEventListener('load', initButton, { once: true })
      return () => {
        existingScript.removeEventListener('load', initButton)
      }
    }

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.addEventListener('load', initButton, { once: true })
    document.head.appendChild(script)
    return () => {
      script.removeEventListener('load', initButton)
    }
  }, [deviceId, loginWithGoogle, navigate])

  const sendOtpCode = async () => {
    setError(null)
    setNotice(null)
    setSubmitting(true)
    try {
      await api.post('/auth/otp/send', { email })
      setOtpSent(true)
      setNotice(`If an account exists for ${email}, a 6-digit OTP has been sent.`)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to send OTP'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleContinueEmail = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    await sendOtpCode()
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

  const handleGoogleManualSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!googleIdToken.trim()) return
    setError(null)
    setSubmitting(true)
    try {
      const loggedIn = await loginWithGoogle(googleIdToken.trim(), deviceId)
      const dest =
        loggedIn.role === 'ADMIN'
          ? '/admin'
          : loggedIn.role === 'TEACHER'
            ? '/teacher'
            : '/student'
      navigate(dest, { replace: true })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Google ID token verification failed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Welcome <span aria-hidden="true">👋</span> Let&apos;s Get Started!
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Sign in with your institutional Email OTP or Google account
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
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

          {!otpSent ? (
            <form onSubmit={(e) => void handleContinueEmail(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!email.trim() || submitting}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Sending OTP...' : 'Continue'}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <span className="truncate font-medium text-slate-700">{email}</span>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false)
                    setOtp('')
                    setNotice(null)
                    setError(null)
                  }}
                  className="shrink-0 font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Change
                </button>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-otp"
                    className="text-xs font-semibold text-slate-700"
                  >
                    6-Digit OTP
                  </label>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void sendOtpCode()}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                  >
                    Resend OTP
                  </button>
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="login-otp"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    autoFocus
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm tracking-widest text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={otp.length !== 6 || submitting}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Verifying...' : 'Verify OTP & Sign In'}
              </button>
            </form>
          )}

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="space-y-3">
            {GOOGLE_CLIENT_ID ? (
              <div ref={googleBtnRef} className="flex w-full justify-center" />
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowManualToken((s) => !s)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Continue with Google
                </button>
                {showManualToken && (
                  <form onSubmit={(e) => void handleGoogleManualSubmit(e)} className="space-y-2 pt-1">
                    <textarea
                      rows={3}
                      required
                      value={googleIdToken}
                      onChange={(e) => setGoogleIdToken(e.target.value)}
                      placeholder="Paste Google OAuth ID Token..."
                      className="w-full rounded-lg border border-slate-200 p-2.5 font-mono text-xs"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      Verify Google ID Token
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          <p className="mt-5 text-center text-[11px] text-slate-500">
            OTP Login: 1-Day session &bull; Google Login: 30-Day session
          </p>
        </div>
      </div>
    </div>
  )
}
