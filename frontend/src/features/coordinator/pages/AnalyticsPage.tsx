import { useEffect, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { useAuth } from '../../../app/AuthContext'
import {
  getCoordinatorAnalytics,
  type CoordinatorAnalytics,
} from '../../../lib/analytics-api'
import PageHeader from '../../booking/components/PageHeader'
import StatusCard from '../../booking/components/StatusCard'
import { manilaTodayIso } from '../../booking/lib/booking-form'
import {
  analyticsPages,
  bookedValueRows,
  bookingStatusOrder,
  formatMinutes,
  formatPeso,
  pageFromParams,
  pageOf,
  presetRange,
  rangeFromParams,
  rangePresets,
  rangeProblem,
  singleSeriesColor,
  trailColor,
  visitorRows,
  type DateRange,
  type RangePreset,
} from '../lib/analytics'
import { reportPath, type ReportId } from '../lib/analytics-report'
import {
  cardClass,
  linkButtonClass,
  secondaryButtonClass,
  tableCellClass as tableCell,
  tableHeadClass as tableHead,
} from '../lib/ui'

// The result for one range; anything else on screen is still loading.
type LoadResult = { key: string } & (
  { status: 'error' } | { status: 'loaded'; analytics: CoordinatorAnalytics }
)

const rangeKey = ({ from, to }: DateRange) => `${from}/${to}`

// Recessive axes and grid; text stays in the page's ink colours.
const axisTick = { fill: '#52675e', fontSize: 12 }
const gridStroke = '#e7ece8'
const tooltipStyle = {
  borderRadius: 12,
  border: '1px solid #d5e1da',
  fontSize: 13,
  color: '#173a2e',
}
const cursorFill = { fill: '#f3f6f2' }

// Charts take the height left on the screen, so a page needs no scrolling.
const chartHeight = 'h-[clamp(12rem,calc(100dvh-25rem),24rem)]'

const guidesPerPage = 6

const inputClass =
  'rounded-lg border border-[#d5e1da] bg-white px-3 py-2 text-sm text-[#173a2e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]'

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className={`${cardClass} min-w-0`}>
      <h2 className="text-lg font-bold text-[#173a2e]" id={id}>
        {title}
      </h2>
      {description && (
        <p className="mt-1 text-sm text-[#52675e]">{description}</p>
      )}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function StatTile({
  label,
  value,
  detail,
  tag,
  to,
}: {
  label: string
  value: string | number
  detail?: string
  tag?: string
  // Opens the printable summary behind the figure.
  to?: string
}) {
  const content = (
    <>
      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#173a2e]">
        {label}
        {tag && (
          <span className="rounded-full bg-[#fff8e3] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#7a5300]">
            {tag}
          </span>
        )}
      </p>
      <p className="mt-2 font-serif text-4xl font-bold leading-none text-[#002d20]">
        {value}
      </p>
      {detail && <p className="mt-2 text-sm text-[#52675e]">{detail}</p>}
    </>
  )
  const tileClass = 'rounded-2xl border border-[#d5e1da] bg-white p-5'
  if (!to) return <li className={tileClass}>{content}</li>
  return (
    <li className="grid">
      <Link
        className={`${tileClass} flex flex-col hover:border-[#477a69] hover:bg-[#f7f9f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]`}
        to={to}
      >
        {content}
        <span className="mt-auto pt-3 text-sm font-bold text-[#007e4f]">
          View summary <span aria-hidden="true">→</span>
        </span>
      </Link>
    </li>
  )
}

function Pagination({
  page,
  onChange,
}: {
  page: number
  onChange: (page: number) => void
}) {
  const stepClass = `${secondaryButtonClass} disabled:cursor-not-allowed`
  return (
    <nav
      aria-label="Analytics pages"
      className="flex flex-wrap items-center gap-2"
    >
      <button
        className={stepClass}
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
        type="button"
      >
        Previous
      </button>
      {analyticsPages.map((title, index) => {
        const number = index + 1
        const current = number === page
        return (
          <button
            aria-current={current ? 'page' : undefined}
            aria-label={`Page ${number}: ${title}`}
            className={`h-10 w-10 rounded-lg border text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] ${
              current
                ? 'border-[#477a69] bg-[#477a69] text-white'
                : 'border-[#d5e1da] bg-white text-[#173a2e] hover:bg-[#f3f6f2]'
            }`}
            key={title}
            onClick={() => onChange(number)}
            title={title}
            type="button"
          >
            {number}
          </button>
        )
      })}
      <button
        className={stepClass}
        disabled={page === analyticsPages.length}
        onClick={() => onChange(page + 1)}
        type="button"
      >
        Next
      </button>
    </nav>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl bg-[#f7f9f6] px-4 py-6 text-center text-sm text-[#52675e]">
      {children}
    </p>
  )
}

function RangePicker({
  range,
  onChange,
}: {
  range: DateRange
  onChange: (range: DateRange) => void
}) {
  const [draft, setDraft] = useState(range)
  const today = manilaTodayIso()
  const problem = rangeProblem(draft)

  return (
    <div className="mb-6 flex flex-wrap items-end gap-3">
      <div
        aria-label="Date range presets"
        className="flex flex-wrap gap-2"
        role="group"
      >
        {rangePresets.map((preset) => {
          const value = presetRange(preset.id as RangePreset, today)
          const active = value.from === range.from && value.to === range.to
          return (
            <button
              aria-pressed={active}
              className={`rounded-full border px-3 py-1.5 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] ${
                active
                  ? 'border-[#477a69] bg-[#477a69] text-white'
                  : 'border-[#d5e1da] bg-white text-[#173a2e] hover:bg-[#f3f6f2]'
              }`}
              key={preset.id}
              onClick={() => onChange(value)}
              type="button"
            >
              {preset.label}
            </button>
          )
        })}
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (!problem) onChange(draft)
        }}
      >
        <label className="grid gap-1 text-xs font-bold text-[#52675e]">
          From
          <input
            className={inputClass}
            max={today}
            onChange={(event) =>
              setDraft({ ...draft, from: event.target.value })
            }
            type="date"
            value={draft.from}
          />
        </label>
        <label className="grid gap-1 text-xs font-bold text-[#52675e]">
          To
          <input
            className={inputClass}
            onChange={(event) => setDraft({ ...draft, to: event.target.value })}
            type="date"
            value={draft.to}
          />
        </label>
        <button
          className="rounded-lg border border-[#d5e1da] bg-white px-4 py-2 text-sm font-bold text-[#173a2e] hover:bg-[#f3f6f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] disabled:opacity-60"
          disabled={Boolean(problem)}
          type="submit"
        >
          Apply
        </button>
      </form>
      {problem && (
        <p
          className="w-full text-sm font-semibold text-[#7a5300]"
          role="status"
        >
          {problem}
        </p>
      )}
    </div>
  )
}

