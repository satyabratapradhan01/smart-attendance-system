import { useEffect, useRef, useState } from 'react'
import { motion, useInView } from 'framer-motion'
import { CheckCircle2 } from 'lucide-react'
import { PLATFORM_FEATURES, fadeUp } from './landingData'

function AnimatedCounter({
  target,
  suffix = '',
}: {
  target: number
  suffix?: string
}) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const isInView = useInView(ref, { once: true, amount: 0.3 })
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!isInView) return
    let rafId = 0
    const durationMs = 1100
    const start = performance.now()

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.round(eased * target))
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [isInView, target])

  return (
    <span ref={ref}>
      {count}
      {suffix}
    </span>
  )
}

export function FeaturesSection() {
  return (
    <section id="features" className="border-t border-slate-100 bg-white py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-8 border-b border-slate-200/80 pb-14 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-xl font-bold leading-snug text-slate-950">
              One platform built for{' '}
              <span className="text-violet-600">every skill development centre</span>
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 lg:col-span-8">
            <div className="sm:border-l sm:border-slate-200 sm:pl-6">
              <p className="font-mono text-3xl font-extrabold tracking-tight text-slate-950">
                <AnimatedCounter target={8} suffix="" />
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Core modules spanning enrollment, attendance, placements &amp; centres
              </p>
            </div>
            <div className="sm:border-l sm:border-slate-200 sm:pl-6">
              <p className="font-mono text-3xl font-extrabold tracking-tight text-slate-950">
                <AnimatedCounter target={500} suffix="+" />
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Learners tracked from registration through placement outcomes
              </p>
            </div>
            <div className="sm:border-l sm:border-slate-200 sm:pl-6">
              <p className="font-mono text-3xl font-extrabold tracking-tight text-slate-950">
                -<AnimatedCounter target={85} suffix="%" />
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Less repetitive admin work for centre managers &amp; trainers
              </p>
            </div>
          </div>
        </div>

        <div className="pt-16">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                <span className="h-1.5 w-1.5 rounded-xs bg-violet-600" />
                Platform Features
              </span>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                Everything you need to manage{' '}
                <span className="block text-violet-600">skill development operations.</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-slate-600">
              Eight integrated modules working together to simplify training administration
              and track every learner milestone.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PLATFORM_FEATURES.map((feat, idx) => {
              const Icon = feat.icon
              return (
                <motion.div
                  key={feat.num}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.4, delay: idx * 0.04 }}
                  whileHover={{ y: -4 }}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-violet-200 hover:shadow-lg hover:shadow-violet-500/5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-400">
                        {feat.num}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-slate-950">{feat.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {feat.description}
                    </p>
                  </div>
                  <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
                    {feat.bullets.map((b) => (
                      <li
                        key={b}
                        className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
