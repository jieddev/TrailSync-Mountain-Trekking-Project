import { requestJson } from './api'

export type WeatherCondition = {
  code: number
  main: string
  description: string
  icon: string
}

export type CurrentWeather = {
  observedAt: string
  temperatureC: number
  feelsLikeC: number
  humidityPercent: number
  windSpeedMs: number
  windGustMs: number | null
  rainLastHourMm: number
  condition: WeatherCondition
}

// One Asia/Manila day. Today only covers the hours still ahead.
export type DailyWeather = {
  date: string
  minTemperatureC: number
  maxTemperatureC: number
  // The day's average. Missing if the server is older than this web app.
  humidityPercent?: number
  rainMm: number
  rainChancePercent: number
  maxWindSpeedMs: number
  maxWindGustMs: number | null
  thunderstorm: boolean
  condition: WeatherCondition
}

// Advisory only: weather never closes a trail. Coordinators do that by hand.
export type Weather = {
  location: {
    name: string
    latitude: number
    longitude: number
    provisional: boolean
  }
  current: CurrentWeather
  daily: DailyWeather[]
  fetchedAt: string
  stale: boolean
}

// Current conditions and about five days of forecast at the trail point. No
// sign-in needed. Fails with 503 WEATHER_UNAVAILABLE when the server has no
// weather to give.
export function getWeather() {
  return requestJson<Weather>(
    '/api/v1/weather',
    {},
    'Could not load the weather.',
  )
}

export function forecastOn(weather: Weather, date: string) {
  return weather.daily.find((day) => day.date === date) ?? null
}

// Hikers think in km/h, OpenWeather reports m/s.
export function windKph(metresPerSecond: number) {
  return Math.round(metresPerSecond * 3.6)
}

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function conditionIconUrl(condition: WeatherCondition) {
  return `https://openweathermap.org/img/wn/${encodeURIComponent(condition.icon)}@2x.png`
}

export type DayAdvice = { label: string; sentence: string; caution: boolean }

// A day's weather in plain words for hikers: what to expect and what to do.
// It never says a hike is safe, because no official thresholds exist. Codes:
// openweathermap.org/weather-conditions.
export function dayAdvice(day: DailyWeather): DayAdvice {
  const { code, description } = day.condition
  const advice = (label: string, sentence: string, caution = false) => ({
    label,
    sentence,
    caution,
  })

  if (day.thunderstorm)
    return advice(
      'Thunderstorms',
      'Thunderstorms may happen on this day. Consider choosing another date.',
      true,
    )
  if (code === 771 || code === 781)
    return advice(
      'Strong winds',
      'Strong winds are possible on this day. Consider choosing another date.',
      true,
    )
  if (code === 500 || code === 520)
    return advice(
      'Light rain',
      'Light rain may fall, so bring a raincoat and wear shoes with good grip.',
    )
  if (code === 501 || code === 521)
    return advice(
      'Rain',
      'Rain may fall, so bring a raincoat and expect a muddy trail.',
    )
  if (code >= 500 && code < 600)
    return advice(
      'Heavy rain',
      'Heavy rain may fall, and the trail could be very slippery. Consider choosing another date.',
    )
  if (code >= 300 && code < 400)
    return advice(
      'Drizzle',
      'A light drizzle may fall, so bring a light rain jacket.',
    )
  if (code === 701 || code === 741)
    return advice(
      'Foggy',
      'It may be foggy and hard to see far, so stay close to your guide.',
    )
  if (code >= 700 && code < 800)
    return advice('Hazy', 'The air may be hazy, so bring a face mask.')
  if (code === 800)
    return advice(
      'Sunny',
      'Clear skies are expected. Bring water, a hat and sunscreen.',
    )
  if (code === 801 || code === 802)
    return advice(
      'Partly cloudy',
      'Some clouds with some sun are expected. Bring water and sunscreen.',
    )
  if (code === 803 || code === 804)
    return advice(
      'Cloudy',
      'Cloudy skies are expected. Bring a light jacket in case it gets cool.',
    )
  return advice(
    capitalize(description),
    'Check the weather again before your trek.',
  )
}
