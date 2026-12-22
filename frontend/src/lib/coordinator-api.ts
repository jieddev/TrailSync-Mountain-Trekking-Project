import { fetchBlob, requestJson } from './api'
import type {
  Booking,
  BookingStatus,
  DownpaymentStatus,
  ParticipantInput,
} from './bookings-api'

// Another booking whose receipt used the same InstaPay reference number: a
// possibly reused screenshot. Only the single-booking route fills it in.
export type DuplicateReference = {
  bookingId: string
  receiptStatus: 'SUBMITTED' | 'ACCEPTED' | 'REJECTED'
}

export type CoordinatorBooking = Booking & {
  owner: { id: string; fullName: string; email: string }
  payment: Booking['payment'] & {
    receipts: (Booking['payment']['receipts'][number] & {
      duplicateOf?: DuplicateReference[]
    })[]
  }
}

const coordinatorBookingsPath = '/api/v1/coordinator/bookings'

// `today` limits the list to bookings scheduled for today in Asia/Manila;
// `downpaymentStatus` to bookings whose InstaPay payment is in one of these states.
export async function listCoordinatorBookings(
  idToken: string,
  status?: BookingStatus,
  {
    today = false,
    downpaymentStatus,
  }: { today?: boolean; downpaymentStatus?: DownpaymentStatus[] } = {},
) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (today) params.set('today', 'true')
  if (downpaymentStatus?.length) {
    params.set('downpaymentStatus', downpaymentStatus.join(','))
  }
  const query = params.toString() ? `?${params}` : ''
  const { items } = await requestJson<{ items: CoordinatorBooking[] }>(
    `${coordinatorBookingsPath}${query}`,
    { idToken },
    'Could not load the booking queue.',
  )
  return items
}

// Counts for the dashboard and navigation badges (API_CONTRACT_V1.md §12).
export type CoordinatorSummary = {
  bookings: {
    needsReview: number
    waitingOnHiker: number
    upcoming: number
    arrivingToday: number
    completed: number
    cancelled: number
  }
  dispatch: { waitingForGuide: number; onTrail: number }
  guides: {
    available: number
    onTrek: number
    nextUp: { id: string; fullName: string } | null
  }
  guideApplications: { pending: number }
  incidents: { open: number }
  trailRestrictions: { active: number }
}

export function getCoordinatorSummary(idToken: string) {
  return requestJson<CoordinatorSummary>(
    '/api/v1/coordinator/summary',
    { idToken },
    'Could not load the coordinator summary.',
  )
}

export function getCoordinatorBooking(idToken: string, bookingId: string) {
  return requestJson<CoordinatorBooking>(
    `${coordinatorBookingsPath}/${encodeURIComponent(bookingId)}`,
    { idToken },
    'Could not load this booking.',
  )
}

export type GuideApplicationStatus = 'PENDING' | 'APPROVED' | 'DECLINED'

export type GuideApplication = {
  id: string
  fullName: string
  email: string
  status: GuideApplicationStatus
  declineReason: string | null
  reviewedAt: string | null
  reviewedBy: { id: string; fullName: string } | null
  createdAt: string
}

const guideApplicationsPath = '/api/v1/coordinator/guide-applications'

export async function listGuideApplications(
  idToken: string,
  status?: GuideApplicationStatus,
) {
  const query = status ? `?status=${encodeURIComponent(status)}` : ''
  const { items } = await requestJson<{ items: GuideApplication[] }>(
    `${guideApplicationsPath}${query}`,
    { idToken },
    'Could not load guide account requests.',
  )
  return items
}

// Approving creates the guide's TrailSync account.
export function approveGuideApplication(
  idToken: string,
  applicationId: string,
) {
  return requestJson<GuideApplication>(
    `${guideApplicationsPath}/${encodeURIComponent(applicationId)}/approve`,
    { idToken, method: 'POST' },
    'Could not approve this request.',
  )
}

export function declineGuideApplication(
  idToken: string,
  applicationId: string,
  reason?: string,
) {
  return requestJson<GuideApplication>(
    `${guideApplicationsPath}/${encodeURIComponent(applicationId)}/decline`,
    { idToken, method: 'POST', body: reason ? { reason } : {} },
    'Could not decline this request.',
  )
}

// The confirm endpoint returns the plain booking representation (no owner).
export function confirmBooking(idToken: string, bookingId: string) {
  return requestJson<Booking>(
    `/api/v1/bookings/${encodeURIComponent(bookingId)}/confirm`,
    { idToken, method: 'POST' },
    'Could not confirm this booking.',
  )
}

const bookingActionPath = (bookingId: string, action: string) =>
  `${coordinatorBookingsPath}/${encodeURIComponent(bookingId)}/${action}`

export type CheckInInput = {
  attendance: { participantId: string; present: boolean }[]
  walkIns: ParticipantInput[]
  // Required for 50% bookings: the cash balance was received at the desk.
  balanceCollected?: boolean
}

// The hiker can then upload a new screenshot; the booking stays pending.
export function rejectPayment(
  idToken: string,
  bookingId: string,
  reason: string,
) {
  return requestJson<CoordinatorBooking>(
    bookingActionPath(bookingId, 'payment/reject'),
    { idToken, method: 'POST', body: { reason } },
    'Could not reject this payment.',
  )
}

export function getCoordinatorReceiptImage(
  idToken: string,
  bookingId: string,
  receiptId: string,
) {
  return fetchBlob(
    bookingActionPath(
      bookingId,
      `payment-receipts/${encodeURIComponent(receiptId)}/file`,
    ),
    idToken,
    'Could not load the receipt image.',
  )
}

