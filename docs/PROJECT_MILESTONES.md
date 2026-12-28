# TrailSync Milestones

The roadmap, in build order. Each phase depends on the ones before it.

- Business rules and open decisions: [`PROJECT_CONTEXT.md`](PROJECT_CONTEXT.md)
- API endpoints: [`API_CONTRACT_V1.md`](API_CONTRACT_V1.md)
- Engineering conventions: [`CODING_PRINCIPLES.md`](CODING_PRINCIPLES.md)
- The guide app is the Flutter project in the separate `TrailSync-Mountain-Trek-Guide-Application` repo. Its paths below start with `lib/` or `test/`.

`[x]` done · `[~]` partly done · `[ ]` not started · **Blocked:** needs a business decision first

_Last reviewed 2026-11-02, against web repo #70 and guide app #8._

---

## Status

| Phase                                     | Status                                                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1. Project foundation                     | ✅ Done                                                                                                   |
| 2. Authentication and user profiles       | ✅ Mostly done: 4 cleanup items still open                                                                |
| 3. Hiker home                             | ✅ Done                                                                                                   |
| 4. Trails and booking                     | ✅ Done: capacity, larger groups, and reschedule rules blocked                                            |
| 5. Coordinator review, check-in, dispatch | ✅ Done: review, check-in, FIFO dispatch, completion, dashboard                                           |
| 6. Guide mobile app and trek sessions     | ✅ Done: availability, queue position, trek start/complete, per-trail map                                 |
| 7. Group monitoring and offline sync      | 🟡 In progress: on-the-trail page and trek photos done (live GPS removed); QR checkpoints open            |
| 8. Weather, safety, and SOS               | ✅ Done on web and guide app: thresholds, notifications, escalation blocked                               |
| 9. Certificates and analytics             | 🟡 In progress: emailed PDF certificates and coordinator analytics done; certificate download not started |
| 10. Production readiness                  | ⬜ Ongoing                                                                                                |

**Next up: not decided yet.** Candidates, to be agreed first:

- Guide app: limit fake-location mode to debug builds.
- Phase 9: certificate download for hikers, and the guide app's certificate status line.
- Phase 2: cleanup items.

---

## 1. Project foundation ✅

- [x] Web app: React, Vite, TypeScript, Tailwind, React Router, ESLint, Prettier, Vitest.
- [x] API: Express 5, TypeScript, Prisma, PostgreSQL, `GET /health`.
- [x] Structured logging (Pino) with request IDs and credential redaction.
- [x] Root script runs frontend and backend together.

## 2. Authentication and user profiles

- [x] Login and registration pages with client-side validation.
- [x] Firebase email/password sign-in, registration, app-wide auth state, logout.
- [x] Backend verifies Firebase ID tokens; identity is never taken from the request body.
- [x] `User` model; `POST /users` creates a `HIKER` profile; `GET /api/v1/users/me`.
- [x] Registration asks for a birthdate and requires age 18 or older (`User.birthDate`; older accounts keep `User.age`).
- [x] Registration requires accepting the Terms and Privacy Policy. The accepted version and time are stored (`User.termsAcceptedAt`, `termsVersion`; `backend/src/lib/agreements.ts`).
- [x] Guide app: Firebase sign-in through the REST API (`lib/data/firebase_rest_auth_repository.dart`). Accounts without the `GUIDE` role are refused.
- [ ] Move `POST /users` to `/api/v1/users` and use the standard error envelope.
- [ ] Replace `console.log` in `RegisterPage` with proper error handling.
- [ ] Handle the case where Firebase sign-up succeeds but profile creation fails. Today the Firebase user is left without a profile and there is no way to recover.
- [~] Reusable role-check middleware: every router uses `requireRole` except `backend/src/routes/bookings.ts`, which still checks roles inline.
- [ ] Guide app: stay signed in after the app restarts (tokens are kept in memory only).
- [x] `GUIDE`/`COORDINATOR` accounts are promoted from the backend with `npm run set-role` (no HTTP endpoint). Self-service or admin-UI provisioning is not planned yet.

## 3. Hiker home ✅

- [x] Public `/home`: visitors browse without an account. Only the booking pages ask for a login, then return the hiker to the page they wanted.
- [x] Responsive app shell, navigation, and booking entry point.
- [x] Shows the TrailSync profile from `GET /api/v1/users/me`.
- [x] Home page for visitors and hikers: two popular trails (most booked, or Mt. Malingatong View Deck and Sulfatara until enough bookings exist), a photo and details of every trail, a next-trek card, and a weather card. The 3D route map is on the detail page of each trail that has a route file.

## 4. Trails and booking ✅

**Backend: done**

