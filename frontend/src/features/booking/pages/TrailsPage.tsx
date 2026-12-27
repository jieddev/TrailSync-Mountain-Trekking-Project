import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import type { TrailClosure } from '../../../lib/trail-restrictions-api'
import { listTrails, type Trail } from '../../../lib/trails-api'
import TrailRatingLabel from '../../ratings/components/TrailRatingLabel'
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

export default function TrailsPage() {
  const [state, setState] = useState<TrailsState>({ status: 'loading' })
  const closures = useTrailClosures(
    state.status === 'loaded' ? state.trails.map((trail) => trail.id) : [],
  )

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

  return (
    <>
      <PageHeader eyebrow="Trails" title="Choose your trail">
        Each booking is one guided group package. The package price stays the
        same however many people join, up to the group limit, and the group
        includes you. The total adds the fees, including an entrance fee for
        each person.
      </PageHeader>

      {state.status === 'loading' && (
        <StatusCard role="status">Loading trails…</StatusCard>
      )}
      {state.status === 'error' && (
        <StatusCard title="Trails couldn’t load">
          We couldn’t load the trail list. Please try again later.
        </StatusCard>
      )}
      {state.status === 'loaded' && state.trails.length === 0 && (
        <StatusCard title="No trails open">
          No trails are open for booking right now. Please check back later.
        </StatusCard>
      )}
      {state.status === 'loaded' &&
        state.trails.some((trail) => !trail.guidesOnDuty) && (
          <NoGuidesNotice className="mb-6" />
        )}
      {state.status === 'loaded' && state.trails.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {state.trails.map((trail) => (
            <li key={trail.id}>
              <TrailCard closures={closures[trail.id] ?? []} trail={trail} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function TrailCard({
  trail,
  closures,
}: {
  trail: Trail
  closures: TrailClosure[]
}) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-[#d5e1da] bg-white p-6">
      <TrailPhoto
        className="mb-5 rounded-xl"
        loading="lazy"
        photoUrl={trailPhotoUrl(trail.slug)}
        trail={trail}
      />
      <h2 className="font-serif text-2xl font-bold tracking-[-0.03em] text-[#002d20]">
        {trail.name}
      </h2>
      <TrailRatingLabel className="mt-1" rating={trail.rating} />
      {trail.description && (
        <p className="mt-2 text-sm leading-6 text-[#52675e]">
          {trail.description}
        </p>
      )}
      <TrailClosureNotice className="mt-4" closures={closures} />
      <TrailPackageDetails trail={trail} />
      <div className="mt-auto flex flex-wrap gap-3 pt-6">
        <BookTrailLink
          className="inline-flex rounded-lg bg-[#477a69] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#3a6457] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] focus-visible:ring-offset-2"
          trail={trail}
        />
        <Link
          aria-label={`View details of ${trail.name}`}
          className="inline-flex rounded-lg border border-[#d5e1da] bg-white px-4 py-2.5 text-sm font-bold text-[#173a2e] hover:bg-[#f3f6f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] focus-visible:ring-offset-2"
          to={`/trails/${encodeURIComponent(trail.slug)}`}
        >
          View details
        </Link>
      </div>
    </article>
  )
}
