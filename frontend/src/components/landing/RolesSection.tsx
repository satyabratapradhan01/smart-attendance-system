import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { ROLE_CARDS, fadeUp } from './landingData'

interface RolesSectionProps {
  portalPath: string
}

export function RolesSection({ portalPath }: RolesSectionProps) {
  return (
    <section id="roles" className="bg-white py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200/80 bg-slate-50/70 p-6 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-between lg:col-span-5">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  <span className="h-1.5 w-1.5 rounded-xs bg-violet-600" />
                  Built for Every Role
                </span>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                  One platform.{' '}
                  <span className="text-violet-600">Different responsibilities.</span>
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  GROW brings people, processes and operational data together with
                  dedicated workspaces for System Administrators, Centre Managers, Trainers and
                  Learners.
                </p>
                <div className="mt-6">
                  <Link
                    to={portalPath}
                    className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-600"
                  >
                    Open Role Portal
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-200 pt-6">
                <div>
                  <p className="font-mono text-2xl font-extrabold text-violet-600">4</p>
                  <p className="font-mono text-[9px] uppercase tracking-wider text-slate-400">
                    Portal Roles
                  </p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-extrabold text-slate-950">15s</p>
                  <p className="font-mono text-[9px] uppercase tracking-wider text-slate-400">
                    QR Refresh
                  </p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-extrabold text-slate-950">100%</p>
                  <p className="font-mono text-[9px] uppercase tracking-wider text-slate-400">
                    Unified Data
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              {ROLE_CARDS.map((card, idx) => (
                <motion.div
                  key={card.role}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.4, delay: idx * 0.06 }}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-xs font-bold text-white">
                        {card.role.slice(0, 1)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">{card.role}</p>
                        <p className="font-mono text-[10px] text-slate-400">{card.badge}</p>
                      </div>
                    </div>
                    {card.highlight && (
                      <span className="rounded-full bg-violet-600 px-2.5 py-0.5 font-mono text-[9px] font-bold text-white">
                        {card.highlight}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    {card.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10px] text-violet-600">
                    {card.tags.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
