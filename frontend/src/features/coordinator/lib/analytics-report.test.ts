import { describe, expect, it } from 'vitest'

import type { ReportTrek } from '../../../lib/analytics-api'
import type { Incident } from '../../../lib/incidents-api'
import {
  formatInstant,
  incidentsByTrail,
  isReportId,
  reportFileName,
  reportPath,
  trekMonthRows,
} from './analytics-report'

const range = { from: '2026-09-01', to: '2026-10-20' }

describe('report links', () => {
  it('carries the range in the path and the PDF file name', () => {
    expect(reportPath('completed-treks', range)).toBe(
      '/coordinator/analytics/completed-treks?from=2026-09-01&to=2026-10-20',
    )
    expect(reportFileName('sos-incidents', range)).toBe(
      'TrailSync SOS incidents 2026-09-01 to 2026-10-20',
    )
  })

  it('recognises only known reports', () => {
    expect(isReportId('visitors')).toBe(true)
    expect(isReportId('booked-value')).toBe(false)
    expect(isReportId('toString')).toBe(false)
    expect(isReportId(undefined)).toBe(false)
  })
})

describe('report rows', () => {
  it('totals treks and visitors per month, keeping quiet months', () => {
    const treks = [
      { scheduledDate: '2026-09-05', visitors: 2 },
      { scheduledDate: '2026-09-30', visitors: 5 },
    ] as ReportTrek[]
    expect(trekMonthRows(['2026-09', '2026-10'], treks)).toEqual([
      { month: '2026-09', label: 'Sep 2026', treks: 2, visitors: 7 },
      { month: '2026-10', label: 'Oct 2026', treks: 0, visitors: 0 },
    ])
  })

  it('counts incidents per trail, most first', () => {
    const on = (id: string, name: string) =>
      ({ booking: { trail: { id, name } } }) as Incident
    expect(
      incidentsByTrail([
        on('a', 'Sulfatara'),
        on('b', 'Mt. Malingatong'),
        on('b', 'Mt. Malingatong'),
      ]),
    ).toEqual([
      { id: 'b', name: 'Mt. Malingatong', count: 2 },
      { id: 'a', name: 'Sulfatara', count: 1 },
    ])
  })
})

describe('formatInstant', () => {
  it('uses Manila time and a dash for a missing time', () => {
    expect(formatInstant('2026-10-01T16:30:00Z')).toMatch(
      /^Oct 2, 2026, 12:30\sam$/i,
    )
    expect(formatInstant(null)).toBe('—')
  })
})
