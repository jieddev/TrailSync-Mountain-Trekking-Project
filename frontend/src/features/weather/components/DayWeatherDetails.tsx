import type { DailyWeather } from '../../../lib/weather-api'
import { dayDetails, type DayDetail } from '../lib/day-details'

// A water drop, a thermometer and gusts of wind, drawn on a 24 × 24 grid.
const icons: Record<DayDetail['name'], { colors: string; path: string }> = {
  Humidity: {
    colors: 'bg-[#e3f0fa] text-[#2577b0]',
    path: 'M12 3s6.5 6.6 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 9.6 12 3 12 3ZM8.8 14.5a3.2 3.2 0 0 0 3.2 3.2',
  },
  Temperature: {
    colors: 'bg-[#fdeae4] text-[#cf4f2b]',
    path: 'M14.5 13.8V5.5a2.5 2.5 0 0 0-5 0v8.3a4.5 4.5 0 1 0 5 0ZM12 9v8.5',
  },
  Wind: {
    colors: 'bg-[#e8f1eb] text-[#477a69]',
    path: 'M3 8.5h10.5a2.75 2.75 0 1 0-2.6-3.6M3 12.5h15.2a2.9 2.9 0 1 1-2.7 3.9M3 16.5h7.6a2.3 2.3 0 1 1-2.2 3',
  },
}

function DetailIcon({ name }: Pick<DayDetail, 'name'>) {
  const { colors, path } = icons[name]
  return (
    <span
      className={`flex size-10 shrink-0 items-center justify-center rounded-full ${colors}`}
    >
      <svg
        aria-hidden="true"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        viewBox="0 0 24 24"
      >
        <path d={path} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

// Small cards under the day's weather: humidity, temperature and wind.
export default function DayWeatherDetails({ day }: { day: DailyWeather }) {
  return (
    <ul className="mt-3 grid gap-3 sm:grid-cols-3">
      {dayDetails(day).map(({ name, value, label, sentence }) => (
        <li
          className="rounded-xl border border-[#d5e1da] bg-[#f7faf8] p-4"
          key={name}
        >
          <div className="flex items-center gap-2">
            <DetailIcon name={name} />
            <p className="text-xs font-semibold text-[#52675e]">{name}</p>
          </div>
          <p className="mt-2 text-lg font-bold text-[#002d20]">{value}</p>
          <p className="text-sm font-bold text-[#173a2e]">{label}</p>
          <p className="mt-1 text-sm leading-5 text-[#52675e]">{sentence}</p>
        </li>
      ))}
    </ul>
  )
}
