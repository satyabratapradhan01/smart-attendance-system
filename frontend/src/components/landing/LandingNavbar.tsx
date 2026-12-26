import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Menu, X } from 'lucide-react'
import { BrandLogo } from '../BrandLogo'
import { NAV_LINKS } from './landingData'

interface LandingNavbarProps {
  portalPath: string
  isSignedIn: boolean
}

export function LandingNavbar({ portalPath, isSignedIn }: LandingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <div className="sticky top-0 z-50 px-4 pt-4 sm:px-6">
      <header className="mx-auto max-w-5xl rounded-full border border-slate-200/80 bg-white/90 px-4 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:px-6">
        <div className="flex h-14 items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5">
            <BrandLogo size={34} className="rounded-[10px] shadow-sm shadow-violet-600/20" />
            <span className="text-sm font-bold tracking-tight text-slate-950 sm:text-base">
              GROW
            </span>
          </a>

          <nav className="hidden items-center gap-6 md:flex">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-xs font-medium text-slate-600 transition-colors hover:text-slate-950"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to={portalPath}
              className="hidden items-center gap-1.5 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 sm:inline-flex"
            >
              {isSignedIn ? 'Open Portal' : 'Portal Login'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="rounded-full border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 md:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="mx-auto mt-2 max-w-5xl rounded-2xl border border-slate-200 bg-white p-4 shadow-lg md:hidden">
          <div className="flex flex-col space-y-3">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-medium text-slate-700 hover:text-violet-600"
              >
                {item.label}
              </a>
            ))}
            <Link
              to={portalPath}
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white"
            >
              {isSignedIn ? 'Open Portal' : 'Portal Login'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
