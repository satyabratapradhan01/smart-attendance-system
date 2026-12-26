import { AboutSection } from '../components/landing/AboutSection'
import { FaqSection } from '../components/landing/FaqSection'
import { FeaturesSection } from '../components/landing/FeaturesSection'
import { LandingCtaAndFooter } from '../components/landing/LandingCtaAndFooter'
import { LandingHero } from '../components/landing/LandingHero'
import { LandingNavbar } from '../components/landing/LandingNavbar'
import { LifecycleSection } from '../components/landing/LifecycleSection'
import { RolesSection } from '../components/landing/RolesSection'
import { WhyGrowSection } from '../components/landing/WhyGrowSection'
import { useAuth } from '../context/useAuth'

export function LandingPage() {
  const { user } = useAuth()

  const portalPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'TEACHER'
        ? '/teacher'
        : '/student'
    : '/login'

  const isSignedIn = Boolean(user)

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-violet-100 selection:text-violet-900">
      <LandingNavbar portalPath={portalPath} isSignedIn={isSignedIn} />
      <LandingHero portalPath={portalPath} isSignedIn={isSignedIn} />
      <AboutSection />
      <FeaturesSection />
      <LifecycleSection portalPath={portalPath} />
      <WhyGrowSection portalPath={portalPath} />
      <RolesSection portalPath={portalPath} />
      <FaqSection portalPath={portalPath} />
      <LandingCtaAndFooter portalPath={portalPath} isSignedIn={isSignedIn} />
    </div>
  )
}
