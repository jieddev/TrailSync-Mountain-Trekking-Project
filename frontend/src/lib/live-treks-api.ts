import { requestJson } from './api'

// A group on the trail now: a trek in progress (API_CONTRACT_V1.md §11).
// Guides' positions are not tracked; only when the trek started.
export type TrekOnTrail = {
  bookingId: string
  trail: { id: string; slug: string; name: string }
  guide: { id: string; fullName: string } | null
  trekStartedAt: string | null
  participantCount: number
}

export async function listTreksOnTrail(idToken: string) {
  const { items } = await requestJson<{ items: TrekOnTrail[] }>(
    '/api/v1/coordinator/live-treks',
    { idToken },
    'Could not load the groups on the trail.',
  )
  return items
}
