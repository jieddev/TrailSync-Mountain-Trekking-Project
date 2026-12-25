import {
  conditionIconUrl,
  dayAdvice,
  forecastOn,
  windKph,
} from '../../../lib/weather-api'
import { formatDateRange } from '../../booking/lib/booking-form'
import type { WeatherState } from '../lib/use-weather'
import DayWeatherDetails from './DayWeatherDetails'

type DayWeatherCardProps = {
  state: WeatherState
  date: string
  earliestDate: string
  className?: string
}

const UNAVAILABLE = 'Weather isn’t available right now. You can still book.'

function DayWeather({
  state,
  date,
}: Pick<DayWeatherCardProps, 'state' | 'date'>) {
  if (state.status === 'loading') {
    return <p className="mt-2 text-sm text-[#52675e]">Loading the weather…</p>
  }
  if (state.status === 'unavailable') {
    return <p className="mt-2 text-sm text-[#52675e]">{UNAVAILABLE}</p>
  }

  const { weather } = state
  const day = forecastOn(weather, date)
  if (!day) {
    const lastDate = weather.daily.at(-1)?.date
    return (
      <p className="mt-2 text-sm leading-6 text-[#52675e]">
        {lastDate && date > lastDate
          ? 'It’s too early to know the weather for this date. The forecast covers about five days ahead, so check again closer to your trek.'
          : UNAVAILABLE}
      </p>
    )
  }

  const { label, sentence } = dayAdvice(day)
  return (
    <>
      <div className="mt-2 flex items-center gap-3">
        <img
          alt=""
          className="-my-2 size-14 shrink-0"
          src={conditionIconUrl(day.condition)}
        />
        <p className="min-w-0 flex-1 text-lg font-bold text-[#002d20]">
          {label}
        </p>
        <p className="shrink-0 font-semibold text-[#173a2e]">
          {Math.round(day.minTemperatureC)}–{Math.round(day.maxTemperatureC)}°C
        </p>
      </div>
      <p className="mt-2 leading-6 text-[#173a2e]">{sentence}</p>
      <p className="mt-2 text-sm text-[#52675e]">
        Chance of rain {day.rainChancePercent}% · Wind up to{' '}
        {windKph(day.maxWindGustMs ?? day.maxWindSpeedMs)} km/h
      </p>
      <p className="mt-1 text-xs leading-5 text-[#52675e]">
        {weather.location.name}
        {weather.location.provisional && ' (approximate point)'}
        {weather.stale && ' · This may be out of date.'}
      </p>
    </>
  )
}

// The weather on the date a hiker picked, in plain words. Advisory only: it
// never blocks a booking. The live region stays mounted so screen readers
// announce the weather when the date changes.
export default function DayWeatherCard({
  state,
  date,
  earliestDate,
  className = '',
}: DayWeatherCardProps) {
  const day = state.status === 'loaded' ? forecastOn(state.weather, date) : null
  const caution = day !== null && dayAdvice(day).caution

  return (
    <div aria-live="polite">
      {date && date >= earliestDate && (
        <section
          aria-labelledby="day-weather-title"
          className={`rounded-xl border p-4 ${caution ? 'border-[#f0d9a6] bg-[#fdf3dc]' : 'border-[#d5e1da] bg-[#f7faf8]'} ${className}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              className="text-sm font-bold text-[#173a2e]"
              id="day-weather-title"
            >
              Weather on {formatDateRange(date, date)}
            </h3>
            <span className="rounded-full bg-[#e8f1eb] px-3 py-1 text-xs font-bold text-[#006b43]">
              Advisory
            </span>
          </div>
          <DayWeather date={date} state={state} />
        </section>
      )}
      {day && date >= earliestDate && <DayWeatherDetails day={day} />}
    </div>
  )
}
