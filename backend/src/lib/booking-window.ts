import { manilaToday } from "./manila-date.js";

// Hikers book at least one day ahead: the earliest date is tomorrow on the
// Asia/Manila calendar. For development, ALLOW_SAME_DAY_BOOKING=true lets them
// book today; the switch is ignored when NODE_ENV is production.

export function sameDayBookingAllowed() {
  return process.env.NODE_ENV !== "production" && process.env.ALLOW_SAME_DAY_BOOKING?.trim().toLowerCase() === "true";
}

// The day after a YYYY-MM-DD date. UTC midnight avoids any daylight-saving shift.
function nextDay(date: string) {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

// Treks start from 8:00 AM to 1:00 PM on every trail, so groups are not on the
// trail after dark. Must match START_TIMES in
// frontend/src/features/booking/lib/booking-form.ts.
const FIRST_START_TIME = "08:00";
const LAST_START_TIME = "13:00";

// HH:mm strings compare correctly as text.
export function withinStartHours(time: string) {
  return time >= FIRST_START_TIME && time <= LAST_START_TIME;
}

export function earliestBookingDate(now = new Date()) {
  const today = manilaToday(now);
  return sameDayBookingAllowed() ? today : nextDay(today);
}
