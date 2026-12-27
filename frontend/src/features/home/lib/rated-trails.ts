import type { Trail, TrailRating } from '../../../lib/trails-api'

export type RatedTrail = Trail & { rating: TrailRating }

// Best rated first: the ranked trails, then the rest by number of ratings and
// name. Two unranked trails give NaN, which is falsy, so the next rule decides.
export function ratedTrails(trails: Trail[]) {
  return trails
    .filter((trail): trail is RatedTrail => trail.rating !== undefined)
    .sort(
      (a, b) =>
        (a.rating.rank ?? Infinity) - (b.rating.rank ?? Infinity) ||
        b.rating.count - a.rating.count ||
        a.name.localeCompare(b.name),
    )
}
