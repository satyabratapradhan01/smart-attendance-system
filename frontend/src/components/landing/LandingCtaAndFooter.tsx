import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, FileSpreadsheet, Globe, QrCode, Radio, Sparkles } from 'lucide-react'
import { BrandLogo } from '../BrandLogo'

interface LandingCtaAndFooterProps {
  portalPath: string
  isSignedIn: boolean
}

export function LandingCtaAndFooter({ portalPath, isSignedIn }: LandingCtaAndFooterProps) {
  const navigate = useNavigate()
  const [footerEmail, setFooterEmail] = useState('')

  return (
    <>
      {/* Violet Gradient CTA Banner */}
      <section className="bg-white py-10">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-500 via-indigo-600 to-violet-700 px-6 py-16 text-center text-white shadow-2xl shadow-violet-600/25 sm:px-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)] bg-[size:36px_36px]"
            />

            <div className="hidden sm:flex absolute left-10 top-10 -rotate-12 rounded-2xl shadow-lg">
              <BrandLogo size={44} variant="light" />
            </div>
            <div className="hidden sm:flex absolute right-10 top-10 h-11 w-11 rotate-12 items-center justify-center rounded-2xl bg-white text-violet-600 shadow-lg">
              <QrCode className="h-5 w-5" />
            </div>
            <div className="hidden sm:flex absolute bottom-10 left-12 h-11 w-11 rotate-6 items-center justify-center rounded-2xl bg-white text-emerald-600 shadow-lg">
              <Radio className="h-5 w-5" />
            </div>
            <div className="hidden sm:flex absolute bottom-10 right-12 h-11 w-11 -rotate-6 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-lg">
              <FileSpreadsheet className="h-5 w-5" />
            </div>

            <div className="relative mx-auto max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-medium text-white backdrop-blur">
                <Sparkles className="h-3 w-3" />
                Our Commitment
              </span>

              <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Let&apos;s build a better future with{' '}
                <span className="mt-1 inline-flex items-center gap-2">
                  <BrandLogo size={32} variant="light" className="rounded-[9px] shadow-sm" />
                  GROW
                </span>
              </h2>

              <p className="mx-auto mt-4 max-w-md text-xs leading-relaxed text-violet-100 sm:text-sm">
                Empowering learners, supporting trainers and simplifying training management
                through one unified platform.
              </p>

              <div className="mt-7 flex flex-col items-center justify-center gap-3">
                <Link
                  to={portalPath}
                  className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-slate-800"
                >
                  {isSignedIn ? 'Open Dashboard' : 'Explore Platform'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <a
                  href="#features"
                  className="text-xs font-medium text-violet-100 underline underline-offset-4 hover:text-white"
                >
                  or discover all 8 modules →
                </a>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-violet-200">
                  GROW – ONE PLATFORM. EVERY OPPORTUNITY.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Column Clean Footer */}
      <footer className="border-t border-slate-100 bg-white pt-14 pb-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={32} className="rounded-[9px] shadow-sm shadow-violet-600/20" />
                <span className="text-base font-bold text-slate-950">GROW</span>
              </div>
              <p className="max-w-xs text-xs leading-relaxed text-slate-500">
                Empowering Skills. Managing Growth. Transforming Futures.
              </p>

              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault()
                  navigate(portalPath)
                }}
                className="max-w-xs pt-1"
              >
                <label className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Quick Portal Access
                </label>
                <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
                  <input
                    type="email"
                    value={footerEmail}
                    onChange={(e) => setFooterEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="min-w-0 flex-1 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Continue to portal"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white hover:bg-violet-700"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            </div>

            <div className="grid grid-cols-2 gap-8 text-xs sm:grid-cols-4 lg:col-span-8">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Portal
                </p>
                <ul className="mt-3 space-y-2.5 font-medium text-slate-600">
                  <li>
                    <Link to="/login" className="hover:text-slate-950">
                      Learner Login
                    </Link>
                  </li>
                  <li>
                    <Link to="/login" className="hover:text-slate-950">
                      Trainer Login
                    </Link>
                  </li>
                  <li>
                    <Link to="/login" className="hover:text-slate-950">
                      Admin &amp; Centre Portal
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Modules
                </p>
                <ul className="mt-3 space-y-2.5 font-medium text-slate-600">
                  <li>
                    <a href="#features" className="hover:text-slate-950">
                      Learner Management
                    </a>
                  </li>
                  <li>
                    <a href="#features" className="hover:text-slate-950">
                      QR Attendance
                    </a>
                  </li>
                  <li>
                    <a href="#features" className="hover:text-slate-950">
                      Placement Tracking
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Platform
                </p>
                <ul className="mt-3 space-y-2.5 font-medium text-slate-600">
                  <li>
                    <a href="#about" className="hover:text-slate-950">
                      Vision &amp; Mission
                    </a>
                  </li>
                  <li>
                    <a href="#lifecycle" className="hover:text-slate-950">
                      Training Lifecycle
                    </a>
                  </li>
                  <li>
                    <a href="#faq" className="hover:text-slate-950">
                      FAQ
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Ecosystem
                </p>
                <ul className="mt-3 space-y-2.5 font-medium text-slate-600">
                  <li>
                    <a href="#features" className="hover:text-slate-950">
                      Training Centres
                    </a>
                  </li>
                  <li>
                    <a href="#features" className="hover:text-slate-950">
                      Batch Analytics
                    </a>
                  </li>
                  <li>
                    <a href="#roles" className="hover:text-slate-950">
                      Role Portals
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-400">
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href="https://drreddysfoundation.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-violet-300 hover:text-violet-700"
              >
                <Globe className="h-3.5 w-3.5 text-violet-600" />
                Dr. Reddy&apos;s Foundation
              </a>
              <a
                href="https://x.com/DRF_India"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Dr. Reddy's Foundation on X"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-violet-300 hover:text-slate-950"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href="https://www.linkedin.com/company/drreddysfoundation/home/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Dr. Reddy's Foundation on LinkedIn"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-violet-300 hover:text-indigo-700"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93zM6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37z" />
                </svg>
              </a>
            </div>
            <p className="text-[11px]">
              © 2026 GROW. Empowering Skills. Managing Growth. Transforming Futures.
            </p>
          </div>
        </div>
      </footer>
    </>
  )
}
