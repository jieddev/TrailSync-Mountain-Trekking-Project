import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import type { ReturnState } from '../../../app/role-routes'
import CoverPhoto from '../../../components/CoverPhoto'

type AuthPageLayoutProps = {
  children: ReactNode
  description: string
  formTitle: string
  footerPrompt: string
  // Keeps the page to return to when switching between login and sign-up.
  footerState: ReturnState
  footerText: string
  footerTo: string
  title: string
}

const exitLinkClass =
  'rounded-lg border border-white/50 bg-[#002d20]/40 px-4 py-2 text-sm font-bold text-white hover:bg-white hover:text-[#002d20] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white'

export default function AuthPageLayout({
  children,
  description,
  formTitle,
  footerPrompt,
  footerState,
  footerText,
  footerTo,
  title,
}: AuthPageLayoutProps) {
  return (
    <main className="min-h-screen bg-[#f7f7f1] text-[#062f22] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative overflow-hidden px-5 pb-10 pt-6 sm:px-10 sm:pb-14 sm:pt-8 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:self-start lg:px-[12%] lg:py-10">
        <CoverPhoto
          overlay="bg-linear-to-b from-[#002d20]/75 via-[#002d20]/55 to-[#002d20]/85"
          position="object-[10%_50%]"
        />
        {/* Visitors can browse without an account, so logging in is never a dead end. */}
        <nav
          aria-label="Leave account access"
          className="relative mb-10 flex flex-wrap gap-3 lg:mb-6"
        >
          <Link className={exitLinkClass} to="/home">
            <span aria-hidden="true">←</span> Back to home
          </Link>
          <Link className={exitLinkClass} to="/trails">
            Browse trails
          </Link>
        </nav>
        <div className="relative lg:my-auto">
          <Link
            className="inline-flex rounded-sm text-[11px] font-bold uppercase tracking-[0.16em] text-[#a8e6c8] outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-[#002d20]"
            to="/home"
          >
            TrailSync access
          </Link>
          <h1 className="mt-4 max-w-md font-serif text-5xl font-bold leading-[0.9] tracking-[-0.055em] text-white sm:text-6xl lg:text-[4.7rem]">
            {title}
          </h1>
          <p className="mt-7 max-w-[28rem] text-base leading-7 text-white/85">
            {description}
          </p>
        </div>
        <p className="relative hidden text-xs text-white/75 lg:block">
          TrailSync · Trekking journeys, connected.
        </p>
      </aside>

      <div className="flex flex-col px-5 py-8 sm:px-10 sm:py-12 lg:min-h-screen lg:justify-center lg:px-[9%] lg:py-10">
        <div className="mx-auto w-full max-w-[528px]">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#008755]">
            Account access
          </p>
          <h2 className="mt-5 font-serif text-[2.3rem] leading-none tracking-[-0.04em] text-[#002d20] sm:text-[2.65rem]">
            {formTitle}
          </h2>
          <section className="mt-8 rounded-2xl border border-[#d5e1da] bg-white p-5 shadow-[0_12px_30px_rgba(0,45,32,0.035)] sm:p-7">
            {children}
          </section>

          <p className="mt-5 text-sm text-[#52675e]">
            {footerPrompt}{' '}
            <Link
              className="font-bold text-[#007e4f] underline-offset-4 outline-none hover:text-[#005f3c] hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-[#008755]"
              state={footerState}
              to={footerTo}
            >
              {footerText}
            </Link>
          </p>
          <p className="mt-10 text-xs text-[#52675e] lg:hidden">
            TrailSync · Trekking journeys, connected.
          </p>
        </div>
      </div>
    </main>
  )
}
