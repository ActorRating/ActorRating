"use client"

import "@/lib/mql-polyfill"
import { InstantNavLink } from '@/components/ui/InstantNavLink'
import { useSession } from '@/components/providers/SessionProvider'
import { Logo } from '../ui/Logo'
import { useState, useEffect, useRef, FormEvent, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { FaSearch, FaTimes, FaBars } from 'react-icons/fa'
import { usePathname, useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { User } from 'lucide-react'
import { trackSearchUsed } from '@/lib/analytics'
import { isFaceOffUiEnabled } from '@/lib/faceoff/constants'

const PRIMARY_LINKS = [
  { label: 'Discover', href: '/discover' },
  { label: 'Lists', href: '/lists' },
  { label: 'Awards', href: '/awards' },
  { label: 'Leaderboard', href: '/leaderboard' },
] as const

const MORE_LINKS = [
  { label: 'Forum', href: '/forum' },
  { label: 'Stories', href: '/stories' },
  { label: 'News', href: '/news' },
  ...(isFaceOffUiEnabled() ? [{ label: 'Face-Off', href: '/faceoff' }] : []),
] as const

/** Mobile keeps every destination in the original order. */
const NAV_LINKS = [
  { label: 'Discover', href: '/discover' },
  { label: 'Leaderboard', href: '/leaderboard' },
  { label: 'Lists', href: '/lists' },
  { label: 'Awards', href: '/awards' },
  ...MORE_LINKS,
] as const

const DESKTOP_LINK_CLASS =
  'navbar-link-desktop group relative inline-flex items-center px-2 py-2 text-[13px] font-bold uppercase tracking-[0.03em] text-white hover:text-[#FFD700] transition-colors duration-200 min-h-10 whitespace-nowrap shrink-0'

function linkIsCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function DesktopNavLink({
  href,
  children,
  className = '',
  active = false,
}: {
  href: string
  children: ReactNode
  className?: string
  active?: boolean
}) {
  return (
    <InstantNavLink
      href={href}
      prefetch
      data-active={active ? "true" : undefined}
      className={`${DESKTOP_LINK_CLASS} ${className}`.trim()}
    >
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-2.5 right-2.5 h-px scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-center"
        style={{ background: 'linear-gradient(90deg, #FFD700, #FFA500)' }}
      />
    </InstantNavLink>
  )
}

export function HomeNavbar({
  primaryRateHref = '/discover',
  /** Keep the bar in document flow (e.g. Face-Off) instead of overlaying a hero. */
  inFlow = false,
}: {
  primaryRateHref?: string
  inFlow?: boolean
}) {
  // primaryRateHref kept for LandingLayout API compat; Rate Now CTA removed from nav.
  void primaryRateHref
  const { user, loading, isInitialized } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const homeHref = user ? '/dashboard' : '/'
  const navKey = `${user?.id || 'anon'}`
  const [mounted, setMounted] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const mobileSearchRef = useRef<HTMLInputElement>(null)
  const moreRef = useRef<HTMLDivElement>(null)
  const moreIsCurrent = MORE_LINKS.some((link) => linkIsCurrent(pathname, link.href))

  const profileLabel = user?.username
    ? `@${user.username}`
    : user?.name?.trim() || 'Profile'

  useEffect(() => {
    setMounted(true)
  }, [navKey])

  // Warm desktop destinations so the first press feels instant.
  useEffect(() => {
    for (const link of NAV_LINKS) {
      router.prefetch(link.href)
    }
    router.prefetch('/auth/signin')
    router.prefetch('/auth/register')
    router.prefetch('/profile')
  }, [router])

  useEffect(() => {
    if (mobileSearchOpen) mobileSearchRef.current?.focus()
  }, [mobileSearchOpen])

  useEffect(() => {
    setMoreOpen(false)
    setMobileMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!moreOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [moreOpen])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false)
        setMobileSearchOpen(false)
        setMoreOpen(false)
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [])

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim()
    if (!q) return
    trackSearchUsed({ query: q, surface: 'navbar' })
    router.push(`/search?q=${encodeURIComponent(q)}`)
    setSearchQuery('')
    setMobileMenuOpen(false)
    setMobileSearchOpen(false)
  }

  const desktopSearch = (
    <form
      onSubmit={handleSearch}
      className="hidden lg:flex items-center navbar-search-form shrink-0"
      role="search"
    >
      <label htmlFor="navbar-search" className="sr-only">
        Search actors and films
      </label>
      <div className="relative flex items-center">
        <input
          id="navbar-search"
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder=""
          className="navbar-search-input w-32 xl:w-40 2xl:w-48 h-8 pl-3 pr-8 rounded-full text-sm text-white outline-none transition-colors duration-200"
          autoComplete="off"
        />
        <button
          type="submit"
          className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 text-white pointer-events-none"
          aria-label="Search"
          tabIndex={-1}
        >
          <FaSearch className="w-3.5 h-3.5" />
        </button>
      </div>
    </form>
  )

  return (
    <div className={inFlow ? "navbar-cinematic navbar-cinematic--inflow" : "navbar-cinematic"}>
      <nav className="relative w-full z-[1]" suppressHydrationWarning>
        <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex items-center gap-2 sm:gap-3 h-16 sm:h-20">

            <div className="flex items-center flex-shrink-0">
              <Logo href={homeHref} showText textClassName="text-2xl 2xl:text-3xl" />
            </div>

            {/* All text links share one gap; centered between wordmark and search */}
            <div className="hidden lg:flex flex-1 items-center justify-center gap-0.5 min-w-0 pointer-events-auto navbar-content relative z-20">
              {PRIMARY_LINKS.map((link) => (
                <DesktopNavLink
                  key={link.href}
                  href={link.href}
                  active={linkIsCurrent(pathname, link.href)}
                >
                  {link.label}
                </DesktopNavLink>
              ))}
              <div className="relative shrink-0" ref={moreRef}>
                <button
                  type="button"
                  className={`${DESKTOP_LINK_CLASS} gap-1`}
                  data-active={moreIsCurrent || moreOpen ? "true" : undefined}
                  aria-expanded={moreOpen}
                  aria-haspopup="menu"
                  onClick={() => setMoreOpen((open) => !open)}
                >
                  More
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {moreOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full z-50 mt-1 min-w-[11rem] rounded-xl border border-white/10 bg-black/95 py-1 shadow-xl"
                  >
                    {MORE_LINKS.map((link) => (
                      <InstantNavLink
                        key={link.href}
                        href={link.href}
                        prefetch
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className={`block px-4 py-2.5 text-sm font-semibold uppercase tracking-[0.04em] hover:bg-white/5 hover:text-[#FFD700] ${
                          linkIsCurrent(pathname, link.href) ? 'text-[#FFD700]' : 'text-white'
                        }`}
                      >
                        {link.label}
                      </InstantNavLink>
                    ))}
                  </div>
                )}
              </div>
              {!mounted || !isInitialized || loading ? (
                <div className="h-8 w-28 rounded-md bg-[#1a1a1a] animate-pulse" />
              ) : user ? (
                <DesktopNavLink href="/profile" active={linkIsCurrent(pathname, '/profile')}>
                  <span className="inline-flex items-center gap-1.5 normal-case tracking-normal max-w-[9rem]">
                    <User className="w-3.5 h-3.5 shrink-0" aria-hidden />
                    <span className="truncate">{profileLabel}</span>
                  </span>
                </DesktopNavLink>
              ) : (
                <>
                  <DesktopNavLink href="/auth/signin" className="navbar-auth-link">Sign In</DesktopNavLink>
                  <DesktopNavLink href="/auth/register" className="navbar-auth-link">Join Free</DesktopNavLink>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-3 ml-auto lg:ml-0 shrink-0 relative z-30">
              {desktopSearch}

              <button
                type="button"
                className="lg:hidden p-2.5 text-white hover:text-[#FFD700] transition-colors duration-200"
                onClick={() => {
                  setMobileSearchOpen((open) => !open)
                  setMobileMenuOpen(false)
                }}
                aria-label={mobileSearchOpen ? 'Close search' : 'Open search'}
                aria-expanded={mobileSearchOpen}
              >
                {mobileSearchOpen ? <FaTimes className="w-5 h-5" /> : <FaSearch className="w-5 h-5" />}
              </button>

              <button
                className="lg:hidden p-2.5 text-white hover:text-[#FFD700] transition-colors duration-200"
                onClick={() => {
                  setMobileMenuOpen(!mobileMenuOpen)
                  setMobileSearchOpen(false)
                }}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              >
                {mobileMenuOpen ? <FaTimes className="w-5 h-5" /> : <FaBars className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </nav>

      <AnimatePresence>
        {mobileSearchOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
            className="lg:hidden overflow-hidden border-b border-white/10 bg-black"
          >
            <form onSubmit={handleSearch} className="px-4 py-3" role="search">
              <label htmlFor="navbar-search-mobile" className="sr-only">
                Search actors and films
              </label>
              <div className="relative flex items-center">
                <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/70 pointer-events-none" />
                <input
                  ref={mobileSearchRef}
                  id="navbar-search-mobile"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search actors or films…"
                  className="navbar-search-input w-full h-11 pl-10 pr-4 rounded-full text-base text-white outline-none"
                  autoComplete="off"
                />
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1] }}
            className="absolute top-full left-0 right-0 z-40 lg:hidden"
            style={{
              background: 'linear-gradient(to bottom, #000000 0%, #1c1c1c 100%)',
              borderBottom: '1px solid rgba(255,215,0,0.1)',
              backdropFilter: 'blur(16px)',
              borderRadius: '0 0 28px 28px',
            }}
          >
            <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <InstantNavLink
                  key={`mobile-${link.href}`}
                  href={link.href}
                  className="px-4 py-3.5 text-[15px] sm:text-base font-bold uppercase tracking-[0.06em] text-white hover:text-[#FFD700] transition-colors duration-200 rounded-lg hover:bg-white/5 min-h-11"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </InstantNavLink>
              ))}

              {mounted && (
                <div className="flex items-center gap-3 mt-3 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                  {user ? (
                    <InstantNavLink
                      href="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 text-center px-4 py-3 rounded-xl text-sm font-bold text-white bg-white/10 border border-white/20 inline-flex items-center justify-center gap-2"
                    >
                      <User className="w-4 h-4" aria-hidden />
                      {profileLabel}
                    </InstantNavLink>
                  ) : (
                    <div className="flex w-full gap-3">
                      <InstantNavLink
                        href="/auth/signin"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex-1 text-center px-4 py-3 rounded-xl text-sm font-bold text-white bg-white/10 border border-white/20"
                      >
                        Sign In
                      </InstantNavLink>
                      <InstantNavLink
                        href="/auth/register"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex-1 text-center px-4 py-3 rounded-xl text-sm font-bold text-white bg-white/10 border border-white/20"
                      >
                        Join Free
                      </InstantNavLink>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
