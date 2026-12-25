import type { DailyWeather } from '../../../lib/weather-api'
import { dayDetails } from '../lib/day-details'

// Small cards under the day's weather: humidity, temperature and wind.
export default function DayWeatherDetails({ day }: { day: DailyWeather }) {
  return (
    <ul className="mt-3 grid gap-3 sm:grid-cols-3">
      {dayDetails(day).map(({ name, value, label, sentence }) => (
        <li
          className="rounded-xl border border-[#d5e1da] bg-[#f7faf8] p-4"
          key={name}
        >
          <p className="text-xs font-semibold text-[#52675e]">{name}</p>
          <p className="mt-1 text-lg font-bold text-[#002d20]">{value}</p>
          <p className="text-sm font-bold text-[#173a2e]">{label}</p>
          <p className="mt-1 text-sm leading-5 text-[#52675e]">{sentence}</p>
        </li>
      ))}
    </ul>
  )
}