// A photo the guide took during the trek (API_CONTRACT_V1.md §11). The guide
// app uploads them once the trek is completed and the phone is online.
export type TrekPhoto = {
  id: string
  // When the guide's phone took the photo.
  takenAt: string
  // Where: the phone's GPS fix when the photo was taken. Null without a fix.
  location: {
    latitude: number
    longitude: number
    accuracyM: number | null
    // How far along the trail from its start; null for a trail with no route.
    distanceFromStartM: number | null
  } | null
  sizeBytes: number
  // When it reached the server.
  createdAt: string
}

export async function listTrekPhotos(idToken: string, bookingId: string) {
  const { items } = await requestJson<{ items: TrekPhoto[] }>(
    bookingActionPath(bookingId, 'photos'),
    { idToken },
    'Could not load the trek photos.',
  )
  return items
}

export function getTrekPhotoImage(
  idToken: string,
  bookingId: string,
  photoId: string,
) {
  return fetchBlob(
    bookingActionPath(bookingId, `photos/${encodeURIComponent(photoId)}/file`),
    idToken,
    'Could not load the photo.',
  )
}

// Checks the group in and, in the same step, assigns the guide at the front of
// the queue. With no guide available the booking stays CHECKED_IN.
export function checkInBooking(
  idToken: string,
  bookingId: string,
  input: CheckInInput,
) {
  return requestJson<CoordinatorBooking>(
    bookingActionPath(bookingId, 'check-in'),
    { idToken, method: 'POST', body: input },
    'Could not check in this group.',
  )
}

export function assignNextGuide(idToken: string, bookingId: string) {
  return requestJson<CoordinatorBooking>(
    bookingActionPath(bookingId, 'assign-guide'),
    { idToken, method: 'POST' },
    'Could not assign a guide.',
  )
}

export function completeTrek(idToken: string, bookingId: string) {
  return requestJson<CoordinatorBooking>(
    bookingActionPath(bookingId, 'complete'),
    { idToken, method: 'POST' },
    'Could not complete this trek.',
  )
}

// Emails the certificates of a completed trek that haven't been sent yet.
export function resendCertificates(idToken: string, bookingId: string) {
  return requestJson<{ sent: number; booking: CoordinatorBooking }>(
    bookingActionPath(bookingId, 'certificates/resend'),
    { idToken, method: 'POST' },
    'Could not resend the certificates.',
  )
}

export type GuideDutyStatus = 'OFF_DUTY' | 'AVAILABLE' | 'ASSIGNED'

export type Guide = {
  id: string
  fullName: string
  email: string
  dutyStatus: GuideDutyStatus
  availableSince: string | null
  // 1 is the front of the FIFO queue; null unless the guide is AVAILABLE.
  queuePosition: number | null
  currentBooking: {
    id: string
    trail: { id: string; name: string }
    scheduledDate: string
    scheduledTime: string
  } | null
}

const guidesPath = '/api/v1/coordinator/guides'

// The queue first (front first), then guides on a trek, then off-duty guides.
export async function listGuides(idToken: string) {
  const { items } = await requestJson<{ items: Guide[] }>(
    guidesPath,
    { idToken },
    'Could not load guides.',
  )
  return items
}

export function setGuideAvailability(
  idToken: string,
  guideId: string,
  status: 'AVAILABLE' | 'OFF_DUTY',
) {
  return requestJson<Guide>(
    `${guidesPath}/${encodeURIComponent(guideId)}/availability`,
    { idToken, method: 'POST', body: { status } },
    'Could not update this guide.',
  )
}

// Guide account management (deactivate, reactivate, rename, delete).
export type GuideAccount = {
  id: string
  fullName: string
  email: string
  dutyStatus: GuideDutyStatus
  createdAt: string
  deactivatedAt: string | null
  deactivatedBy: { id: string; fullName: string } | null
  completedTreks: number
  // Only a guide with no bookings, incidents or GPS history can be deleted.
  canDelete: boolean
}

const guideAccountsPath = '/api/v1/coordinator/guide-accounts'
const guideAccountPath = (guideId: string, action?: string) =>
  `${guideAccountsPath}/${encodeURIComponent(guideId)}${action ? `/${action}` : ''}`

// Every guide, active and deactivated, sorted by name.
export async function listGuideAccounts(idToken: string) {
  const { items } = await requestJson<{ items: GuideAccount[] }>(
    guideAccountsPath,
    { idToken },
    'Could not load guide accounts.',
  )
  return items
}

export function renameGuide(
  idToken: string,
  guideId: string,
  fullName: string,
) {
  return requestJson<GuideAccount>(
    guideAccountPath(guideId),
    { idToken, method: 'PATCH', body: { fullName } },
    'Could not update the guide’s name.',
  )
}

// loginDisabled is false when the Firebase login could not be disabled; the
// guide is still refused by the API.
export function deactivateGuide(idToken: string, guideId: string) {
  return requestJson<GuideAccount & { loginDisabled: boolean }>(
    guideAccountPath(guideId, 'deactivate'),
    { idToken, method: 'POST' },
    'Could not deactivate the guide.',
  )
}

export function reactivateGuide(idToken: string, guideId: string) {
  return requestJson<GuideAccount & { loginEnabled: boolean }>(
    guideAccountPath(guideId, 'reactivate'),
    { idToken, method: 'POST' },
    'Could not reactivate the guide.',
  )
}

// Permanent. Refused (GUIDE_HAS_HISTORY) once the guide has any trek history.
export function deleteGuide(idToken: string, guideId: string) {
  return requestJson<{ id: string; loginDeleted: boolean }>(
    guideAccountPath(guideId),
    { idToken, method: 'DELETE' },
    'Could not delete the guide.',
  )
}
