import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { LIFECYCLE_STEPS } from './landingData'

interface LifecycleSectionProps {
  portalPath: string
}

export function LifecycleSection({ portalPath }: LifecycleSectionProps) {
  const [workflowStep, setWorkflowStep] = useState<number>(0)
  const activeStep = LIFECYCLE_STEPS[workflowStep] ?? LIFECYCLE_STEPS[0]

  return (
    <section id="lifecycle" className="border-t border-slate-100 bg-white py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
              <span className="h-1.5 w-1.5 rounded-xs bg-violet-600" />
              How It Works
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              Manage the complete{' '}
              <span className="block text-violet-600">training lifecycle.</span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-slate-600">
            Six connected steps from learner registration and batch allocation to attendance,
            placements, and executive reporting.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:col-span-7">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const active = workflowStep === idx
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setWorkflowStep(idx)}
                  className={`rounded-2xl p-4 text-left transition-all ${
                    active
                      ? 'border border-violet-200 bg-white shadow-lg shadow-slate-900/5'
                      : 'border border-slate-200/70 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold ${
                        active ? 'bg-violet-600 text-white' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {step.num}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-950">{step.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{step.desc}</p>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="rounded-3xl border border-violet-200/70 bg-gradient-to-br from-violet-100/70 via-indigo-50/70 to-violet-100 p-6 sm:p-7 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="font-mono text-[11px] font-bold text-violet-700">
                  STEP {activeStep.num}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                  GROW Lifecycle
                </span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">{activeStep.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{activeStep.desc}</p>

              <div className="mt-5 space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className="font-semibold text-emerald-600">Centralized &amp; Synced</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Audit &amp; Role Control</span>
                  <span className="font-semibold text-slate-900">Branch Scoped</span>
                </div>
              </div>

              <div className="mt-5">
                <Link
                  to={portalPath}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-600"
                >
                  {activeStep.cta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
