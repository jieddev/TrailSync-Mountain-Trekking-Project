import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { useAuth } from '../../../app/AuthContext'
import { useProfile } from '../../../app/ProfileContext'
import CoverPhoto from '../../../components/CoverPhoto'
import { listTrails, type Trail } from '../../../lib/trails-api'
import NoGuidesNotice from '../../booking/components/NoGuidesNotice'
import TrailPhoto from '../../booking/components/TrailPhoto'
import { trailPhotoUrl } from '../../booking/lib/trail-photos'
import { useTrailClosures } from '../../booking/lib/use-trail-closures'
import RateTrekCard from '../../ratings/components/RateTrekCard'
import TrailRatingLabel from '../../ratings/components/TrailRatingLabel'
import WeatherCard from '../../weather/components/WeatherCard'
import { useWeather } from '../../weather/lib/use-weather'
import NextTrekCard from '../components/NextTrekCard'
import PopularTrails from '../components/PopularTrails'
import TrailFacts from '../components/TrailFacts'
import TrailOffer from '../components/TrailOffer'
import TrailRatings from '../components/TrailRatings'
import { exploreTrails } from '../lib/explore-trails'
import { primaryLinkClass, secondaryLinkClass } from '../lib/ui'
import { TRAIL_PREVIEWS } from '../trail-previews'

function greeting(now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(now),
  )
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function HikerHomePage() {
  const { user } = useAuth()
  const profileState = useProfile()
  const profile = profileState.status === 'loaded' ? profileState.profile : null
  const weather = useWeather()
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const [trails, setTrails] = useState<Trail[]>([])
  const choices = exploreTrails(trails)
  const selected =
    choices.find((choice) => choice.slug === selectedSlug) ?? choices[0]
  const trail = trails.find((item) => item.slug === selected.slug)
  const preview = TRAIL_PREVIEWS.find((item) => item.id === selected.slug)
  const closures = useTrailClosures(trails.map((item) => item.id))
  // Older accounts only have fullName, so fall back to its first word.
  const firstName =
    profile?.firstName ?? profile?.fullName.trim().split(/\s+/)[0]

  useEffect(() => {
    let isCurrent = true
    // Without the catalog the page still shows each trail's photo and route
    // facts, so failures stay quiet.
    listTrails()
      .then((items) => {
        if (isCurrent) setTrails(items)
      })
      .catch(() => {})
    return () => {
      isCurrent = false
    }
  }, [])

  return (
    <>
      <section
        aria-labelledby="welcome-title"
        className="relative flex min-h-[260px] flex-wrap items-end justify-between gap-6 overflow-hidden rounded-2xl px-6 py-8 sm:min-h-[300px] sm:px-10 sm:py-10"
      >
        <CoverPhoto position="object-[0%_0%]" />
        <div className="relative">
          <h1
            id="welcome-title"
            className="font-serif text-4xl font-bold leading-tight tracking-[-0.045em] text-white sm:text-5xl"
          >
            {user
              ? `${greeting()}${firstName ? `, ${firstName}` : ''}`
              : 'Find your next climb'}
          </h1>
          <p className="mt-2 max-w-xl text-base leading-7 text-white/85">
            {user
              ? 'Plan your next climb, check on your bookings, and see how the mountain looks today.'
              : 'Explore the trails, compare guided group packages, and check the weather. You only need an account when you’re ready to book.'}
          </p>
        </div>
        <div className="relative flex flex-wrap gap-3">
          <Link className={primaryLinkClass} to="/trails">
            {user ? 'Book a trek' : 'Browse trails'}
          </Link>
          {user && (
            <Link className={secondaryLinkClass} to="/bookings">
              My bookings
            </Link>
          )}
        </div>
      </section>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-8">
          {trails.some((item) => !item.guidesOnDuty) && <NoGuidesNotice />}
          <PopularTrails closures={closures} trails={trails} />
          <TrailRatings trails={trails} />
          <section
            aria-labelledby="explore-title"
            className="min-w-0 rounded-2xl border border-[#d5e1da] bg-white p-4 sm:p-6"
          >
            <div className="mb-4 grid gap-3">
              <h2
                id="explore-title"
                className="font-serif text-2xl font-bold tracking-[-0.03em] text-[#002d20]"
              >
                Explore the trails
              </h2>
              <div
                aria-label="Trail to preview"
                className="flex flex-wrap gap-1 rounded-xl border border-[#d5e1da] bg-white p-1"
                role="group"
              >
                {choices.map((item) => (
                  <button
                    aria-pressed={item.slug === selected.slug}
                    className={`shrink-0 cursor-pointer rounded-lg px-4 py-2 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] ${item.slug === selected.slug ? 'bg-[#477a69] text-white' : 'text-[#52675e] hover:bg-[#f3f6f2]'}`}
                    key={item.slug}
                    onClick={() => setSelectedSlug(item.slug)}
                    type="button"
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
            <TrailPhoto
              className="rounded-xl"
              photoUrl={trailPhotoUrl(selected.slug)}
              trail={selected}
            />
            <h3 className="mt-5 font-serif text-xl font-bold tracking-[-0.03em] text-[#002d20]">
              {selected.name}
            </h3>
            {trail && (
              <TrailRatingLabel className="mt-1" rating={trail.rating} />
            )}
            {trail ? (
              <TrailOffer closures={closures[trail.id] ?? []} trail={trail} />
            ) : (
              <>
                {preview && <TrailFacts className="mt-4" preview={preview} />}
                <Link className={`mt-4 ${secondaryLinkClass}`} to="/trails">
                  Browse trails
                </Link>
              </>
            )}
          </section>
        </div>

        <div className="grid gap-6">
          {user && <NextTrekCard />}
          {user && <RateTrekCard />}
          <WeatherCard compact state={weather} />
        </div>
      </div>
    </>
  )
}
