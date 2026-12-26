import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, FileSpreadsheet, QrCode, ShieldCheck, Sparkles } from 'lucide-react'
import { INSIGHT_QUERIES, WHY_GROW_PILLARS } from './landingData'

interface WhyGrowSectionProps {
  portalPath: string
}

export function WhyGrowSection({ portalPath }: WhyGrowSectionProps) {
  const [selectedQueryId, setSelectedQueryId] =
    useState<(typeof INSIGHT_QUERIES)[number]['id']>('defaulters')

  const activeQuery =
    INSIGHT_QUERIES.find((q) => q.id === selectedQueryId) ?? INSIGHT_QUERIES[0]

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-violet-50/75 to-violet-100/70 py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#c4b5fd_1px,transparent_1px)] [background-size:18px_18px] opacity-40"
      />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-6 space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 -rotate-6 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-violet-600 shadow-sm">
              <QrCode className="h-5 w-5" />
            </span>
            <span className="flex h-11 w-11 rotate-6 items-center justify-center rounded-2xl border border-slate-200 bg-white text-emerald-600 shadow-sm">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-700">
              <span className="h-1.5 w-1.5 rounded-xs bg-violet-600" />
              Why GROW?
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              Building a smarter{' '}
              <span className="block text-violet-600">skill development ecosystem.</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {WHY_GROW_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="rounded-xl border border-white/80 bg-white/80 p-3.5 shadow-2xs backdrop-blur"
              >
                <p className="text-xs font-bold text-slate-950">{pillar.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{pillar.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap gap-2">
            {INSIGHT_QUERIES.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setSelectedQueryId(q.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  selectedQueryId === q.id
                    ? 'border-violet-400 bg-violet-600 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-violet-300'
                }`}
              >
                {q.chip}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-md">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-900">{activeQuery.prompt}</p>
              <Link
                to={portalPath}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white hover:bg-violet-700"
                aria-label="Open portal"
              >
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
              <Sparkles className="h-3 w-3 text-violet-600" />
              GROW • Live Centre Telemetry
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                {activeQuery.header}
              </span>
              <span className="font-mono text-[10px] font-semibold text-amber-600">
                {activeQuery.badge}
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {activeQuery.rows.map((row) => (
                <div
                  key={row.name}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{row.name}</p>
                    <p className="text-[11px] text-slate-500">{row.batch}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${row.tone}`}>
                      {row.note}
                    </span>
                    <span className="font-mono font-bold text-slate-900">{row.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