function VisitorsChart({ analytics }: { analytics: CoordinatorAnalytics }) {
  if (analytics.visitors.total === 0) {
    return <Empty>No completed treks in this range yet.</Empty>
  }
  const lastTrail = analytics.trails.length - 1
  return (
    <div className={chartHeight}>
      <ResponsiveContainer>
        <BarChart data={visitorRows(analytics)} margin={{ top: 8, right: 8 }}>
          <CartesianGrid stroke={gridStroke} vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="label"
            tick={axisTick}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tick={axisTick}
            tickLine={false}
            width={32}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={cursorFill} />
          <Legend
            // Names in dark text; the square beside each carries the colour.
            formatter={(name) => <span className="text-[#173a2e]">{name}</span>}
            iconType="square"
            wrapperStyle={{ fontSize: 13, color: '#173a2e' }}
          />
          {analytics.trails.map((trail, index) => (
            <Bar
              dataKey={trail.id}
              fill={trailColor(index)}
              key={trail.id}
              maxBarSize={36}
              name={trail.name}
              // Only the top segment gets rounded ends.
              radius={index === lastTrail ? [4, 4, 0, 0] : 0}
              stackId="visitors"
              stroke="#ffffff"
              strokeWidth={2}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function GuidesChart({ analytics }: { analytics: CoordinatorAnalytics }) {
  const [requestedPage, setRequestedPage] = useState(1)
  const { guides } = analytics
  if (guides.length === 0) return <Empty>No guide accounts yet.</Empty>
  const { items, page, pageCount, first, last } = pageOf(
    guides,
    requestedPage,
    guidesPerPage,
  )
  // Guides come most treks first. Every page keeps the same scale, so bars
  // stay comparable.
  const mostTreks = Math.max(1, guides[0].completedTreks)
  return (
    <>
      <div style={{ height: Math.max(120, items.length * 32 + 32) }}>
        <ResponsiveContainer>
          <BarChart
            data={items}
            layout="vertical"
            margin={{ top: 0, right: 32, left: 8 }}
          >
            <CartesianGrid horizontal={false} stroke={gridStroke} />
            <XAxis
              allowDecimals={false}
              axisLine={false}
              domain={[0, mostTreks]}
              tick={axisTick}
              tickLine={false}
              type="number"
            />
            <YAxis
              axisLine={false}
              dataKey="fullName"
              tick={axisTick}
              tickLine={false}
              type="category"
              width={120}
            />
            <Tooltip contentStyle={tooltipStyle} cursor={cursorFill} />
            <Bar
              dataKey="completedTreks"
              fill={singleSeriesColor}
              maxBarSize={20}
              name="Completed treks"
              radius={[0, 4, 4, 0]}
            >
              <LabelList
                dataKey="completedTreks"
                fill="#173a2e"
                fontSize={12}
                position="right"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {pageCount > 1 && (
        <nav
          aria-label="Guide list pages"
          className="mt-2 flex items-center justify-end gap-3 text-sm text-[#52675e]"
        >
          <span role="status">
            Guides {first}–{last} of {guides.length}
          </span>
          <button
            className={`${linkButtonClass} disabled:cursor-not-allowed disabled:opacity-60`}
            disabled={page === 1}
            onClick={() => setRequestedPage(page - 1)}
            type="button"
          >
            Previous guides
          </button>
          <button
            className={`${linkButtonClass} disabled:cursor-not-allowed disabled:opacity-60`}
            disabled={page === pageCount}
            onClick={() => setRequestedPage(page + 1)}
            type="button"
          >
            More guides
          </button>
        </nav>
      )}
    </>
  )
}

function BookedValueChart({ analytics }: { analytics: CoordinatorAnalytics }) {
  if (analytics.bookedValue.total === 0) {
    return <Empty>No completed treks in this range yet.</Empty>
  }
  return (
    <div className={chartHeight}>
      <ResponsiveContainer>
        <BarChart
          data={bookedValueRows(analytics)}
          margin={{ top: 8, right: 8 }}
        >
          <CartesianGrid stroke={gridStroke} vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="label"
            tick={axisTick}
            tickLine={false}
          />
          <YAxis
            axisLine={false}
            tick={axisTick}
            tickFormatter={(value: number) => formatPeso(value)}
            tickLine={false}
            width={72}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={cursorFill}
            formatter={(value) => formatPeso(Number(value))}
          />
          <Bar
            dataKey="amount"
            fill={singleSeriesColor}
            maxBarSize={36}
            name="Booked value"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

const numberCell = `${tableCell} text-right tabular-nums`

function TrailTable({ analytics }: { analytics: CoordinatorAnalytics }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-sm">
        <thead>
          <tr>
            <th className={tableHead}>Trail</th>
            <th className={`${tableHead} text-right`}>Completed treks</th>
            <th className={`${tableHead} text-right`}>Visitors</th>
            <th className={`${tableHead} text-right`}>Avg. group size</th>
          </tr>
        </thead>
        <tbody>
          {analytics.trails.map((trail, index) => (
            <tr key={trail.id}>
              <td className={tableCell}>
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0 rounded-sm"
                    style={{ backgroundColor: trailColor(index) }}
                  />
                  {trail.name}
                </span>
              </td>
              <td className={numberCell}>{trail.completedTreks}</td>
              <td className={numberCell}>{trail.visitors}</td>
              <td className={numberCell}>{trail.averageGroupSize ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function StatusCounts({ analytics }: { analytics: CoordinatorAnalytics }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-6">
      {bookingStatusOrder.map(({ status, label }) => (
        <div className="flex flex-col justify-between gap-1" key={status}>
          <dt className="text-sm text-[#52675e]">{label}</dt>
          <dd className="text-2xl font-bold leading-none tabular-nums text-[#173a2e]">
            {analytics.bookingsByStatus[status] ?? 0}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function SafetySummary({ analytics }: { analytics: CoordinatorAnalytics }) {
  const { safety } = analytics
  const rows: [string, string | number][] = [
    ['SOS incidents', safety.incidents],
    ['Not yet resolved', safety.openIncidents],
    [
      'Median time to acknowledge',
      formatMinutes(safety.medianMinutesToAcknowledge),
    ],
    ['Median time to resolve', formatMinutes(safety.medianMinutesToResolve)],
  ]
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <table className="w-full text-sm">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <td className={tableCell}>{label}</td>
              <td className={numberCell}>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className={tableHead}>Trail</th>
            <th className={`${tableHead} text-right`}>Days closed</th>
          </tr>
        </thead>
        <tbody>
          {safety.closureDaysByTrail.map((trail) => (
            <tr key={trail.trailId}>
              <td className={tableCell}>{trail.name}</td>
              <td className={numberCell}>{trail.days}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const ratingStars = [5, 4, 3, 2, 1] as const

const averageStars = (average: number | null) => average?.toFixed(1) ?? '—'

function RatingsTable({ analytics }: { analytics: CoordinatorAnalytics }) {
  const { ratings } = analytics
  if (!ratings) return <Empty>Ratings aren’t available yet.</Empty>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr>
            <th className={tableHead}>Trail</th>
            <th className={`${tableHead} text-right`}>Average</th>
            <th className={`${tableHead} text-right`}>Ratings</th>
            {ratingStars.map((stars) => (
              <th className={`${tableHead} text-right`} key={stars}>
                {stars}★
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ratings.byTrail.map((trail) => (
            <tr key={trail.trailId}>
              <td className={tableCell}>{trail.name}</td>
              <td className={numberCell}>{averageStars(trail.average)}</td>
              <td className={numberCell}>{trail.count}</td>
              {ratingStars.map((stars) => (
                <td className={numberCell} key={stars}>
                  {trail.byStars[stars]}
                </td>
              ))}
            </tr>
          ))}
          <tr className="font-bold">
            <td className={tableCell}>All trails</td>
            <td className={numberCell}>{averageStars(ratings.average)}</td>
            <td className={numberCell}>{ratings.total}</td>
            <td className={tableCell} colSpan={ratingStars.length} />
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export default function AnalyticsPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const range = rangeFromParams(searchParams, manilaTodayIso())
  const { from, to } = range
  const page = pageFromParams(searchParams)
  const [result, setResult] = useState<LoadResult | null>(null)
  const key = rangeKey(range)
  const state = result?.key === key ? result : { status: 'loading' as const }

  useEffect(() => {
    let isCurrent = true
    user!
      .getIdToken()
      .then((idToken) => getCoordinatorAnalytics(idToken, { from, to }))
      .then((analytics) => {
        if (isCurrent) setResult({ key, status: 'loaded', analytics })
      })
      .catch(() => {
        if (isCurrent) setResult({ key, status: 'error' })
      })
    return () => {
      isCurrent = false
    }
  }, [user, from, to, key])

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6">
        <PageHeader eyebrow="Reports" title="Analytics" />
        <div className="mb-6">
          <Pagination
            onChange={(next) =>
              setSearchParams({ from, to, page: String(next) })
            }
            page={page}
          />
        </div>
      </div>

      {/* Keyed so a preset resets the date inputs. */}
      <RangePicker
        key={key}
        onChange={(next) =>
          setSearchParams({ ...next, page: String(page) }, { replace: true })
        }
        range={range}
      />

      {state.status === 'loading' && (
        <StatusCard role="status">Loading analytics…</StatusCard>
      )}
      {state.status === 'error' && (
        <StatusCard title="Analytics couldn’t load">
          We couldn’t load analytics for this range. Please try again later.
        </StatusCard>
      )}
      {state.status === 'loaded' && (
        <AnalyticsBody analytics={state.analytics} page={page} />
      )}
    </>
  )
}

function AnalyticsBody({
  analytics,
  page,
}: {
  analytics: CoordinatorAnalytics
  page: number
}) {
  // In the order of analyticsPages.
  const pages = [
    OverviewPage,
    VisitorsPage,
    GuidesPage,
    SafetyPage,
    BookedValuePage,
    RatingsPage,
  ]
  const Page = pages[page - 1]
  return <Page analytics={analytics} />
}

type PageProps = { analytics: CoordinatorAnalytics }

function OverviewPage({ analytics }: PageProps) {
  const summary = (id: ReportId) => reportPath(id, analytics.range)
  return (
    <div className="grid gap-4">
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          detail={`${analytics.visitors.walkIns} added as walk-ins`}
          label="Visitors"
          to={summary('visitors')}
          value={analytics.visitors.total}
        />
        <StatTile
          label="Completed treks"
          to={summary('completed-treks')}
          value={analytics.completedTreks}
        />
        <StatTile
          detail={`${analytics.safety.openIncidents} not yet resolved`}
          label="SOS incidents"
          to={summary('sos-incidents')}
          value={analytics.safety.incidents}
        />
        <StatTile
          detail="Package prices of completed treks"
          label="Booked value"
          value={formatPeso(analytics.bookedValue.total)}
        />
      </ul>
      <Section
        description="Bookings scheduled in this range, by their current status."
        id="status-title"
        title="Bookings by status"
      >
        <StatusCounts analytics={analytics} />
      </Section>
    </div>
  )
}

function VisitorsPage({ analytics }: PageProps) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Section
        description="Hikers on completed treks, by scheduled month. Walk-ins count; absent participants don’t."
        id="visitors-title"
        title="Visitors per month"
      >
        <VisitorsChart analytics={analytics} />
      </Section>
      <Section id="trails-title" title="Trail usage">
        <TrailTable analytics={analytics} />
      </Section>
    </div>
  )
}

function GuidesPage({ analytics }: PageProps) {
  return (
    <Section
      description="Completed treks per guide. Under FIFO dispatch, these should stay close for guides who are on duty equally often."
      id="guides-title"
      title="Guide activity"
    >
      <GuidesChart analytics={analytics} />
    </Section>
  )
}

function SafetyPage({ analytics }: PageProps) {
  return (
    <Section
      description="SOS alerts raised in this range, and days each trail was closed by a coordinator."
      id="safety-title"
      title="Safety"
    >
      <SafetySummary analytics={analytics} />
    </Section>
  )
}

function BookedValuePage({ analytics }: PageProps) {
  return (
    <Section
      description="Package prices of completed treks. This is what was booked, not money received."
      id="value-title"
      title="Booked value per month"
    >
      <BookedValueChart analytics={analytics} />
    </Section>
  )
}

function RatingsPage({ analytics }: PageProps) {
  return (
    <Section
      description="Stars from hikers who completed each trail, counted on the day they last changed. When a hiker changes a rating, it moves to that day, so earlier figures can change."
      id="ratings-title"
      title="Trail ratings"
    >
      <RatingsTable analytics={analytics} />
    </Section>
  )
}
