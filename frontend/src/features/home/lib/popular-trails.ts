import type { Trail } from '../../../lib/trails-api'

const POPULAR_COUNT = 2

// Known favorites, used in this order until bookings rank enough trails.
const DEFAULT_POPULAR_SLUGS = ['mt-malingatong', 'sulfatara']

// The two most booked trails, topped up with the known favorites.
export function popularTrails(trails: Trail[]) {
  const ranked = trails
    .filter((trail) => trail.popularityRank != null)
    .sort((a, b) => a.popularityRank! - b.popularityRank!)
  const defaults = DEFAULT_POPULAR_SLUGS.flatMap((slug) =>
    trails.filter((trail) => trail.slug === slug),
  )
  return [...new Set([...ranked, ...defaults, ...trails])].slice(
    0,
    POPULAR_COUNT,
  )
}
