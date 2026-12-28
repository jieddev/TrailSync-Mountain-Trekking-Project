// @vitest-environment jsdom
// Renders the real booking page as a signed-in hiker, without the login, and
// uses the address fields like a person would. Only the network is faked.
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from 'firebase/auth'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../../app/AuthContext'
import type { Trail } from '../../../lib/trails-api'
import BookingFormPage from './BookingFormPage'

// Reading a receipt downloads an OCR engine.
vi.mock('../lib/read-receipt', () => ({
  readReferenceFromImage: async () => null,
}))

const user = { getIdToken: async () => 'token' } as User
const profile = { fullName: 'Ana Santos' }

const trail: Trail = {
  id: 'trl_sulfatara',
  slug: 'sulfatara',
  name: 'Sulfatara',
  description: null,
  guidesOnDuty: true,
  popularityRank: null,
  rating: {
    average: null,
    count: 0,
    byStars: null,
    rank: null,
  },
  earliestBookingDate: '2027-01-02',
  package: {
    price: { amount: 550, currency: 'PHP' },
    maximumParticipants: 5,
    guideCount: 1,
  },
  fees: { garbage: 20, environmental: 30, entrancePerPerson: 50 },
  paymentRequirement: {
    downpaymentPercent: 50,
    amount: 325,
    currency: 'PHP',
    fullAmount: 650,
    method: { provider: 'INSTAPAY', qrImagePath: '/payments/instapay-qr.png' },
  },
}

const places = [
  { name: 'Cabintan', within: 'Ormoc City, Leyte' },
  { name: 'Cabinet', within: 'Cabadbaran City, Agusan del Norte' },
]

type FetchOptions = { method?: string; body?: unknown }

let searches: string[]
let sentBooking: { [key: string]: unknown } | null
let placesAreDown: boolean

function fakeApi(url: string, options?: FetchOptions) {
  const { pathname } = new URL(url, 'http://localhost')
  if (pathname === '/api/v1/trails') return Response.json({ items: [trail] })
  if (pathname.endsWith('/restrictions')) return Response.json({ items: [] })
  if (pathname === '/api/v1/places/search') {
    const { query } = JSON.parse(options?.body as string) as { query: string }
    searches.push(query)
    if (placesAreDown) return new Response('{}', { status: 500 })
    const items = places.filter(({ name }) =>
      name.toLowerCase().startsWith(query.toLowerCase()),
    )
    return Response.json({ items })
  }
  if (pathname === '/api/v1/bookings' && options?.method === 'POST') {
    const form = options.body as FormData
    sentBooking = JSON.parse(form.get('booking') as string)
    return Response.json({ id: 'booking-1' }, { status: 201 })
  }
  // Weather and anything else: the page works without it.
  return new Response('{}', { status: 503 })
}

async function openBookingPage() {
  render(
    <AuthContext value={{ user, isLoading: false }}>
      <MemoryRouter initialEntries={['/bookings/new?trailId=trl_sulfatara']}>
        <Routes>
          <Route element={<Outlet context={{ profile }} />}>
            <Route element={<BookingFormPage />} path="/bookings/new" />
            <Route element={<p>Booking sent</p>} path="/bookings/:bookingId" />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext>,
  )
  const address = await screen.findByRole<HTMLInputElement>('combobox', {
    name: 'Address',
  })
  return { address, person: userEvent.setup() }
}

// The address suggestions, not the options of the start time dropdown.
const optionTexts = async () =>
  within(await screen.findByRole('listbox'))
    .getAllByRole('option')
    .map((option) => option.textContent)

describe('booking page address field', () => {
  beforeEach(() => {
    searches = []
    sentBooking = null
    placesAreDown = false
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, options?: FetchOptions) =>
        fakeApi(url, options),
      ),
    )
    // jsdom has no object URLs, used for the receipt preview.
    URL.createObjectURL = () => 'blob:receipt'
    URL.revokeObjectURL = () => {}
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('suggests addresses while typing and fills in the one clicked', async () => {
    const { address, person } = await openBookingPage()

    await person.type(address, 'Cabin')
    expect(await optionTexts()).toEqual([
      'Cabintan Ormoc City, Leyte',
      'Cabinet Cabadbaran City, Agusan del Norte',
    ])
    // One search after the typing pause, not one per letter.
    expect(searches).toEqual(['Cabin'])

    await person.click(screen.getByRole('option', { name: /Cabintan/ }))
    expect(address.value).toBe('Cabintan, Ormoc City, Leyte')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('picks with the keyboard without sending the form', async () => {
    const { address, person } = await openBookingPage()

    await person.type(address, 'Cabin')
    await screen.findByRole('listbox')
    await person.keyboard('{ArrowDown}{ArrowDown}{Enter}')

    expect(address.value).toBe('Cabinet, Cabadbaran City, Agusan del Norte')
    // Sending an incomplete form would show this.
    expect(screen.queryByText(/Review the highlighted fields/)).toBeNull()
  })

  it('keeps a typed address that has no suggestion', async () => {
    const { address, person } = await openBookingPage()

    await person.type(address, 'Sitio Malayo')
    await waitFor(() => expect(searches).toEqual(['Sitio Malayo']))

    expect(address.value).toBe('Sitio Malayo')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('stays a normal text box when the search is down', async () => {
    placesAreDown = true
    const { address, person } = await openBookingPage()

    await person.type(address, 'Cabintan')
    await waitFor(() => expect(searches).toHaveLength(1))

    expect(address.value).toBe('Cabintan')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('sends the picked addresses of the owner and a participant', async () => {
    const { address, person } = await openBookingPage()

    await person.type(address, 'Cabin')
    await person.click(await screen.findByRole('option', { name: /Cabintan/ }))

    await person.click(screen.getByRole('button', { name: 'Add participant' }))
    const group = screen.getByRole('group', { name: 'Other participants' })
    await person.type(within(group).getByLabelText('First name'), 'Ben')
    await person.type(within(group).getByLabelText('Last name'), 'Cruz')
    await person.type(within(group).getByLabelText('Age'), '30')
    await person.type(within(group).getByRole('combobox'), 'Cabin')
    await person.click(await screen.findByRole('option', { name: /Cabinet/ }))
    // Picking for the participant leaves the owner's address alone.
    expect(address.value).toBe('Cabintan, Ormoc City, Leyte')

    await person.type(screen.getByLabelText('Date'), '2027-01-05')
    await person.selectOptions(screen.getByLabelText('Start time'), '1:00 PM')
    await person.click(screen.getByRole('radio', { name: /Full payment/ }))
    await person.upload(
      screen.getByLabelText('InstaPay receipt screenshot'),
      new File(['receipt'], 'receipt.png', { type: 'image/png' }),
    )
    await person.click(screen.getByRole('checkbox'))
    await person.click(screen.getByRole('button', { name: 'Send booking' }))

    await screen.findByText('Booking sent')
    expect(sentBooking).toMatchObject({
      trailId: 'trl_sulfatara',
      scheduledTime: '13:00',
      ownerDetails: { address: 'Cabintan, Ormoc City, Leyte' },
      additionalParticipants: [
        {
          firstName: 'Ben',
          lastName: 'Cruz',
          address: 'Cabinet, Cabadbaran City, Agusan del Norte',
        },
      ],
    })
  })
})
