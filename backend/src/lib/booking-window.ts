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

export function earliestBookingDate(now = new Date()) {
  const today = manilaToday(now);
  return sameDayBookingAllowed() ? today : nextDay(today);
}