- [x] Trail catalog: `trails` table, `GET /api/v1/trails`, `GET /api/v1/trails/:trailId`. Active trails: Sulfatara (₱550), Mt. Malingatong View Deck (₱680), Lake Janagdan (₱800, reopened), Malingatong Summit, Mt. Aslum, Alindahaw Falls and Kwaknit Falls (₱800), and Alto Peak and Mag-aso Falls (₱1,000; Mag-aso Falls has two guides), each plus the same fees.
- [x] Bookings and participants; the owner counts toward the 5-person limit.
- [x] Create requires a valid `trailId`; price and 50% downpayment are copied from the trail.
- [x] Hiker list, detail, and reschedule (keeps trail, price, and downpayment credit).
- [x] InstaPay QR payment, with no money handled by TrailSync (replaced GCash on 2026-12-22):
  - the hiker chooses 50% or full payment and uploads a receipt screenshot with the booking
  - the coordinator views it, then accepts (confirms) or rejects it with a reason; after a rejection the hiker uploads again
  - the 50% balance is collected in cash at check-in
  - screenshots are stored in the database (`payment_receipt_files`) and served only to the owner and coordinators; every upload is kept (`payment_receipts`)
- [x] Receipt review without a gateway: optional reference number, duplicate reference warning for coordinators, and accept/reject emails to the hiker.
- [x] Owner and every participant must be 18 or older (`backend/src/lib/package-policy.ts`).
- [x] Trek waiver accepted at booking; the accepted version and time are stored (`Booking.waiverAcceptedAt`, `waiverVersion`).
- [x] API tests for users, trails, bookings, and payments.

**Web: done**

- [x] Trails page (`/trails`) from `GET /api/v1/trails`; each card links to the trail's page (`/trails/:slug`) and to the booking form with that trail preselected. No login needed.
- [x] Booking form (`/bookings/new`): pick a trail, date/time, owner age/address, up to 4 more participants (limit from the API package), payment option and receipt, waiver checkbox.
- [x] Show price and downpayment returned by the API (never calculated in the browser).
- [x] My bookings list (`/bookings`) and booking detail (`/bookings/:bookingId`) with status.
- [x] Reschedule a confirmed booking.
- [x] No cancel button and no guide picker (not allowed by the rules).
- Past dates are blocked in the date picker as a usability guard only; the API does not enforce a date rule yet.

**Open**

- [ ] Walk-ins added at check-in are not age-checked; only a positive age is required.
- [ ] The draft Terms and Waiver text (`frontend/src/features/legal/agreements.ts`) still lets under-18 participants join with a guardian, which contradicts the 18+ rule.
- [ ] Final legal text from the tourism office; the current text is a draft with blanks.

**Later / blocked**

- [ ] Add more trails once their names and prices are verified (one migration each).
- [ ] **Blocked:** daily capacity rule.
- [ ] **Blocked:** groups larger than 5.
- [ ] **Blocked:** reschedule limits and notice period; no-show policy.

## 5. Coordinator review, check-in, and dispatch ✅

Rules: [`PROJECT_CONTEXT.md`](PROJECT_CONTEXT.md) §5.2–5.3, agreed in [`CHECK_IN_AND_DISPATCH_RULES.md`](CHECK_IN_AND_DISPATCH_RULES.md).

- [x] Coordinator web area in the same web app: one shared `/login`, then role-based redirects to the coordinator layout under `/coordinator/*`.
- [x] Booking queue API (`GET /api/v1/coordinator/bookings`, `GET /api/v1/coordinator/bookings/:bookingId`) and review screens (`/coordinator/bookings`, `/coordinator/bookings/:bookingId`) that use the existing confirm endpoint.
- [x] Guide account requests: guides apply from the guide app; coordinators approve or decline at `/coordinator/guide-applications`.
- [x] Guide account management at `/coordinator/guide-accounts` ("Manage guides"):
  - search, plus Active and Deactivated tabs
  - edit a guide's name
  - deactivate and reactivate: the account is blocked with `ACCOUNT_DEACTIVATED` and the Firebase login is disabled, while trek history is kept
  - permanent delete, only for guides with no history
- [x] Physical check-in on the scheduled Manila date (`POST …/check-in`, page `/coordinator/bookings/:bookingId/check-in`):
  - mark booked participants present or absent
  - add walk-ins up to 5 people in total
  - the price never changes
- [x] Guide dispatch state (`guides` table: `OFF_DUTY` / `AVAILABLE` / `ASSIGNED`), created when a guide is approved or promoted with `set-role`.
- [x] FIFO dispatch at check-in, in the same transaction. Two safeguards ensure one guide is never assigned twice:
  - a queue lock (`pg_advisory_xact_lock`)
  - a partial unique index (one active trek per guide)
