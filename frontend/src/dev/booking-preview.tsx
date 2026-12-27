// Opens the booking pages as a made-up hiker, without logging in:
//   npm run dev:booking   (with the backend running)
// Address suggestions come from the real backend, and so do trails and weather
// when it can load them; without its database, sample trails are used. No
// Firebase settings are needed. Bookings are never sent. Only booking-preview.html loads this file, and the production build
// starts from index.html, so none of this ships.
import type { User } from 'firebase/auth'
import { createRoot } from 'react-dom/client'
import { Link, MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'

import { AuthContext } from '../app/AuthContext'
import { ProfileContext } from '../app/ProfileContext'
import logo from '../assets/trailsync-logo.png'
import StatusCard from '../features/booking/components/StatusCard'
import BookingFormPage from '../features/booking/pages/BookingFormPage'
import TrailDetailPage from '../features/booking/pages/TrailDetailPage'
import TrailsPage from '../features/booking/pages/TrailsPage'
import RequireHiker from '../features/home/components/RequireHiker'
import type { Trail } from '../lib/trails-api'
import type { CurrentUserProfile } from '../lib/users-api'
import '../styles/index.css'

const user = { getIdToken: async () => 'booking-preview' } as User
const profile: CurrentUserProfile = {
  id: 'booking-preview',
  fullName: 'Preview Hiker',
  firstName: 'Preview',
  middleName: null,
  lastName: 'Hiker',
  suffix: null,
  email: 'preview@example.com',
  age: 25,
  role: 'HIKER',
}

function sampleTrail(
  slug: string,
  name: string,
  price: number,
  guideCount = 1,
): Trail {
  const total = price + 100
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  return {
    id: `trl_${slug.replaceAll('-', '_')}`,
    slug,
    name,
    description: 'Sample trail for the preview.',
    guidesOnDuty: true,
    popularityRank: null,
    rating: {
      average: null,
      count: 0,
      byStars: null,
      rank: null,
    },
    earliestBookingDate: new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
    }).format(tomorrow),
    package: {
      price: { amount: price, currency: 'PHP' },
      maximumParticipants: 5,
      guideCount,
    },
    fees: { garbage: 20, environmental: 30, entrancePerPerson: 50 },
    paymentRequirement: {
      downpaymentPercent: 50,
      amount: total / 2,
      currency: 'PHP',
      fullAmount: total,
      method: {
        provider: 'INSTAPAY',
        qrImagePath: '/payments/instapay-qr.png',
      },
    },
  }
}

const sampleTrails = [
  sampleTrail('alto-peak', 'Alto Peak', 1000),
  sampleTrail('lake-janagdan', 'Lake Janagdan', 800),
  sampleTrail('mt-malingatong', 'Mt. Malingatong View Deck', 680),
  sampleTrail('malingatong-summit', 'Malingatong Summit', 800),
  sampleTrail('mt-aslum', 'Mt. Aslum', 800),
  sampleTrail('mag-aso-falls', 'Mag-aso Falls', 1000, 2),
  sampleTrail('alindahaw-falls', 'Alindahaw Falls', 800),
  sampleTrail('kwaknit-falls', 'Kwaknit Falls', 800),
  sampleTrail('sulfatara', 'Sulfatara', 550),
]

const realFetch = window.fetch
window.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input)
  const { pathname } = new URL(url, window.location.href)
  if (init?.method === 'POST' && pathname === '/api/v1/bookings') {
    return Response.json({ id: 'preview-result' }, { status: 201 })
  }
  if (pathname === '/api/v1/trails') {
    const response = await realFetch(input, init).catch(() => null)
    return response?.ok ? response : Response.json({ items: sampleTrails })
  }
  return realFetch(input, init)
}

const startPath = '/bookings/new?trailId=trl_sulfatara'
const startLink = (
  <Link className="font-bold text-[#007e4f] underline" to={startPath}>
    Open the booking form
  </Link>
)

const layout = (
  <div className="min-h-screen bg-[#f7f7f1] text-[#062f22]">
    <p className="bg-[#fdf3dc] px-5 py-2 text-center text-sm font-semibold text-[#7a5300]">
      Preview without login. Bookings are not sent.
    </p>
    <header className="border-b border-[#d5e1da] bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center px-5 sm:px-8">
        <img alt="TrailSync" className="h-9 w-auto" src={logo} />
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      <Outlet />
    </main>
  </div>
)

createRoot(document.getElementById('root')!).render(
  <AuthContext value={{ user, isLoading: false }}>
    <ProfileContext value={{ status: 'loaded', profile }}>
      <MemoryRouter initialEntries={[startPath]}>
        <Routes>
          <Route element={layout}>
            <Route element={<TrailsPage />} path="/trails" />
            <Route element={<TrailDetailPage />} path="/trails/:trailSlug" />
            <Route element={<RequireHiker />}>
              <Route element={<BookingFormPage />} path="/bookings/new" />
            </Route>
            <Route
              element={
                <StatusCard title="The form is complete">
                  A real booking would be sent now. This preview sent nothing.{' '}
                  {startLink}
                </StatusCard>
              }
              path="/bookings/preview-result"
            />
            <Route
              element={
                <StatusCard title="Not in this preview">
                  Only the trail and booking pages work here. {startLink}
                </StatusCard>
              }
              path="*"
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </ProfileContext>
  </AuthContext>,
)
