import type { Logger } from "pino";

import { logger as defaultLogger } from "./logger.js";
import { sendPaymentAcceptedEmail, sendPaymentRejectedEmail, type PaymentEmailBooking } from "./mailer.js";
import { amountDueOnline, balanceDueOnSite } from "./package-policy.js";
import { prisma } from "./prisma.js";

// The hiker's booking page in the web app, from the first CORS_ORIGIN.
function bookingUrl(bookingId: string) {
  const origin = process.env.CORS_ORIGIN?.split(",")[0]?.trim();
  return origin ? `${origin.replace(/\/$/, "")}/bookings/${bookingId}` : null;
}

async function loadBooking(bookingId: string): Promise<{ to: string; booking: PaymentEmailBooking } | null> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      scheduledDate: true, scheduledTime: true, paymentOption: true,
      packagePrice: true, garbageFee: true, environmentalFee: true, entranceFee: true, downpaymentAmount: true,
      trail: { select: { name: true } },
      owner: { select: { email: true, fullName: true } },
    },
  });
  if (!booking?.owner?.email) return null;
  return {
    to: booking.owner.email,
    booking: {
      recipient: booking.owner.fullName,
      trailName: booking.trail.name,
      scheduledDate: booking.scheduledDate,
      scheduledTime: booking.scheduledTime,
      amountPaid: amountDueOnline(booking),
      balanceDueOnSite: balanceDueOnSite(booking),
      bookingUrl: bookingUrl(bookingId),
    },
  };
}

// Sent after the response: the review is already saved, so failures are only logged.
export async function notifyPaymentAccepted(bookingId: string, log: Logger = defaultLogger) {
  try {
    const loaded = await loadBooking(bookingId);
    if (loaded) await sendPaymentAcceptedEmail(loaded.to, loaded.booking);
  } catch (error) {
    log.error({ err: error, bookingId }, "Payment accepted email failed");
  }
}

export async function notifyPaymentRejected(bookingId: string, reason: string, log: Logger = defaultLogger) {
  try {
    const loaded = await loadBooking(bookingId);
    if (loaded) await sendPaymentRejectedEmail(loaded.to, loaded.booking, reason);
  } catch (error) {
    log.error({ err: error, bookingId }, "Payment rejected email failed");
  }
}