- [x] Groups wait in `CHECKED_IN` when no guide is free. The coordinator clicks "Assign next guide".
- [x] "Mark trek completed" returns the guide to the end of the queue.
- [x] Unique trek number for each completed trek (`TRK-2026-0001`, `backend/src/lib/trek-number.ts`): shown to hikers and coordinators, printed on certificates, and searchable in the Completed tab.
- [x] Coordinator screens: Check-in & dispatch (`/coordinator/dispatch`) and Guide queue (`/coordinator/guides`).
- [x] Guide endpoints for the app: `GET /api/v1/guides/me`, `POST /api/v1/guides/me/availability`, `GET /api/v1/guides/me/hike-requests`.
- [x] Coordinator dashboard (`/coordinator`):
  - alerts for trails closed today and thunderstorm advisories
  - today's schedule, sorted by time, with a next-step link for each group
  - a compact weather card
- [x] Grouped sidebar (Today / Bookings / Guides / Trails) with badges from `GET /api/v1/coordinator/summary`.
- [x] Action-based booking tabs: Needs review, Waiting on hiker, Upcoming, Completed.
- [ ] **Blocked:** packages and guides for the people beyond 5 in the "booked 3, arrived 7" case.
- [ ] **Blocked:** no-show handling.

## 6. Guide mobile app and trek sessions ✅

- [x] Flutter guide app (separate repo) with Firebase sign-in and the account request flow. Its dashboard reads `GET /api/v1/guides/me/hike-requests`.
- [x] Guide app: an "On duty" toggle using `POST /api/v1/guides/me/availability`, and the queue position from `GET /api/v1/guides/me`. The toggle is locked during a trek.
- [x] Guide app: parses `GUIDE_ASSIGNED`, `IN_PROGRESS`, and `COMPLETED`.
- [x] Guide sees their assignment, starts the trek, and completes it (`POST /api/v1/guides/me/hike-requests/:bookingId/start` and `…/complete`). Completion reuses `completeTrek` in `backend/src/lib/guide-queue.ts`.
- [x] Trek session = the booking: new `IN_PROGRESS` status and `trekStartedAt`, with server-enforced transitions (`backend/src/lib/guide-treks.ts`). The one-active-trek index covers `IN_PROGRESS`.
- [x] Coordinator web shows "not started yet" vs "trek started", and keeps "Mark trek completed" as a fallback.
- [x] Guide app map (Google Maps), with the route chosen by the booking's trail (`lib/models/trail_route.dart`):
  - off-trail warning beyond 50 m, and the remaining distance
  - a hike summary when the trek ends
- [~] The routes are provisional KML files cut from a Wikiloc track, the same files the web uses (`frontend/public/trails/`). **Blocked:** verified routes for each trail.

## 7. Group monitoring and offline sync 🟡

**Changed 2026-12-22:** live GPS tracking was removed to focus on booking (`PROJECT_CONTEXT.md` §7–8). The guide app no longer uploads positions, and the `guide_locations` table and its data were dropped.

- [x] Coordinator **On the trail** page (`/coordinator/live-map`, `GET /api/v1/coordinator/live-treks`):
  - every trail route on a map; trails with groups highlighted and labelled with the number of groups
  - each group under its trail: guide, hikers, start time, and time on the trail
  - refreshes every 30 s
- [x] Trek photos (`trek_photos`, `backend/src/lib/trek-photos.ts`):
  - the guide takes up to 10 photos during a trek; each is kept on the phone with the date and time it was taken, geotagged with the phone's GPS fix and how far along the trail it is
  - uploaded one by one to `POST /api/v1/guides/me/hike-requests/:bookingId/photos` once the trek is completed and the phone is online; kept on the phone and retried until then
  - duplicate-safe: each photo has a `clientId`, so a retried upload is stored once
  - coordinators see them, with when and where each was taken (link to Google Maps), on the completed booking
- [ ] Complete a trek while offline.
- [ ] QR checkpoint events, stored offline and synced (nothing built yet).
- [ ] **Blocked:** verified route, checkpoint, and boundary data for each trail.
- [ ] **Blocked:** how long trek photos are kept (all are kept; there is no cleanup). At about 300 KB each, the free database holds roughly 150 treks of 10 photos.

## 8. Weather, safety, and SOS ✅

Agreed approach: weather is advisory only; a coordinator closes a trail by hand. Nothing restricts a trail automatically until official thresholds are confirmed.

- [x] Weather provider integration (OpenWeather, one provisional point at the Cabintan jump-off; `backend/src/lib/weather.ts`, `GET /api/v1/weather`):
  - current conditions and a daily Asia/Manila forecast, cached for 10 minutes, with the last good forecast served as stale if OpenWeather fails
  - shown as advisory on the hiker home page, on the booking form (one card per forecast day, and a card with a plain-language sentence for the chosen date), beside the coordinator's restriction form, and on the coordinator dashboard
