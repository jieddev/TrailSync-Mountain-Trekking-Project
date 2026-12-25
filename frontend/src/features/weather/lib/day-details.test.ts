import { describe, expect, it } from 'vitest'

import type { DailyWeather } from '../../../lib/weather-api'
import { dayDetails } from './day-details'

const day = (overrides: Partial<DailyWeather> = {}): DailyWeather => ({
  date: '2026-12-26',
  minTemperatureC: 20,
  maxTemperatureC: 24,
  humidityPercent: 80,
  rainMm: 0,
  rainChancePercent: 0,
  maxWindSpeedMs: 2,
  maxWindGustMs: null,
  thunderstorm: false,
  condition: {
    code: 800,
    main: 'Clear',
    description: 'clear sky',
    icon: '01d',
  },
  ...overrides,
})

const find = (name: string, overrides: Partial<DailyWeather>) =>
  dayDetails(day(overrides)).find((detail) => detail.name === name)

describe('dayDetails', () => {
  it('gives humidity, temperature and wind with their values', () => {
    expect(dayDetails(day()).map(({ name, value }) => [name, value])).toEqual([
      ['Humidity', '80%'],
      ['Temperature', '20–24°C'],
      ['Wind', 'Up to 7 km/h'],
    ])
  })

  it('leaves humidity out when the server does not send it', () => {
    expect(
      dayDetails(day({ humidityPercent: undefined })).map(({ name }) => name),
    ).toEqual(['Temperature', 'Wind'])
  })

  it.each([
    [59, 'Dry'],
    [60, 'Humid'],
    [84, 'Humid'],
    [85, 'Very humid'],
  ])('describes %i%% humidity as %s', (humidityPercent, label) => {
    expect(find('Humidity', { humidityPercent })?.label).toBe(label)
  })

  it.each([
    [12, 19, 'Cold'],
    [18, 20, 'Cool'],
    [18, 26, 'Warm, then cool'],
    [20, 26, 'Warm'],
    [18, 32, 'Hot'],
    // Judged on the rounded value the hiker sees.
    [20, 25.6, 'Warm'],
  ])('describes %d–%d°C as %s', (minTemperatureC, maxTemperatureC, label) => {
    expect(
      find('Temperature', { minTemperatureC, maxTemperatureC })?.label,
    ).toBe(label)
  })

  it.each([
    [5, 'Light'],
    [6, 'Breezy'],
    [11, 'Strong'],
    [17.5, 'Very strong'],
  ])('describes gusts of %d m/s as %s', (maxWindGustMs, label) => {
    expect(find('Wind', { maxWindGustMs })?.label).toBe(label)
  })
})
