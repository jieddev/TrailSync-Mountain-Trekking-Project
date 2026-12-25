import type { Trail } from '../../../lib/trails-api'
import { TRAIL_PREVIEWS } from '../trail-previews'

export type ExploreTrail = { slug: string; name: string }

// The trails to choose from on the home page: those with a mapped route first,
// then the rest in catalog order. Without the catalog, only the mapped ones.
export function exploreTrails(trails: Trail[]): ExploreTrail[] {
  if (!trails.length)
    return TRAIL_PREVIEWS.map(({ id, name }) => ({ slug: id, name }))
  const mapped = TRAIL_PREVIEWS.flatMap((preview) =>
    trails.filter((trail) => trail.slug === preview.id),
  )
  return [...new Set([...mapped, ...trails])].map(({ slug, name }) => ({
    slug,
    name,
  }))
}
