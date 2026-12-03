import type { TrailPackage } from '../../../lib/trails-api'

export function groupSizeLabel(trailPackage: TrailPackage) {
  return `Up to ${trailPackage.maximumParticipants} members`
}

export function guideCountLabel(trailPackage: TrailPackage) {
  return `${trailPackage.guideCount} ${trailPackage.guideCount === 1 ? 'guide' : 'guides'}`
}
