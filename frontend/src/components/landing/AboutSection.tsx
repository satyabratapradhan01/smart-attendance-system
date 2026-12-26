import { motion } from 'framer-motion'
import { ArrowRight, Briefcase, Calendar, FileSpreadsheet, Radio, Sparkles, Target } from 'lucide-react'
import { fadeUp } from './landingData'

export function AboutSection() {
  return (
    <section id="about" className="border-t border-slate-100 bg-white py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
            <span className="h-1.5 w-1.5 rounded-xs bg-violet-600" />
            About GROW
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Transforming skill development through{' '}
            <span className="text-violet-600">digital innovation.</span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
            Managing multiple training centres, learners, trainers and skill development
            programs requires an organized, reliable platform. GROW brings essential
            daily operations together so administrators, centre managers and trainers can
            coordinate effortlessly.
          </p>
        </motion.div>

        {/* Vision & Mission Cards */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="rounded-3xl border border-slate-200 bg-slate-50/70 p-7"
          >
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-950">Our Vision</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              To create a connected and technology-driven skill development ecosystem where
              every learner, trainer and training centre can operate efficiently and achieve
              meaningful outcomes.
            </p>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            transition={{ delay: 0.08 }}
            className="rounded-3xl border border-violet-200/80 bg-gradient-to-br from-violet-50/70 to-indigo-50/60 p-7"
          >
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white">
              <Target className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-950">Our Mission</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              To simplify skill development management through an integrated digital platform
              that improves operational efficiency, supports data-driven decisions and
              strengthens learner development.
            </p>
          </motion.div>
        </div>

        {/* Before / After Workspace Comparison */}
        <div className="relative mt-10 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-[repeating-linear-gradient(-45deg,#f8fafc,#f8fafc_8px,#f1f5f9_8px,#f1f5f9_16px)] p-6 sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-600 shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              Before • Fragmented Tools
            </span>

            <div className="mt-8 grid grid-cols-2 gap-4">
              <div className="rotate-[-3deg] rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <FileSpreadsheet className="h-6 w-6 text-emerald-600" />
                <p className="mt-2 font-mono text-[11px] font-semibold text-slate-700">
                  batch_attendance_v7.xlsx
                </p>
              </div>
              <div className="translate-y-4 rotate-[3deg] rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <Calendar className="h-6 w-6 text-indigo-600" />
                <p className="mt-2 font-mono text-[11px] font-semibold text-slate-700">
                  Paper Registers • 14 batches
                </p>
              </div>
              <div className="translate-y-2 rotate-[2deg] rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <Radio className="h-6 w-6 text-amber-500" />
                <p className="mt-2 font-mono text-[11px] font-semibold text-slate-700">
                  #centre-updates • 48 unread
                </p>
              </div>
              <div className="rotate-[-2deg] rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <Briefcase className="h-6 w-6 text-rose-500" />
                <p className="mt-2 font-mono text-[11px] font-semibold text-slate-700">
                  Manual placement logs
                </p>
              </div>
            </div>
          </div>

          <div className="pointer-events-none hidden md:flex absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full bg-violet-600 text-white shadow-lg shadow-violet-600/30 ring-4 ring-white">
            <ArrowRight className="h-4 w-4" />
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-violet-200/80 bg-gradient-to-br from-violet-100/70 via-indigo-50/70 to-violet-100 p-6 sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-700 shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-600" />
              After • GROW
            </span>

            <div className="relative mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="z-10 rounded-2xl bg-slate-950 p-4 text-white shadow-xl sm:w-48 shrink-0">
                <p className="text-[11px] text-slate-400">Centre Attendance</p>
                <p className="mt-1 text-2xl font-extrabold">94.2%</p>
                <p className="mt-1 text-[10px] font-semibold text-emerald-400">
                  ↑ 12.4% vs manual roll
                </p>
              </div>

              <div className="flex-1 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-md">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-900">Active Cohorts</span>
                  <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                    Main Centre
                  </span>
                </div>
                <div className="mt-3 space-y-2.5 text-[11px]">
                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2">
                    <div>
                      <p className="font-semibold text-slate-900">CS301 • Web Engineering</p>
                      <p className="text-[10px] text-slate-500">42 / 44 Present</p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Done
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-violet-200 bg-violet-50/50 px-2.5 py-2">
                    <div>
                      <p className="font-semibold text-slate-900">CS302 • Cloud &amp; SQL</p>
                      <p className="text-[10px] text-slate-500">15s QR + SSE Stream</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" />
                      Live
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
