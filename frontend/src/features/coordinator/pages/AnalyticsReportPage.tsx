import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'

import { useAuth } from '../../../app/AuthContext'
import { useProfile } from '../../../app/ProfileContext'
import {
  getCoordinatorAnalytics,
  getReportIncidents,
  getReportTreks,
  type CoordinatorAnalytics,
  type ReportTrek,
} from '../../../lib/analytics-api'
import type { Incident } from '../../../lib/incidents-api'
import PageHeader from '../../booking/components/PageHeader'
import StatusCard from '../../booking/components/StatusCard'
import {
  formatDateRange,
  formatSchedule,
  manilaTodayIso,
} from '../../booking/lib/booking-form'
import { formatMinutes, monthLabel, rangeFromParams } from '../lib/analytics'
import {
  formatInstant,
  incidentsByTrail,
  incidentStatusLabels,
  isReportId,
  reportFileName,
  reports,
  sumOf,
  trekMonthRows,
  type ReportId,
} from '../lib/analytics-report'
import {
  backLinkClass,
  cardClass,
  primaryButtonClass,
  tableCellClass,
  tableHeadClass,
} from '../lib/ui'

// Treks for the visitor and trek reports, incidents for the SOS report.
type ReportData = {
  analytics: CoordinatorAnalytics
  treks: ReportTrek[]
  incidents: Incident[]
}

// The result for one report and range; anything else on screen is loading.
type LoadResult = { key: string } & (
  { status: 'error' } | { status: 'loaded'; data: ReportData; loadedAt: string }
)

type Column = { label: string; numeric?: boolean }
type Row = { key: string; cells: ReactNode[] }

