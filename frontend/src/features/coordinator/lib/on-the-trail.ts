import type { TrekOnTrail } from '../../../lib/live-treks-api'

// Groups start and finish a few times a day, so a slow refresh is enough.
export const ON_THE_TRAIL_POLL_MS = 30_000

// "just started", "45 min", "1 h", "1 h 5 min": how long a group has been out.
export function formatDuration(fromIso: string, now: Date) {
  const minutes = Math.floor(
    (now.valueOf() - new Date(fromIso).valueOf()) / 60_000,
  )
  if (minutes < 1) return 'just started'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}

export type TrailGroups = {
  trail: TrekOnTrail['trail']
  treks: TrekOnTrail[]
}

// The treks under their trail, trails in catalog-name order. Each trail keeps
// the server's order: longest on the trail first.
export function groupByTrail(treks: TrekOnTrail[]): TrailGroups[] {
  const byTrail = new Map<string, TrailGroups>()
  for (const trek of treks) {
    const entry = byTrail.get(trek.trail.id)
    if (entry) entry.treks.push(trek)
    else byTrail.set(trek.trail.id, { trail: trek.trail, treks: [trek] })
  }
  return [...byTrail.values()].sort((a, b) =>
    a.trail.name.localeCompare(b.trail.name),
  )
}

// "Alto Peak · 2 groups", for the label on the map.
export function trailGroupsLabel(name: string, count: number) {
  return `${name} · ${count} ${count === 1 ? 'group' : 'groups'}`
}
