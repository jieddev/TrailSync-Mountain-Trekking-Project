import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useAuth } from '../../../app/AuthContext'
import { listTreksOnTrail, type TrekOnTrail } from '../../../lib/live-treks-api'
import PageHeader from '../../booking/components/PageHeader'
import StatusCard from '../../booking/components/StatusCard'
import { TRAIL_PREVIEWS } from '../../home/trail-previews'
import TrailRoutesMap from '../components/TrailRoutesMap'
import { formatClockTime } from '../lib/dispatch'
import {
  formatDuration,
  groupByTrail,
  ON_THE_TRAIL_POLL_MS,
} from '../lib/on-the-trail'
import { cardClass, linkButtonClass } from '../lib/ui'
import { usePollingTick } from '../lib/use-polling'

type PageState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; treks: TrekOnTrail[]; loadedAt: Date }

const updatedFormat = new Intl.DateTimeFormat('en-PH', {
  hour: 'numeric',
  minute: '2-digit',
})

// The groups on the trail now, under their trail, with when each trek
// started, beside a map of the trail routes. Guides' positions are not
// tracked, so the map shows which trails have groups, not where they are.
export default function OnTheTrailPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const [state, setState] = useState<PageState>({ status: 'loading' })
  const tick = usePollingTick(ON_THE_TRAIL_POLL_MS)

  useEffect(() => {
    let isCurrent = true

    async function load() {
      try {
        const idToken = await user!.getIdToken()
        const treks = await listTreksOnTrail(idToken)
        if (isCurrent)
          setState({ status: 'loaded', treks, loadedAt: new Date() })
      } catch {
        // Keep showing the last list if a background refresh fails.
        if (isCurrent)
          setState((current) =>
            current.status === 'loaded' ? current : { status: 'error' },
          )
      }
    }

    void load()
    return () => {
      isCurrent = false
    }
  }, [user, tick])

  const treks = state.status === 'loaded' ? state.treks : null
  const groups = useMemo(() => groupByTrail(treks ?? []), [treks])
  const groupsByTrail = useMemo(
    () =>
      new Map(groups.map((group) => [group.trail.slug, group.treks.length])),
    [groups],
  )
  // Opened from "View on the trail" on the dispatch board.
  const highlighted = searchParams.get('booking')

  return (
    <>
      <PageHeader eyebrow="Coordinator" title="On the trail">
        The groups trekking now and when each started, with the trail routes.
        Where a group is on the trail is not tracked.
      </PageHeader>

      {state.status === 'error' && (
        <StatusCard title="The groups on the trail couldn’t load">
          We couldn’t load the treks in progress. Please try again later.
        </StatusCard>
      )}
      {state.status !== 'error' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <TrailRoutesMap groupsByTrail={groupsByTrail} />

          <section aria-live="polite" className={cardClass}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-bold text-[#173a2e]">
                Groups on the trail
                {state.status === 'loaded' && ` (${state.treks.length})`}
              </h2>
              {state.status === 'loaded' && (
                <p className="text-xs text-[#70857b]">
                  Updated {updatedFormat.format(state.loadedAt)}
                </p>
              )}
            </div>

            {state.status === 'loading' && (
              <p className="mt-3 text-sm text-[#52675e]" role="status">
                Loading the groups on the trail…
              </p>
            )}
            {state.status === 'loaded' && state.treks.length === 0 && (
              <p className="mt-3 text-sm leading-6 text-[#52675e]">
                No groups are on the trail. A group appears here once its guide
                starts the trek in the guide app.
              </p>
            )}
            {groups.map((group) => (
              <div className="mt-4" key={group.trail.id}>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#70857b]">
                  {group.trail.name}
                </h3>
                {!TRAIL_PREVIEWS.some(
                  (preview) => preview.id === group.trail.slug,
                ) && (
                  <p className="mt-1 text-xs text-[#70857b]">
                    Not on the map: this trail has no route map yet.
                  </p>
                )}
                <ul className="mt-2 grid gap-2">
                  {group.treks.map((trek) => (
                    <li key={trek.bookingId}>
                      <TrekEntry
                        highlighted={highlighted === trek.bookingId}
                        now={state.status === 'loaded' ? state.loadedAt : null}
                        trek={trek}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </div>
      )}
    </>
  )
}

function TrekEntry({
  trek,
  now,
  highlighted,
}: {
  trek: TrekOnTrail
  now: Date | null
  highlighted: boolean
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-2.5 ${highlighted ? 'border-[#008755] bg-[#eef7f1]' : 'border-[#e7ece8]'}`}
    >
      <p className="truncate text-sm font-bold text-[#173a2e]">
        {trek.guide?.fullName ?? 'Unassigned guide'}
      </p>
      <p className="mt-1 text-xs text-[#52675e]">
        {trek.participantCount}{' '}
        {trek.participantCount === 1 ? 'hiker' : 'hikers'}
        {trek.trekStartedAt &&
          ` · Started ${formatClockTime(trek.trekStartedAt)}`}
      </p>
      {trek.trekStartedAt && now && (
        <p className="mt-0.5 text-xs text-[#70857b]">
          On the trail for {formatDuration(trek.trekStartedAt, now)}
        </p>
      )}
      <Link
        className={`mt-2 inline-flex ${linkButtonClass}`}
        to={`/coordinator/bookings/${encodeURIComponent(trek.bookingId)}`}
      >
        View booking
      </Link>
    </div>
  )
}
