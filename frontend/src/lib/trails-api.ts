import { requestJson } from './api'

export type Money = { amount: number; currency: string }

export type TrailPackage = {
  price: Money
  maximumParticipants: number
  guideCount: number
}

// The InstaPay QR code hikers scan. TrailSync never handles the money.
export type PaymentMethod = {
  provider: 'INSTAPAY'
  // Served by this web app from /public.
  qrImagePath: string
}

export type PaymentRequirement = Money & { downpaymentPercent: number }

// The trail catalog also offers paying the full price up front. Amounts quote
// a one-hiker booking, since the entrance fee depends on group size.
export type TrailPaymentRequirement = PaymentRequirement & {
  fullAmount: number
  method: PaymentMethod
}

// Added to the package price, once per booking except the per-person entrance.
export type TrailFees = {
  garbage: number
  environmental: number
  entrancePerPerson: number
}

export type StarCounts = Record<1 | 2 | 3 | 4 | 5, number>

// Stars from hikers who completed the trail, without names.
// Until a trail has RATINGS_NEEDED ratings the server sends only the counts.
export type TrailRating = {
  // Rounded to one decimal.
  average: number | null
  count: number
  byStars: StarCounts | null
  // 1 is the best rated trail.
  rank: number | null
  // Written reviews the public can read. Missing only from an older API.
  reviewCount?: number
}

// The server's minimum (backend/src/lib/trail-ratings.ts).
export const RATINGS_NEEDED = 3

export type Trail = {
  id: string
  slug: string
  name: string
  description: string | null
  // False while no guide is on duty; the server refuses new bookings then.
  guidesOnDuty: boolean
  // 1 is the most booked trail; null until it has enough bookings to rank.
  popularityRank: number | null
  // Missing only while an API from before ratings is still being replaced: the
  // web app and the API are released separately.
  rating?: TrailRating
  // YYYY-MM-DD: tomorrow in Manila (today if the server allows same-day booking).
  earliestBookingDate: string
  package: TrailPackage
  fees: TrailFees
  paymentRequirement: TrailPaymentRequirement
}

export async function listTrails() {
  const { items } = await requestJson<{ items: Trail[] }>(
    '/api/v1/trails',
    {},
    'Could not load the trails.',
  )
  return items
}

export function getTrail(trailId: string) {
  return requestJson<Trail>(
    `/api/v1/trails/${encodeURIComponent(trailId)}`,
    {},
    'Could not load this trail.',
  )
}
