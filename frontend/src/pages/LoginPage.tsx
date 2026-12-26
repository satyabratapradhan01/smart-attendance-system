import { useEffect, useRef, useState } from 'react'
import type { ClipboardEvent, FormEvent, KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Mail, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { getRoleHomePath, useAuth } from '../context/useAuth'
import { useDeviceId } from '../hooks/useDeviceId'
import { api, getApiErrorMessage } from '../lib/api'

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
const OTP_LENGTH = 6
const RESEND_COOLDOWN_SEC = 60

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  )
}

export function LoginPage() {
  const { user, verifyOtp, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const deviceId = useDeviceId()

  const [email, setEmail] = useState('')
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const [otpSent, setOtpSent] = useState(false)
  const [resendSeconds, setResendSeconds] = useState(0)
  const [showManualToken, setShowManualToken] = useState(false)
  const [googleIdToken, setGoogleIdToken] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const googleBtnRef = useRef<HTMLDivElement | null>(null)
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([])

  const otp = otpDigits.join('')

  useEffect(() => {
    if (user) {
      navigate(getRoleHomePath(user.role), { replace: true })
    }
  }, [user, navigate])

  // Focus first OTP box when transitioning to verification screen
  useEffect(() => {
    if (otpSent) {
      otpInputRefs.current[0]?.focus()
    }
  }, [otpSent])

  // Countdown timer for "Send again in Xs"
  useEffect(() => {
    if (!otpSent || resendSeconds <= 0) return
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [otpSent, resendSeconds])

  // Load Google Identity Services button on mount when VITE_GOOGLE_CLIENT_ID is set
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleBtnRef.current || otpSent) {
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
              navigate(getRoleHomePath(loggedIn.role), { replace: true })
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
        width: Math.min(368, Math.max(260, googleBtnRef.current.clientWidth || 360)),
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
  }, [deviceId, loginWithGoogle, navigate, otpSent])

  const sendOtpCode = async () => {
    setError(null)
    setNotice(null)
    setSubmitting(true)
    try {
      await api.post('/auth/otp/send', { email: email.trim() })
      setOtpSent(true)
      setOtpDigits(Array(OTP_LENGTH).fill(''))
      setResendSeconds(RESEND_COOLDOWN_SEC)
      setNotice('Login OTP sent to your email.')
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

  const handleOtpDigitChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '')
    if (!cleaned) {
      setOtpDigits((prev) => {
        const next = [...prev]
        next[index] = ''
        return next
      })
      return
    }

    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, OTP_LENGTH).split('')
      setOtpDigits((prev) => {
        const next = [...prev]
        for (let i = 0; i < chars.length && index + i < OTP_LENGTH; i++) {
          next[index + i] = chars[i]
        }
        return next
      })
      const focusIdx = Math.min(OTP_LENGTH - 1, index + chars.length)
      otpInputRefs.current[focusIdx]?.focus()
      return
    }

    setOtpDigits((prev) => {
      const next = [...prev]
      next[index] = cleaned
      return next
    })
    if (index < OTP_LENGTH - 1) {
      otpInputRefs.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otpDigits[index]) {
        setOtpDigits((prev) => {
          const next = [...prev]
          next[index] = ''
          return next
        })
      } else if (index > 0) {
        otpInputRefs.current[index - 1]?.focus()
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault()
      otpInputRefs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      e.preventDefault()
      otpInputRefs.current[index + 1]?.focus()
    }
  }

  const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH)
    if (!pasted) return
    e.preventDefault()
    const next = Array(OTP_LENGTH).fill('')
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i]
    }
    setOtpDigits(next)
    const focusIdx = Math.min(OTP_LENGTH - 1, pasted.length - 1)
    otpInputRefs.current[focusIdx]?.focus()
  }

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault()
    if (otp.length !== OTP_LENGTH) return
    setError(null)
    setSubmitting(true)
    try {
      const loggedIn = await verifyOtp(email.trim(), otp, deviceId)
      navigate(getRoleHomePath(loggedIn.role), { replace: true })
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
      navigate(getRoleHomePath(loggedIn.role), { replace: true })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Google ID token verification failed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-900 flex items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-[440px] rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-9">
        {/* Step Indicator Bars */}
        <div className="mb-6 flex items-center gap-1.5">
          <span
            className={`h-1 w-5 rounded-full transition-colors ${
              !otpSent ? 'bg-indigo-600' : 'bg-slate-200'
            }`}
          />
          <span
            className={`h-1 w-5 rounded-full transition-colors ${
              otpSent ? 'bg-indigo-600' : 'bg-slate-200'
            }`}
          />
        </div>

        {/* Centered Brand Header */}
        <div className="mb-7 flex flex-col items-center text-center">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <BrandLogo size={34} className="rounded-[9px] shadow-xs" />
            <span className="text-lg font-bold tracking-tight text-slate-950 group-hover:text-slate-700">
              GROW
            </span>
          </Link>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-950">
            {!otpSent ? "Welcome! Let's Get Started" : 'Welcome back to GROW!'}
          </h1>
          <p className="mt-1.5 text-xs text-slate-500">
            {!otpSent
              ? 'Sign in with Google or your registered email address'
              : 'Enter the 6-digit verification code sent to your inbox'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        {!otpSent ? (
          <div>
            {/* 1. TOP: Google / Gmail Auth */}
            <div className="space-y-3">
              {GOOGLE_CLIENT_ID ? (
                <div
                  ref={googleBtnRef}
                  className="flex min-h-[44px] w-full items-center justify-center"
                />
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowManualToken((s) => !s)}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-2xs transition hover:bg-slate-50"
                  >
                    <GoogleMark />
                    Continue with Google
                  </button>

                  {showManualToken && (
                    <form
                      onSubmit={(e) => void handleGoogleManualSubmit(e)}
                      className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <textarea
                        rows={3}
                        required
                        value={googleIdToken}
                        onChange={(e) => setGoogleIdToken(e.target.value)}
                        placeholder="Paste Google OAuth ID Token..."
                        className="w-full rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs focus:border-indigo-500 focus:outline-none"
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

            {/* Divider */}
            <div className="my-6 flex items-center gap-3.5">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="whitespace-nowrap text-[11px] font-medium uppercase tracking-wider text-slate-400">
                or
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {/* 2. BOTTOM: Email + OTP */}
            <form onSubmit={(e) => void handleContinueEmail(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!email.trim() || submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>{submitting ? 'Sending OTP...' : 'Continue with Email OTP'}</span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </div>
        ) : (
          <div>
            {notice && (
              <div className="mb-4 rounded-xl border border-emerald-200/80 bg-emerald-50/90 px-4 py-2.5 text-center text-xs font-medium text-emerald-800">
                {notice}
              </div>
            )}

            <div className="mb-5 flex items-center justify-center gap-2 text-sm">
              <span className="truncate font-medium text-slate-800">{email.trim()}</span>
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false)
                  setOtpDigits(Array(OTP_LENGTH).fill(''))
                  setResendSeconds(0)
                  setNotice(null)
                  setError(null)
                }}
                className="shrink-0 font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
              >
                Change
              </button>
            </div>

            <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-5">
              <div className="grid grid-cols-6 gap-2.5">
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpInputRefs.current[index] = el
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    maxLength={OTP_LENGTH}
                    aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                    value={digit}
                    onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    onPaste={handleOtpPaste}
                    className="h-13 w-full rounded-xl border border-slate-200 bg-white text-center text-lg font-semibold text-slate-950 shadow-2xs transition focus:border-2 focus:border-indigo-600 focus:outline-none"
                  />
                ))}
              </div>

              <div className="text-center text-xs text-slate-500">
                Didn&apos;t receive the code?{' '}
                {resendSeconds > 0 ? (
                  <span className="font-semibold text-indigo-600">
                    Send again in {resendSeconds} seconds
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void sendOtpCode()}
                    className="font-semibold text-indigo-600 hover:underline disabled:opacity-50"
                  >
                    Resend code
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={otp.length !== OTP_LENGTH || submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{submitting ? 'Verifying...' : 'Verify & Continue'}</span>
              </button>
            </form>
          </div>
        )}

        <p className="mt-7 text-center text-[11px] text-slate-400">
          OTP Login: 1-Day session &bull; Google Login: 30-Day session
        </p>

        <div className="mt-4 text-center">
          <Link
            to="/"
            className="text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            Back to{' '}
            <span className="font-semibold text-indigo-600 hover:underline">Home</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
