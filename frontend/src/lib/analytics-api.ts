import { requestJson } from './api'
import type { BookingStatus } from './bookings-api'
import type { Incident } from './incidents-api'
import type { StarCounts } from './trails-api'

// GET /api/v1/coordinator/analytics (API_CONTRACT_V1.md §13). Dates are
// Asia/Manila calendar dates; months are "YYYY-MM".
export type CoordinatorAnalytics = {
  range: { from: string; to: string }
  months: string[]
  trails: {
    id: string
    name: string
    completedTreks: number
    visitors: number
    averageGroupSize: number | null
  }[]
  visitors: {
    total: number
    walkIns: number
    byMonth: { month: string; byTrail: Record<string, number> }[]
  }
  completedTreks: number
  bookingsByStatus: Partial<Record<BookingStatus, number>>
  guides: { id: string; fullName: string; completedTreks: number }[]
  safety: {
    incidents: number
    openIncidents: number
    medianMinutesToAcknowledge: number | null
    medianMinutesToResolve: number | null
    closureDaysByTrail: { trailId: string; name: string; days: number }[]
  }
  // Ratings last changed in the range. Missing only while an API from before
  // ratings is still being replaced.
  ratings?: {
    total: number
    average: number | null
    byTrail: {
      trailId: string
      name: string
      average: number | null
      count: number
      byStars: StarCounts
    }[]
  }
  bookedValue: {
    total: number
    byMonth: { month: string; amount: number }[]
  }
}

export function getCoordinatorAnalytics(
  idToken: string,
  range: { from: string; to: string },
) {
  const params = new URLSearchParams(range)
  return requestJson<CoordinatorAnalytics>(
    `/api/v1/coordinator/analytics?${params}`,
    { idToken },
    'Could not load analytics.',
  )
}

// One completed trek in a report: head counts only, no hiker details.
// Visitors are the people who went, walk-ins included.
export type ReportTrek = {
  id: string
  scheduledDate: string
  scheduledTime: string
  trail: { id: string; name: string }
  guide: { id: string; fullName: string } | null
  visitors: number
  walkIns: number
  absent: number
  trekStartedAt: string | null
  completedAt: string | null
}

// Completed treks scheduled in the range, earliest first.
export async function getReportTreks(
  idToken: string,
  range: { from: string; to: string },
) {
  const { items } = await requestJson<{ items: ReportTrek[] }>(
    `/api/v1/coordinator/analytics/treks?${new URLSearchParams(range)}`,
    { idToken },
    'Could not load the trek report.',
  )
  return items
}

// Every SOS raised in the range, earliest first.
export async function getReportIncidents(
  idToken: string,
  range: { from: string; to: string },
) {
  const { items } = await requestJson<{ items: Incident[] }>(
    `/api/v1/coordinator/analytics/incidents?${new URLSearchParams(range)}`,
    { idToken },
    'Could not load the incident report.',
  )
  return items
}
