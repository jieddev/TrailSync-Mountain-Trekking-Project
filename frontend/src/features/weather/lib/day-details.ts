import { windKph, type DailyWeather } from '../../../lib/weather-api'

export type DayDetail = {
  name: 'Humidity' | 'Temperature' | 'Wind'
  value: string
  label: string
  sentence: string
}

// The cut-offs below only choose the wording. They are not safety limits: no
// official thresholds exist, so no sentence says a hike is safe.

function temperatureDetail(day: DailyWeather): DayDetail {
  const min = Math.round(day.minTemperatureC)
  const max = Math.round(day.maxTemperatureC)
  const detail = (label: string, sentence: string) => ({
    name: 'Temperature' as const,
    value: `${min}–${max}°C`,
    label,
    sentence,
  })

  if (max >= 32)
    return detail('Hot', 'It may get hot, so bring extra water and a hat.')
  if (max >= 26 && min < 20)
    return detail(
      'Warm, then cool',
      'Warm at times and cool at others, so bring water and a light jacket.',
    )
  if (max >= 26)
    return detail('Warm', 'It may feel warm on the climb, so bring water.')
  if (max >= 20)
    return detail(
      'Cool',
      'It should feel cool, and cooler higher up. Bring a light jacket.',
    )
  return detail('Cold', 'It may feel cold, so bring a warm jacket.')
}

function humidityDetail(percent: number): DayDetail {
  const detail = (label: string, sentence: string) => ({
    name: 'Humidity' as const,
    value: `${percent}%`,
    label,
    sentence,
  })

  if (percent >= 85)
    return detail(
      'Very humid',
      'The air may feel damp and sticky, so bring water and spare clothes.',
    )
  if (percent >= 60)
    return detail('Humid', 'You may sweat more than usual, so drink often.')
  return detail('Dry', 'The air should not feel sticky. Still bring water.')
}

// Wording follows the Beaufort scale: 20, 39 and 62 km/h start a moderate
// breeze, a strong wind and a gale.
function windDetail(day: DailyWeather): DayDetail {
  const speed = windKph(day.maxWindGustMs ?? day.maxWindSpeedMs)
  const detail = (label: string, sentence: string) => ({
    name: 'Wind' as const,
    value: `Up to ${speed} km/h`,
    label,
    sentence,
  })

  if (speed >= 62)
    return detail(
      'Very strong',
      'Very strong winds are possible. Consider choosing another date.',
    )
  if (speed >= 39)
    return detail(
      'Strong',
      'Strong winds are possible, so take extra care on open ridges.',
    )
  if (speed >= 20)
    return detail('Breezy', 'It may be breezy, so secure your hat and bags.')
  return detail('Light', 'Only a light wind is expected.')
}

// Humidity, temperature and wind for one day, each with a plain sentence.
export function dayDetails(day: DailyWeather): DayDetail[] {
  return [
    ...(day.humidityPercent === undefined
      ? []
      : [humidityDetail(day.humidityPercent)]),
    temperatureDetail(day),
    windDetail(day),
  ]
}
