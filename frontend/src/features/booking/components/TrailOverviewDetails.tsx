import type { Trail } from '../../../lib/trails-api'
import { trailOverview } from '../lib/trail-overviews'

// What the trail is like. A trail without an overview shows its short catalog
// description instead.
export default function TrailOverviewDetails({
  trail,
}: {
  trail: Pick<Trail, 'slug' | 'description'>
}) {
  const overview = trailOverview(trail.slug)
  const introduction = overview?.introduction ?? trail.description

  return (
    <>
      {introduction && (
        <p className="mt-4 text-sm leading-6 text-[#52675e]">{introduction}</p>
      )}
      {overview && (
        <dl className="mt-4 grid gap-3 border-t border-[#e7ece8] pt-4 text-sm leading-6">
          {[
            { label: 'Distance', text: overview.distance },
            { label: 'Typical weather', text: overview.weather },
            { label: 'View', text: overview.view },
          ].map(({ label, text }) => (
            <div
              className="sm:grid sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-3"
              key={label}
            >
              <dt className="font-bold text-[#173a2e]">{label}</dt>
              <dd className="text-[#52675e]">{text}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}