- [x] Trail restrictions stored per trail and enforced by the server (`trail_restrictions`, `backend/src/lib/trail-restrictions.ts`):
  - a coordinator closes a trail for a date range with a type (maintenance, bad weather, other) and a reason, and can lift it (`/coordinator/trail-restrictions`)
  - `409 TRAIL_RESTRICTED` on new bookings and reschedules onto those dates, check-in, guide assignment, and trek start
  - existing bookings are not changed; hikers, coordinators, and guides see the closure (`trailRestriction` on bookings)
  - the web app shows how many days a closure lasts and how many are left
  - a trek already in progress is not interrupted
- [x] In-app guide SOS and coordinator incident handling (`incidents`, `backend/src/lib/incidents.ts`):
  - the guide sends an SOS with their last location and a note; retries return the same unresolved incident
  - coordinators acknowledge and resolve incidents on `/coordinator/incidents`, with an open-SOS badge in the navigation (checked every 20 seconds)
  - the incidents page shows information only: the last known location is plain coordinates, with no map or booking link
  - the booking's status is not changed
- [x] Guide app safety features:
  - SOS button on the map and on the request details, showing "waiting", then "acknowledged by …" (checked every 20 s)
  - weather chip on the map and a forecast card on the request details
  - closure banner, with the refused trek start explained
- [ ] **Blocked:** official weather thresholds (automatic restrictions), notification channels, incident escalation.

## 9. Certificates and analytics 🟡

- [x] PDF completion certificate for each participant (`pdf-lib`, `backend/src/lib/certificate-pdf.ts`):
  - emailed (Brevo API or SMTP) when the trek is completed by the guide or the coordinator (`backend/src/lib/certificates.ts`, `mailer.ts`)
  - absent participants are skipped
  - `certificateSentAt` stops a second send
  - the coordinator can resend from the booking detail
- [~] Guide app shows an on-screen certificate after the hike, made out to the guide only. Agreed direction: replace it with a "Certificates emailed to N hikers" status line.
- [ ] Certificate download for hikers (`/api/v1/certificates`, planned). Certificates are not stored.
- [x] Coordinator analytics (`/coordinator/analytics`, `GET /api/v1/coordinator/analytics`; `backend/src/lib/analytics.ts`):
  - date range with presets (default: last 6 months), by scheduled date
  - visitors per month by trail (absent excluded, walk-ins included), trail usage and average group size, bookings by status
  - completed treks per guide, to check that FIFO spreads work fairly
  - SOS count and median times to acknowledge and resolve, days each trail was closed
  - booked value per month
  - charts with Recharts, loaded only on this page
  - printable summaries for Visitors, Completed treks, and SOS incidents (`/coordinator/analytics/:reportId`), opened from their tiles for the selected range; printed or saved as a PDF with the browser's print dialog, without hiker names
  - split into six numbered pages (`?page=1`–`6`) that fit a laptop screen without scrolling: Overview, Visitors and trails, Guide activity, Safety, Booked value, Trail ratings
- [x] Trail ratings (`/api/v1/trail-ratings`; `backend/src/lib/trail-ratings.ts`):
  - 1–5 stars from the booking owner after a completed trek, one per trail, changeable, with an optional written review
  - rated from the completed booking, with a reminder on the home page
  - averages on the trail cards, and the best rated trail, the other rated trails and the latest reviews on the home page, separate from popularity; the public sees averages and ranks only from 3 ratings
  - reviews on each trail page, shown as first name and last initial
  - coordinators can hide and restore comments (`/coordinator/trail-reviews`); the stars still count
  - average and star counts per trail in coordinator analytics
- [ ] Trail ratings tested against a real database: apply the migration locally, rate, change the rating, check the home page and analytics.
- [ ] **Blocked:** official certificate signing; an automated payment provider (InstaPay receipts are checked by hand against the account's history until decided).

## 10. Production readiness (ongoing)

- [x] Backend: 18 Vitest + supertest files (Prisma and Firebase mocked), typecheck, and Prisma validation run locally.
- [x] Web: 21 tests of logic and API clients.
- [x] Guide app: 8 test files (repositories, uploader, registration, safety, hike flow, routes).
- [x] `npm run reset-data -- --yes` clears bookings and related test data and keeps users and trails.
- [ ] Web component tests (none yet).
- [ ] Guide app tests for the map/navigation screen, fake location, and certificate.
- [ ] End-to-end tests: register → log in → book → coordinator confirms.
- [ ] CI (no GitHub Actions workflows).
- [ ] Guide app: limit fake-location mode to debug builds. Today `FAKE_LOCATION` in the bundled `.env` works in any build (positions are no longer uploaded, but an SOS sends the fake position).
- [ ] Production HTTPS, CORS origins (one `CORS_ORIGIN` today), secrets for Firebase Admin, PostgreSQL, and SMTP.
- [ ] Database backups, migration deployment, and data-privacy handling.
- [ ] Accessibility and responsive testing.
