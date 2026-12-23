import type { Money, Trail, TrailPackage } from '../../../lib/trails-api'
import { bookingCosts } from './booking-form'

export function groupSizeLabel(trailPackage: TrailPackage) {
  return `Up to ${trailPackage.maximumParticipants} members`
}

export function guideCountLabel(trailPackage: TrailPackage) {
  return `${trailPackage.guideCount} ${trailPackage.guideCount === 1 ? 'guide' : 'guides'}`
}

// Each person's share of the total, fees included, when the group is full.
export function fullGroupPricePerPerson(trail: Trail): Money {
  const { price, maximumParticipants } = trail.package
  return {
    amount: Math.ceil(
      bookingCosts(trail, maximumParticipants).total / maximumParticipants,
    ),
    currency: price.currency,
  }
}
