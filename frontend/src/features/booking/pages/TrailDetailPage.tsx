import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { listTrails, type Trail } from '../../../lib/trails-api'
import TrailFacts from '../../home/components/TrailFacts'
import TrailPreviewMap from '../../home/components/TrailPreviewMap'
import { TRAIL_PREVIEWS } from '../../home/trail-previews'
import TrailRatingLabel from '../../ratings/components/TrailRatingLabel'
import TrailReviews from '../../ratings/components/TrailReviews'
import WeatherCard from '../../weather/components/WeatherCard'
import { useWeather } from '../../weather/lib/use-weather'
import BookTrailLink from '../components/BookTrailLink'
import NoGuidesNotice from '../components/NoGuidesNotice'
import PageHeader from '../components/PageHeader'
import StatusCard from '../components/StatusCard'
import TrailClosureNotice from '../components/TrailClosureNotice'
import TrailPackageDetails from '../components/TrailPackageDetails'
import TrailPhoto from '../components/TrailPhoto'
import { trailPhotoUrl } from '../lib/trail-photos'
import { useTrailClosures } from '../lib/use-trail-closures'

type TrailsState =
  | { status: 'loading' }
  | { status: 'loaded'; trails: Trail[] }
  | { status: 'error' }

const backLink = (
  <Link
    className="mb-5 inline-flex rounded-sm text-sm font-bold text-[#007e4f] hover:text-[#006b43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
    to="/trails"
  >
    ← All trails
  </Link>
)

export default function TrailDetailPage() {
  const { trailSlug } = useParams()
  const [state, setState] = useState<TrailsState>({ status: 'loading' })

  useEffect(() => {
    let isCurrent = true
    listTrails()
      .then((trails) => {
        if (isCurrent) setState({ status: 'loaded', trails })
      })
      .catch(() => {
        if (isCurrent) setState({ status: 'error' })
      })
    return () => {
      isCurrent = false
    }
  }, [])

  const trail =
    state.status === 'loaded'
      ? state.trails.find((item) => item.slug === trailSlug)
      : undefined

  return (
    <>
      {backLink}
      {state.status === 'loading' && (
        <StatusCard role="status">Loading this trail…</StatusCard>
      )}
      {state.status === 'error' && (
        <StatusCard title="Trail couldn’t load">
          We couldn’t load this trail. Please try again later.
        </StatusCard>
      )}
      {state.status === 'loaded' && !trail && (
        <StatusCard title="Trail not found">
          This trail doesn’t exist or is no longer open for booking.
        </StatusCard>
      )}
      {trail && <TrailDetails trail={trail} />}
    </>
  )
}

function TrailDetails({ trail }: { trail: Trail }) {
  const weather = useWeather()
  const closures = useTrailClosures([trail.id])[trail.id] ?? []
  const preview = TRAIL_PREVIEWS.find((item) => item.id === trail.slug)

  return (
    <>
      <PageHeader eyebrow="Trail" title={trail.name}>
        {trail.description}
        <TrailRatingLabel className="mt-2" rating={trail.rating} />
      </PageHeader>
      <TrailClosureNotice className="mb-6" closures={closures} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-6">
          <TrailPhoto
            className="rounded-2xl"
            photoUrl={trailPhotoUrl(trail.slug)}
            trail={trail}
          />
          {preview ? (
            <section
              aria-labelledby="trail-map-title"
              className="rounded-2xl border border-[#d5e1da] bg-white p-4 sm:p-6"
            >
              <h2
                className="mb-4 font-serif text-2xl font-bold tracking-[-0.03em] text-[#002d20]"
                id="trail-map-title"
              >
                Trail map
              </h2>
              <TrailPreviewMap preview={preview} />
              <TrailFacts className="mt-4" preview={preview} />
              <p className="mt-3 text-sm text-[#52675e]">{preview.subtitle}</p>
            </section>
          ) : (
            <StatusCard title="Trail map">
              The route map isn’t available yet. The tourism office can tell you
              more about this route.
            </StatusCard>
          )}
          {trail.rating && (
            <TrailReviews
              key={trail.id}
              rating={trail.rating}
              trailId={trail.id}
            />
          )}
        </div>

        <div className="grid gap-6">
          <section
            aria-labelledby="trail-package-title"
            className="rounded-2xl border border-[#d5e1da] bg-white p-6"
          >
            <h2
              className="text-sm font-bold text-[#173a2e]"
              id="trail-package-title"
            >
              Group package
            </h2>
            <TrailPackageDetails trail={trail} />
            <p className="mt-4 text-sm leading-6 text-[#52675e]">
              The group size includes the person booking.
            </p>
            {!trail.guidesOnDuty && <NoGuidesNotice className="mt-4" />}
            <BookTrailLink
              className="mt-5 flex justify-center rounded-lg bg-[#477a69] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#3a6457] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] focus-visible:ring-offset-2"
              trail={trail}
            />
          </section>
          <WeatherCard compact state={weather} />
        </div>
      </div>
    </>
  )
}
