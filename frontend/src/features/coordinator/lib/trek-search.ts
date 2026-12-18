import type { Booking } from '../../../lib/bookings-api'

const normalize = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '')

// Treks whose number contains the query. Case, spaces and dashes are ignored,
// so "trk 2026 0012" and "0012" both find TRK-2026-0012.
export function searchByTrekNumber<T extends Pick<Booking, 'trekNumber'>>(
  bookings: T[],
  query: string,
) {
  const wanted = normalize(query)
  if (!wanted) return bookings
  return bookings.filter(
    ({ trekNumber }) => trekNumber && normalize(trekNumber).includes(wanted),
  )
}
