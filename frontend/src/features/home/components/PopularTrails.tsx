import type { TrailClosure } from '../../../lib/trail-restrictions-api'
import type { Trail } from '../../../lib/trails-api'
import TrailPhoto from '../../booking/components/TrailPhoto'
import { trailPhotoUrl } from '../../booking/lib/trail-photos'
import TrailRatingLabel from '../../ratings/components/TrailRatingLabel'
import { popularTrails } from '../lib/popular-trails'
import TrailOffer from './TrailOffer'

export default function PopularTrails({
  trails,
  closures,
}: {
  trails: Trail[]
  closures: Record<string, TrailClosure[]>
}) {
  const popular = popularTrails(trails)
  if (!popular.length) return null

  return (
    <section aria-labelledby="popular-title">
      <h2
        className="font-serif text-2xl font-bold tracking-[-0.03em] text-[#002d20]"
        id="popular-title"
      >
        Popular trails
      </h2>
      <p className="mt-1 text-sm leading-6 text-[#52675e]">
        Hiker favorites. Gather your group and pick a date.
      </p>
      <ul className="mt-4 grid gap-4 md:grid-cols-2">
        {popular.map((trail) => {
          return (
            <li key={trail.id}>
              <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#d5e1da] bg-white">
                <TrailPhoto
                  photoUrl={trailPhotoUrl(trail.slug)}
                  trail={trail}
                />
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-serif text-xl font-bold tracking-[-0.03em] text-[#002d20]">
                    {trail.name}
                  </h3>
                  <TrailRatingLabel className="mt-1" rating={trail.rating} />
                  <TrailOffer
                    closures={closures[trail.id] ?? []}
                    trail={trail}
                  />
                </div>
              </article>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
