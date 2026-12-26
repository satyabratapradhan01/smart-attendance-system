import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Bell, Download, Plus, Radio, Sparkles, TrendingUp } from 'lucide-react'
import { BrandLogo } from '../BrandLogo'
import { HERO_QR_CELLS } from './landingData'

interface LandingHeroProps {
  portalPath: string
  isSignedIn: boolean
}

export function LandingHero({ portalPath, isSignedIn }: LandingHeroProps) {
  const [heroTab, setHeroTab] = useState<'analytics' | 'live-qr' | 'student'>('analytics')

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-violet-50/35 to-white pb-16 pt-10 sm:pt-14 lg:pb-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-40 mx-auto h-[520px] max-w-6xl -rotate-6 rounded-full bg-gradient-to-r from-violet-200/35 via-indigo-100/40 to-emerald-100/25 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="mx-auto max-w-3xl text-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200/80 bg-violet-50/80 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-violet-700">
            <span>GROW • SKILL DEVELOPMENT MANAGEMENT PLATFORM</span>
            <ArrowRight className="h-3 w-3" />
          </div>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-[56px] lg:leading-[1.08]">
            Empowering skills.{' '}
            <span className="bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">
              Managing growth.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            A smarter way to manage skill development programs, learners, trainers and
            training centres—from enrollment to live QR attendance and placement tracking in
            one centralized platform.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
              <Link
                to={portalPath}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-600/25 transition hover:from-violet-700 hover:to-indigo-700"
              >
                {isSignedIn ? 'Go to Dashboard' : 'Explore Platform'}
              </Link>
            </motion.div>
            <a
              href="#features"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-slate-800 transition hover:text-violet-600"
            >
              Discover Features
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </motion.div>

        {/* Interactive Preview Tabs */}
        <div className="mt-10 flex justify-center">
          <div className="inline-flex rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-xs backdrop-blur">
            {(
              [
                { id: 'analytics', label: 'Centre Analytics' },
                { id: 'live-qr', label: 'Live QR Session' },
                { id: 'student', label: 'Learner Portal' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHeroTab(tab.id)}
                className={`relative rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  heroTab === tab.id ? 'text-slate-950' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {heroTab === tab.id && (
                  <motion.span
                    layoutId="heroPreviewPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-slate-100 shadow-2xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Centered Dashboard Showcase + Floating Callout Cards */}
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.12 }}
          className="relative mx-auto mt-7 max-w-4xl"
        >
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-violet-950/10">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="hidden border-r border-slate-100 bg-slate-50/70 p-4 md:col-span-3 md:flex md:flex-col md:justify-between">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <BrandLogo size={24} className="rounded-md" />
                    <span className="truncate text-xs font-bold text-slate-900">Main Centre</span>
                  </div>

                  <div className="space-y-1 text-[11px] font-medium">
                    <div className="rounded-lg bg-white px-2.5 py-1.5 font-semibold text-slate-900 shadow-2xs">
                      Admin Dashboard
                    </div>
                    <div className="px-2.5 py-1.5 text-slate-500">Learners &amp; Batches</div>
                    <div className="px-2.5 py-1.5 text-slate-500">Live Attendance</div>
                    <div className="px-2.5 py-1.5 text-slate-500">Placement Tracking</div>
                    <div className="px-2.5 py-1.5 text-slate-500">Reports &amp; Exports</div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/70 bg-white p-2.5 text-[10px] text-slate-500">
                  <p className="font-semibold text-slate-800">GROW</p>
                  <p>One Platform. Every Opportunity.</p>
                </div>
              </div>

              <div className="p-4 sm:p-6 md:col-span-9">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                  <div>
                    <p className="text-sm font-bold text-slate-950">Centre Overview</p>
                    <p className="text-[10px] text-slate-400">
                      Main Centre • Real-time learner &amp; attendance telemetry
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className="hidden rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-600 sm:inline-flex">
                      All Batches
                    </span>
                    <span className="rounded-lg border border-slate-200 p-1 text-slate-500">
                      <Bell className="h-3 w-3" />
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 font-medium text-slate-700">
                      <Download className="h-3 w-3" />
                      Export .xlsx
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 font-semibold text-white">
                      <Plus className="h-3 w-3" />
                      New batch
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-950 p-3 text-white">
                    <p className="text-[10px] text-slate-400">Centre Attendance</p>
                    <p className="mt-1 text-lg font-bold tracking-tight">94.2%</p>
                    <p className="mt-0.5 text-[10px] font-medium text-emerald-400">
                      ↑ 4.8% vs prev. month
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-white p-3">
                    <p className="text-[10px] text-slate-500">Active Batches</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">4 / 4</p>
                    <p className="mt-0.5 text-[10px] font-medium text-emerald-600">
                      Live SSE active
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-white p-3">
                    <p className="text-[10px] text-slate-500">Enrolled Learners</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">180</p>
                    <p className="mt-0.5 text-[10px] font-medium text-indigo-600">
                      Across 4 programs
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-white p-3">
                    <p className="text-[10px] text-slate-500">Placement Ready</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">92%</p>
                    <p className="mt-0.5 text-[10px] font-medium text-emerald-600">
                      Verified outcomes
                    </p>
                  </div>
                </div>

                {heroTab === 'analytics' && (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:col-span-7">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">
                          Attendance &amp; Batch Trends
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          30D
                        </span>
                      </div>
                      <div className="relative mt-3 h-36 w-full">
                        <svg viewBox="0 0 320 110" className="h-full w-full overflow-visible">
                          <defs>
                            <linearGradient id="violetFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.16" />
                              <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          {[20, 45, 70, 95].map((y) => (
                            <line
                              key={y}
                              x1="0"
                              y1={y}
                              x2="320"
                              y2={y}
                              stroke="#f1f5f9"
                              strokeWidth="1"
                            />
                          ))}
                          <path
                            d="M0 78 C 50 74, 90 54, 140 50 C 190 46, 240 26, 320 18 L 320 105 L 0 105 Z"
                            fill="url(#violetFill)"
                          />
                          <path
                            d="M0 78 C 50 74, 90 54, 140 50 C 190 46, 240 26, 320 18"
                            fill="none"
                            stroke="#7c3aed"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                          <path
                            d="M0 88 C 60 80, 110 72, 160 66 C 220 58, 260 44, 320 38"
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                          <path
                            d="M0 95 C 70 90, 130 84, 180 79 C 240 73, 270 64, 320 58"
                            fill="none"
                            stroke="#f59e0b"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                          />
                          <circle cx="160" cy="48" r="4" fill="#7c3aed" stroke="#fff" strokeWidth="2" />
                        </svg>

                        <div className="absolute left-12 top-2 rounded-lg border border-slate-200 bg-white/95 p-2 text-[10px] shadow-md">
                          <p className="font-bold text-slate-900">Week of Dec 14</p>
                          <p className="text-violet-600">Batch CS-3A: 96.4%</p>
                          <p className="text-emerald-600">Batch CS-3B: 92.1%</p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:col-span-5">
                      <p className="text-xs font-bold text-slate-900">Training Activity</p>
                      <p className="text-[10px] text-slate-400">Attendance Breakdown</p>
                      <div className="mt-3 flex h-7 overflow-hidden rounded-lg text-[10px] font-bold text-white">
                        <div className="flex w-[62%] items-center justify-center bg-slate-900">
                          62%
                        </div>
                        <div className="flex w-[24%] items-center justify-center bg-violet-600">
                          24%
                        </div>
                        <div className="flex w-[14%] items-center justify-center bg-emerald-500">
                          14%
                        </div>
                      </div>
                      <div className="mt-3.5 space-y-2 text-[11px]">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">On-Time QR Scan</span>
                          <span className="font-semibold text-slate-900">62%</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Late Check-in</span>
                          <span className="font-semibold text-slate-900">24%</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Trainer Override</span>
                          <span className="font-semibold text-slate-900">14%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {heroTab === 'live-qr' && (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:col-span-5">
                      <div className="relative overflow-hidden rounded-xl border border-violet-200 bg-white p-3">
                        <div className="grid grid-cols-9 gap-1">
                          {HERO_QR_CELLS.map((cell, idx) => (
                            <div
                              key={idx}
                              className={`h-2.5 w-2.5 rounded-[2px] ${
                                cell === 1 ? 'bg-slate-900' : 'bg-transparent'
                              }`}
                            />
                          ))}
                        </div>
                        <motion.div
                          animate={{ y: [4, 118, 4] }}
                          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute inset-x-1 top-0 h-0.5 rounded-full bg-emerald-500 shadow-[0_0_10px_2px_rgba(16,185,129,0.7)]"
                        />
                      </div>
                      <span className="mt-2.5 text-[10px] font-semibold text-violet-700">
                        HMAC QR rotates every 15s
                      </span>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:col-span-7">
                      <div className="flex items-center justify-between pb-2">
                        <span className="text-xs font-bold text-slate-900">
                          Live SSE Check-ins
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <Radio className="h-2.5 w-2.5 animate-pulse" />
                          Streaming
                        </span>
                      </div>
                      <div className="space-y-2 text-[11px]">
                        {[
                          { name: 'Aarav Sharma', roll: 'CS26001', status: 'PRESENT', cls: 'bg-emerald-50 text-emerald-700' },
                          { name: 'Maya Patel', roll: 'CS26002', status: 'PRESENT', cls: 'bg-emerald-50 text-emerald-700' },
                          { name: 'Rohan Verma', roll: 'CS26003', status: 'LATE', cls: 'bg-amber-50 text-amber-700' },
                        ].map((row) => (
                          <div
                            key={row.roll}
                            className="flex items-center justify-between rounded-lg border border-slate-100 px-2.5 py-1.5"
                          >
                            <div>
                              <p className="font-semibold text-slate-900">{row.name}</p>
                              <p className="text-[10px] text-slate-400">{row.roll} • QR_SCAN</p>
                            </div>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${row.cls}`}>
                              {row.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {heroTab === 'student' && (
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {[
                      { code: 'CS301', title: 'Full-Stack Web', pct: 94, low: false },
                      { code: 'CS302', title: 'Cloud & SQL', pct: 88, low: false },
                      { code: 'CS303', title: 'Data Structures', pct: 71, low: true },
                    ].map((sub) => (
                      <div
                        key={sub.code}
                        className="rounded-xl border border-slate-200/80 bg-white p-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-indigo-600">{sub.code}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              sub.low
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {sub.pct}%
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-slate-900">{sub.title}</p>
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              sub.low ? 'bg-rose-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${sub.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Floating Callout Cards */}
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            className="hidden lg:block absolute -left-14 top-12 z-20 w-56 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 p-4 text-white shadow-xl shadow-violet-600/25"
          >
            <p className="text-xs font-semibold leading-snug">
              Which learners are below 75% this week?
            </p>
            <button
              type="button"
              onClick={() => setHeroTab('analytics')}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-slate-800"
            >
              <Sparkles className="h-3 w-3 text-violet-300" />
              Check Defaulters
            </button>
          </motion.div>

          <motion.div
            animate={{ y: [0, 5, 0] }}
            transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut' }}
            className="hidden lg:block absolute -left-16 bottom-6 z-20 w-60 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                Below 75%
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] text-slate-600">
                device = bound
              </span>
            </div>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex justify-between font-medium text-slate-700">
                <span>Kiran Das</span>
                <span className="font-bold text-rose-600">68%</span>
              </div>
              <div className="flex justify-between font-medium text-slate-700">
                <span>Neha Roy</span>
                <span className="font-bold text-amber-600">71%</span>
              </div>
              <div className="flex justify-between font-medium text-slate-700">
                <span>Arjun Nair</span>
                <span className="font-bold text-amber-600">72%</span>
              </div>
            </div>
          </motion.div>

          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut' }}
            className="hidden lg:block absolute -right-12 top-10 z-20 w-60 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">CS301 Batch</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" />
                Live now
              </span>
            </div>
            <p className="mt-1 text-[10px] text-slate-500">15s HMAC QR • SSE Stream</p>
            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px]">
              <span className="font-semibold text-slate-800">Prof. Marcus</span>
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700">
                TRAINER
              </span>
            </div>
          </motion.div>

          <motion.div
            animate={{ y: [0, 6, 0] }}
            transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
            className="hidden lg:block absolute -right-10 bottom-8 z-20 w-52 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <TrendingUp className="h-3.5 w-3.5 text-violet-600" />
              Attendance Rate
            </div>
            <p className="mt-1 text-2xl font-extrabold text-slate-950">94.2%</p>
            <span className="mt-1.5 inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              ↑ 4.8% vs prev. 30 days
            </span>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
