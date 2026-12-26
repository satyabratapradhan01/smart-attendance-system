import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Minus, Plus } from 'lucide-react'
import { FAQS } from './landingData'

interface FaqSectionProps {
  portalPath: string
}

export function FaqSection({ portalPath }: FaqSectionProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0)

  return (
    <section id="faq" className="bg-white py-20">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-4 space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
            <span className="h-1.5 w-1.5 rounded-xs bg-violet-600" />
            FAQ
          </span>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Questions,{' '}
            <span className="block text-violet-600">answered.</span>
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Everything you need to know about GROW, multi-centre management, and Smart QR
            Attendance.
          </p>
          <Link
            to={portalPath}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-2xs hover:border-violet-300 hover:text-violet-700"
          >
            Go to Portal Login <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="divide-y divide-slate-200 border-t border-slate-200 lg:col-span-8">
          {FAQS.map((item, idx) => {
            const isOpen = openFaqIndex === idx
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-950 hover:text-violet-700"
                >
                  <span>{item.q}</span>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition ${
                      isOpen ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {isOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  </span>
                </button>
                {isOpen && (
                  <p className="mt-2.5 pr-8 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {item.a}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