// Header rows repeat on every printed page and rows never split across pages.
function ReportTable({
  title,
  columns,
  rows,
  total,
  empty,
}: {
  title: string
  columns: Column[]
  rows: Row[]
  total?: ReactNode[]
  empty: string
}) {
  const align = (index: number) =>
    columns[index].numeric ? ' text-right tabular-nums' : ''
  return (
    <section
      className={`${cardClass} min-w-0 print:rounded-none print:border-0 print:p-0`}
    >
      <h2 className="text-lg font-bold text-[#173a2e] print:break-after-avoid">
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-[#52675e]">{empty}</p>
      ) : (
        <div className="mt-3 overflow-x-auto print:overflow-visible">
          <table className="w-full text-sm print:text-xs">
            <thead>
              <tr>
                {columns.map((column, index) => (
                  <th
                    className={`${tableHeadClass}${align(index)}`}
                    key={column.label}
                    scope="col"
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr className="break-inside-avoid align-top" key={row.key}>
                  {row.cells.map((cell, index) => (
                    <td
                      className={`${tableCellClass}${align(index)}`}
                      key={columns[index].label}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
              {/* In the body, because a tfoot would repeat on every page. */}
              {total && (
                <tr className="break-inside-avoid font-bold">
                  {total.map((cell, index) => (
                    <td
                      className={`${tableCellClass}${align(index)}`}
                      key={columns[index].label}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Figures({ items }: { items: [string, string | number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div
          className="flex flex-col justify-between rounded-2xl border border-[#d5e1da] bg-white p-4"
          key={label}
        >
          <dt className="text-sm font-bold text-[#173a2e]">{label}</dt>
          <dd className="mt-2 font-serif text-3xl font-bold leading-none text-[#002d20]">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

// Wide enough to keep a date on one line, with its time on the next.
function Instant({ iso }: { iso: string | null }) {
  return (
    <span className="block min-w-24 print:min-w-20">{formatInstant(iso)}</span>
  )
}

const noTreks = 'No completed treks in this range.'

function VisitorsReport({ analytics, treks }: ReportData) {
  const { trails, visitors } = analytics
  return (
    <>
      <Figures
        items={[
          ['Visitors', visitors.total],
          ['Booked', visitors.total - visitors.walkIns],
          ['Walk-ins', visitors.walkIns],
          ['Absent (not counted)', sumOf(treks, (trek) => trek.absent)],
        ]}
      />
      <ReportTable
        columns={[
          { label: 'Month' },
          ...trails.map((trail) => ({ label: trail.name, numeric: true })),
          { label: 'Total', numeric: true },
        ]}
        empty={noTreks}
        rows={visitors.byMonth.map(({ month, byTrail }) => ({
          key: month,
          cells: [
            monthLabel(month),
            ...trails.map((trail) => byTrail[trail.id] ?? 0),
            sumOf(trails, (trail) => byTrail[trail.id] ?? 0),
          ],
        }))}
        title="Visitors by month and trail"
        total={[
          'Total',
          ...trails.map((trail) => trail.visitors),
          visitors.total,
        ]}
      />
      <ReportTable
        columns={[
          { label: 'Scheduled' },
          { label: 'Trail' },
          { label: 'Booked', numeric: true },
          { label: 'Walk-ins', numeric: true },
          { label: 'Absent', numeric: true },
          { label: 'Visitors', numeric: true },
        ]}
        empty={noTreks}
        rows={treks.map((trek) => ({
          key: trek.id,
          cells: [
            formatSchedule(trek.scheduledDate, trek.scheduledTime),
            trek.trail.name,
            trek.visitors - trek.walkIns,
            trek.walkIns,
            trek.absent,
            trek.visitors,
          ],
        }))}
        title="Visitors by trek"
      />
    </>
  )
}

function CompletedTreksReport({ analytics, treks }: ReportData) {
  const { trails, guides, visitors, completedTreks } = analytics
  const average = completedTreks
    ? Math.round((visitors.total / completedTreks) * 10) / 10
    : '—'
  return (
    <>
      <Figures
        items={[
          ['Completed treks', completedTreks],
          ['Visitors', visitors.total],
          ['Avg. group size', average],
          [
            'Guides with a trek',
            guides.filter((guide) => guide.completedTreks > 0).length,
          ],
        ]}
      />
      <ReportTable
        columns={[
          { label: 'Month' },
          { label: 'Completed treks', numeric: true },
          { label: 'Visitors', numeric: true },
        ]}
        empty={noTreks}
        rows={trekMonthRows(analytics.months, treks).map((row) => ({
          key: row.month,
          cells: [row.label, row.treks, row.visitors],
        }))}
        title="By month"
        total={['Total', completedTreks, visitors.total]}
      />
      <ReportTable
        columns={[
          { label: 'Trail' },
          { label: 'Completed treks', numeric: true },
          { label: 'Visitors', numeric: true },
          { label: 'Avg. group size', numeric: true },
        ]}
        empty="No trails yet."
        rows={trails.map((trail) => ({
          key: trail.id,
          cells: [
            trail.name,
            trail.completedTreks,
            trail.visitors,
            trail.averageGroupSize ?? '—',
          ],
        }))}
        title="By trail"
      />
      <ReportTable
        columns={[
          { label: 'Guide' },
          { label: 'Completed treks', numeric: true },
        ]}
        empty="No guide accounts yet."
        rows={guides.map((guide) => ({
          key: guide.id,
          cells: [guide.fullName, guide.completedTreks],
        }))}
        title="By guide"
      />
      <ReportTable
        columns={[
          { label: 'Scheduled' },
          { label: 'Trail' },
          { label: 'Guide' },
          { label: 'Visitors', numeric: true },
          { label: 'Started' },
          { label: 'Completed' },
        ]}
        empty={noTreks}
        rows={treks.map((trek) => ({
          key: trek.id,
          cells: [
            formatSchedule(trek.scheduledDate, trek.scheduledTime),
            trek.trail.name,
            trek.guide?.fullName ?? '—',
            trek.visitors,
            <Instant iso={trek.trekStartedAt} />,
            <Instant iso={trek.completedAt} />,
          ],
        }))}
        title="All completed treks"
      />
    </>
  )
}

function IncidentsReport({ analytics, incidents }: ReportData) {
  const { safety } = analytics
  return (
    <>
      <Figures
        items={[
          ['SOS incidents', safety.incidents],
          ['Not yet resolved', safety.openIncidents],
          [
            'Median time to acknowledge',
            formatMinutes(safety.medianMinutesToAcknowledge),
          ],
          [
            'Median time to resolve',
            formatMinutes(safety.medianMinutesToResolve),
          ],
        ]}
      />
      <ReportTable
        columns={[
          { label: 'Trail' },
          { label: 'SOS incidents', numeric: true },
        ]}
        empty="No SOS incidents in this range."
        rows={incidentsByTrail(incidents).map((trail) => ({
          key: trail.id,
          cells: [trail.name, trail.count],
        }))}
        title="By trail"
      />
      <ReportTable
        columns={[
          { label: 'SOS sent' },
          { label: 'Trail and guide' },
          { label: 'Status' },
          { label: 'Acknowledged' },
          { label: 'Resolved' },
          { label: 'Notes' },
        ]}
        empty="No SOS incidents in this range."
        rows={incidents.map((incident) => ({
          key: incident.id,
          cells: [
            <Instant iso={incident.createdAt} />,
            <>
              {incident.booking.trail.name}
              <span className="block text-[#52675e]">
                {incident.guide.fullName}
              </span>
            </>,
            incidentStatusLabels[incident.status],
            <Instant iso={incident.acknowledgedAt} />,
            <Instant iso={incident.resolvedAt} />,
            <div className="min-w-40 wrap-anywhere print:min-w-0">
              {incident.note && <p>Guide: {incident.note}</p>}
              {incident.resolutionNote && (
                <p>Resolution: {incident.resolutionNote}</p>
              )}
              {!incident.note && !incident.resolutionNote && '—'}
            </div>,
          ],
        }))}
        title="All SOS incidents"
      />
    </>
  )
}

const reportBodies: Record<ReportId, (data: ReportData) => ReactNode> = {
  visitors: VisitorsReport,
  'completed-treks': CompletedTreksReport,
  'sos-incidents': IncidentsReport,
}

async function loadReport(
  idToken: string,
  id: ReportId,
  range: { from: string; to: string },
): Promise<ReportData> {
  const isSos = id === 'sos-incidents'
  const [analytics, treks, incidents] = await Promise.all([
    getCoordinatorAnalytics(idToken, range),
    isSos ? [] : getReportTreks(idToken, range),
    isSos ? getReportIncidents(idToken, range) : [],
  ])
  return { analytics, treks, incidents }
}

export default function AnalyticsReportPage() {
  const { reportId } = useParams()
  if (!isReportId(reportId))
    return <Navigate replace to="/coordinator/analytics" />
  return <Report id={reportId} />
}

function Report({ id }: { id: ReportId }) {
  const { user } = useAuth()
  const profile = useProfile()
  const [searchParams] = useSearchParams()
  const { from, to } = rangeFromParams(searchParams, manilaTodayIso())
  const [result, setResult] = useState<LoadResult | null>(null)
  const key = `${id}/${from}/${to}`
  const state = result?.key === key ? result : { status: 'loading' as const }
  const Body = reportBodies[id]

  useEffect(() => {
    let isCurrent = true
    user!
      .getIdToken()
      .then((idToken) => loadReport(idToken, id, { from, to }))
      .then((data) => {
        if (isCurrent)
          setResult({
            key,
            status: 'loaded',
            data,
            loadedAt: new Date().toISOString(),
          })
      })
      .catch(() => {
        if (isCurrent) setResult({ key, status: 'error' })
      })
    return () => {
      isCurrent = false
    }
  }, [user, id, from, to, key])

  useEffect(() => {
    const previous = document.title
    document.title = reportFileName(id, { from, to })
    return () => {
      document.title = previous
    }
  }, [id, from, to])

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          className={backLinkClass}
          to={`/coordinator/analytics?${new URLSearchParams({ from, to })}`}
        >
          ← Back to analytics
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-[#52675e]" id="print-hint">
            For a PDF, choose “Save as PDF” as the printer.
          </p>
          <button
            aria-describedby="print-hint"
            className={primaryButtonClass}
            disabled={state.status !== 'loaded'}
            onClick={() => window.print()}
            type="button"
          >
            Print / Save as PDF
          </button>
        </div>
      </div>

      <PageHeader
        eyebrow="TrailSync · Barangay Cabintan, Ormoc City"
        title={`${reports[id].title} summary`}
      >
        <p className="font-bold text-[#173a2e]">{formatDateRange(from, to)}</p>
        <p>{reports[id].description}</p>
        {state.status === 'loaded' && (
          <p className="text-sm">
            Generated {formatInstant(state.loadedAt)}
            {profile.status === 'loaded' && ` by ${profile.profile.fullName}`}
          </p>
        )}
      </PageHeader>

      {state.status === 'loading' && (
        <StatusCard role="status">Loading summary…</StatusCard>
      )}
      {state.status === 'error' && (
        <StatusCard title="Summary couldn’t load">
          We couldn’t load this summary. Please try again later.
        </StatusCard>
      )}
      {state.status === 'loaded' && (
        <div className="grid gap-6 print:block print:space-y-6">
          <Body {...state.data} />
        </div>
      )}
    </>
  )
}
