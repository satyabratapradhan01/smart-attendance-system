import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  Smartphone,
} from 'lucide-react'
import { useAuth } from '../../context/useAuth'
import { useDeviceId } from '../../hooks/useDeviceId'
import { useGeolocation } from '../../hooks/useGeolocation'
import { api, getApiErrorMessage } from '../../lib/api'

type ScanResultState =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | {
      kind: 'success'
      status: string
      distanceMeters: number
      deviceNewlyBound: boolean
    }
  | { kind: 'error'; message: string }

export function ScanPage() {
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const deviceId = useDeviceId()
  const { coords, error: gpsError, refresh: refreshGps } = useGeolocation()

  const [cameraError, setCameraError] = useState<string | null>(null)
  const [result, setResult] = useState<ScanResultState>({ kind: 'idle' })
  const [manualQr, setManualQr] = useState('')
  const [showManual, setShowManual] = useState(false)
  const submittingRef = useRef(false)

  const submitScannedToken = useCallback(
    async (qrToken: string) => {
      if (submittingRef.current) return
      if (!coords) {
        setResult({
          kind: 'error',
          message: 'Waiting for GPS location lock. Please allow location access.',
        })
        return
      }

      submittingRef.current = true
      setResult({ kind: 'submitting' })

      try {
        const res = await api.post<{
          deviceNewlyBound: boolean
          record: { status: string; distanceMeters: number }
        }>('/attendance/mark', {
          qrToken,
          deviceId,
          latitude: coords.latitude,
          longitude: coords.longitude,
        })

        setResult({
          kind: 'success',
          status: res.data.record.status,
          distanceMeters: res.data.record.distanceMeters,
          deviceNewlyBound: res.data.deviceNewlyBound,
        })
        await refreshUser()
      } catch (err) {
        setResult({
          kind: 'error',
          message: getApiErrorMessage(err, 'Attendance verification failed'),
        })
      } finally {
        submittingRef.current = false
      }
    },
    [coords, deviceId, refreshUser],
  )

  useEffect(() => {
    let mounted = true
    const scanner = new Html5Qrcode('qr-reader-viewport')

    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          if (mounted && !submittingRef.current) {
            void submitScannedToken(decodedText)
          }
        },
        () => undefined,
      )
      .catch(() => {
        if (mounted) {
          setCameraError('Camera unavailable or permission denied. Use manual payload below.')
          setShowManual(true)
        }
      })

    return () => {
      mounted = false
      if (scanner.isScanning) {
        void scanner.stop().catch(() => undefined)
      }
    }
  }, [submitScannedToken])

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!manualQr.trim()) return
    await submitScannedToken(manualQr.trim())
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur">
        <button
          type="button"
          onClick={() => navigate('/student')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <span className="text-sm font-semibold">QR Attendance Scanner</span>
        <button
          type="button"
          onClick={() => setShowManual((s) => !s)}
          className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
        >
          {showManual ? 'Hide Manual' : 'Manual'}
        </button>
      </header>

      <div className="flex flex-wrap items-center justify-center gap-2 bg-slate-900 px-4 py-2.5 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
            coords ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
          {coords ? `GPS Ready (±${coords.accuracy}m)` : 'Acquiring GPS...'}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 font-medium text-indigo-300">
          <Smartphone className="h-3.5 w-3.5" />
          Device: {deviceId.slice(0, 12)}...
        </span>
        {gpsError && (
          <button
            type="button"
            onClick={refreshGps}
            className="rounded-full bg-rose-500/20 px-3 py-1 font-medium text-rose-300 underline"
          >
            {gpsError} (Retry)
          </button>
        )}
      </div>

      {/* Instant Status Toast */}
      {result.kind === 'success' && (
        <div
          role="status"
          className="mx-auto mt-4 w-[calc(100%-2rem)] max-w-md rounded-2xl border border-emerald-500/40 bg-emerald-500/20 p-4 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-400" />
            <div className="flex-1">
              <p className="text-sm font-bold text-white">Attendance Marked: {result.status}</p>
              <p className="mt-0.5 text-xs text-emerald-200">
                Verified {Math.round(result.distanceMeters)}m from class.
                {result.deviceNewlyBound ? ' Device bound to your account.' : ''}
              </p>
              <button
                type="button"
                onClick={() => navigate('/student')}
                className="mt-3 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {result.kind === 'error' && (
        <div
          role="alert"
          className="mx-auto mt-4 w-[calc(100%-2rem)] max-w-md rounded-2xl border border-rose-500/40 bg-rose-500/20 p-4 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <p className="text-sm font-semibold text-rose-200">Check-in Rejected</p>
              <p className="mt-0.5 text-xs text-rose-300">{result.message}</p>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
            <div id="qr-reader-viewport" className="w-full min-h-72" />
            {cameraError && (
              <div className="flex flex-col items-center justify-center p-6 text-center text-xs text-slate-300">
                <Camera className="mb-2 h-8 w-8 text-slate-500" />
                <p>{cameraError}</p>
              </div>
            )}
          </div>

          {result.kind === 'submitting' && (
            <div className="rounded-xl border border-indigo-500/40 bg-indigo-600/20 p-3 text-center text-xs font-medium text-indigo-200">
              Verifying HMAC token, device binding & geofence...
            </div>
          )}

          {showManual && (
            <form
              onSubmit={(e) => void handleManualSubmit(e)}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3"
            >
              <label className="block text-xs font-semibold text-slate-300">
                Manual QR Payload
              </label>
              <textarea
                rows={3}
                value={manualQr}
                onChange={(e) => setManualQr(e.target.value)}
                placeholder='{"s":"...","w":123,"t":"..."}'
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-slate-100"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Verify & Mark Attendance
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
