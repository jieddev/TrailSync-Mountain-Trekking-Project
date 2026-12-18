import type { ReportTrek } from '../../../lib/analytics-api'
import type { Incident, IncidentStatus } from '../../../lib/incidents-api'
import { monthLabel, type DateRange } from './analytics'

// The printable summaries opened from the analytics tiles.
export const reports = {
  visitors: {
    title: 'Visitors',
    description:
      'Hikers who went on a completed trek. Absent participants are not counted as visitors; walk-ins are.',
  },
  'completed-treks': {
    title: 'Completed treks',
    description: 'Treks marked completed, by their scheduled day.',
  },
  'sos-incidents': {
    title: 'SOS incidents',
    description: 'SOS alerts guides raised from the trail.',
  },
}

export type ReportId = keyof typeof reports

export function isReportId(value: string | undefined): value is ReportId {
  return value !== undefined && Object.hasOwn(reports, value)
}

export function reportPath(id: ReportId, range: DateRange) {
  return `/coordinator/analytics/${id}?${new URLSearchParams(range)}`
}

// Browsers suggest the page title as the PDF's file name.
export function reportFileName(id: ReportId, { from, to }: DateRange) {
  return `TrailSync ${reports[id].title} ${from} to ${to}`
}

// Treks and visitors for every month of the range, quiet months included.
export function trekMonthRows(months: string[], treks: ReportTrek[]) {
  return months.map((month) => {
    const inMonth = treks.filter((trek) =>
      trek.scheduledDate.startsWith(`${month}-`),
    )
    return {
      month,
      label: monthLabel(month),
      treks: inMonth.length,
      visitors: sumOf(inMonth, (trek) => trek.visitors),
    }
  })
}

export function sumOf<T>(items: T[], value: (item: T) => number) {
  return items.reduce((sum, item) => sum + value(item), 0)
}

// SOS alerts per trail, most first.
export function incidentsByTrail(incidents: Incident[]) {
  const rows = new Map<string, { id: string; name: string; count: number }>()
  for (const { booking } of incidents) {
    const row = rows.get(booking.trail.id) ?? { ...booking.trail, count: 0 }
    rows.set(booking.trail.id, { ...row, count: row.count + 1 })
  }
  return [...rows.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  )
}

export const incidentStatusLabels: Record<IncidentStatus, string> = {
  OPEN: 'Not acknowledged',
  ACKNOWLEDGED: 'Acknowledged',
  RESOLVED: 'Resolved',
}

const dateTime = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

// An instant in Manila time, or "—" when it was never recorded.
export function formatInstant(iso: string | null) {
  return iso ? dateTime.format(new Date(iso)) : '—'
}
