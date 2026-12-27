import {
  conditionIconUrl,
  dayAdvice,
  windKph,
  type DailyWeather,
} from '../../../lib/weather-api'
import { dayLabel } from '../lib/day-label'
import type { WeatherState } from '../lib/use-weather'

function ForecastDayCard({ day }: { day: DailyWeather }) {
  const { label, sentence, caution } = dayAdvice(day)
  return (
    <li
      className={`rounded-xl border p-4 ${caution ? 'border-[#f0d9a6] bg-[#fdf3dc]' : 'border-[#d5e1da] bg-[#f7faf8]'}`}
    >
      <p className="text-sm font-bold text-[#173a2e]">{dayLabel(day.date)}</p>
      <img
        alt=""
        className="-ml-2 size-14"
        src={conditionIconUrl(day.condition)}
      />
      <p className="font-bold text-[#002d20]">{label}</p>
      <p className="text-sm font-semibold text-[#173a2e]">
        {Math.round(day.minTemperatureC)}–{Math.round(day.maxTemperatureC)}°C
      </p>
      <p className="mt-2 text-sm leading-5 text-[#173a2e]">{sentence}</p>
      <p className="mt-2 text-xs leading-5 text-[#52675e]">
        {day.rainChancePercent}% rain ({day.rainMm} mm)
        <br />
        Wind up to {windKph(day.maxWindGustMs ?? day.maxWindSpeedMs)} km/h
      </p>
    </li>
  )
}

// The same daily forecast coordinators see, one card per day, so hikers can
// compare days before picking a date. Advisory only.
export default function ForecastCards({ state }: { state: WeatherState }) {
  return (
    <section
      aria-labelledby="forecast-title"
      className="rounded-2xl border border-[#d5e1da] bg-white p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[#173a2e]" id="forecast-title">
          Weather for the coming days
        </h2>
        <span className="rounded-full bg-[#e8f1eb] px-3 py-1 text-xs font-bold text-[#006b43]">
          Advisory
        </span>
      </div>
      {state.status === 'loading' && (
        <p className="mt-3 text-sm text-[#52675e]" role="status">
          Loading the weather…
        </p>
      )}
      {state.status === 'unavailable' && (
        <p className="mt-3 text-sm text-[#52675e]">
          Weather isn’t available right now. You can still book.
        </p>
      )}
      {state.status === 'loaded' && (
        <>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {state.weather.daily.map((day) => (
              <ForecastDayCard day={day} key={day.date} />
            ))}
          </ul>
          <p className="mt-3 text-xs leading-5 text-[#52675e]">
            {state.weather.location.name}
            {state.weather.location.provisional && ' (approximate point)'}
            {state.weather.stale && ' · This may be out of date.'}
          </p>
        </>
      )}
    </section>
  )
}
