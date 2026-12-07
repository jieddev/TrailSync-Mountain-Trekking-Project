import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./lib/firebase-admin.js", () => ({ firebaseAuth: { verifyIdToken: vi.fn() } }));
vi.mock("./lib/prisma.js", () => ({
  prisma: {
    trailRestriction: { findFirst: vi.fn(), findMany: vi.fn() },
    user: { findUnique: vi.fn() },
    booking: { findUnique: vi.fn(), findFirst: vi.fn(), findUniqueOrThrow: vi.fn(), updateMany: vi.fn() },
    paymentReceipt: { findMany: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock("./lib/payment-emails.js", () => ({ notifyPaymentAccepted: vi.fn(), notifyPaymentRejected: vi.fn() }));

import { app } from "./app.js";
import { firebaseAuth } from "./lib/firebase-admin.js";
import { paymentMethod } from "./lib/payment-config.js";
import { notifyPaymentAccepted, notifyPaymentRejected } from "./lib/payment-emails.js";
import { prisma } from "./lib/prisma.js";
import { parseReceiptSubmission } from "./lib/receipt-upload.js";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const pngFile = { buffer: PNG, size: PNG.length } as Express.Multer.File;

const userLookup = vi.mocked(prisma.user.findUnique);
const findBooking = vi.mocked(prisma.booking.findUnique);
const findBookingOrThrow = vi.mocked(prisma.booking.findUniqueOrThrow);
const updateBookings = vi.mocked(prisma.booking.updateMany);
const findReceipts = vi.mocked(prisma.paymentReceipt.findMany);
const updateReceipts = vi.mocked(prisma.paymentReceipt.updateMany);

const coordinator = { id: "coordinator-1", fullName: "Office Coordinator", email: "office@example.com", role: "COORDINATOR" };
const hiker = { id: "owner-1", fullName: "Hiker One", email: "hiker@example.com", age: 30, role: "HIKER" };
const booking = (overrides: Record<string, unknown> = {}) => ({
  id: "booking-1", trail: { id: "trl_sulfatara", name: "Sulfatara" }, scheduledDate: "2026-12-10", scheduledTime: "08:00",
  packagePrice: 550, downpaymentAmount: 325, paymentOption: "DOWNPAYMENT", status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION",
  createdAt: new Date("2026-12-01T00:00:00Z"), updatedAt: new Date("2026-12-01T00:00:00Z"),
  owner: { id: "owner-1", fullName: "Hiker One", email: "hiker@example.com" }, participants: [],
  paymentReceipts: [{ id: "receipt-2", amount: 325, referenceNumber: "1234567890123", status: "SUBMITTED", createdAt: new Date() }],
  ...overrides,
});

function goLive() {
  vi.stubEnv("GCASH_ACCOUNT_NAME", "JU*N D*** C.");
  vi.stubEnv("GCASH_ACCOUNT_NUMBER", "0917 123 4567");
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("GCASH_ACCOUNT_NAME", "");
  vi.stubEnv("GCASH_ACCOUNT_NUMBER", "");
  vi.stubEnv("GCASH_QR_IMAGE_PATH", "");
  vi.mocked(prisma.trailRestriction.findMany).mockResolvedValue([] as never);
  vi.mocked(firebaseAuth.verifyIdToken).mockResolvedValue({ uid: "verified-uid" } as never);
  userLookup.mockResolvedValue(coordinator as never);
  vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => callback(prisma) as never);
});

afterEach(() => vi.unstubAllEnvs());

describe("GCash payment method", () => {
  it("stays in test mode with placeholders until both account details are set", () => {
    expect(paymentMethod()).toEqual({
      provider: "GCASH", accountName: "TrailSync Tourism Office (TEST)", accountNumber: "0917 000 0000",
      qrImagePath: "/payments/gcash-qr-sample.png", testMode: true,
    });
    vi.stubEnv("GCASH_ACCOUNT_NAME", "JU*N D*** C.");
    expect(paymentMethod()).toMatchObject({ accountNumber: "0917 000 0000", testMode: true });
  });

  it("goes live with the real account and QR when both are set", () => {
    goLive();
    expect(paymentMethod()).toEqual({
      provider: "GCASH", accountName: "JU*N D*** C.", accountNumber: "0917 123 4567",
      qrImagePath: "/payments/gcash-qr.png", testMode: false,
    });
    vi.stubEnv("GCASH_QR_IMAGE_PATH", "/payments/office-qr.jpg");
    expect(paymentMethod().qrImagePath).toBe("/payments/office-qr.jpg");
  });
});

describe("GCash reference number", () => {
  it("is optional in test mode and required when live", () => {
    expect(parseReceiptSubmission(pngFile, undefined)).toHaveProperty("receipt");
    expect(parseReceiptSubmission(pngFile, "", { requireReference: true })).toEqual({
      details: [{ field: "referenceNumber", code: "REFERENCE_NUMBER_REQUIRED", message: "Enter the 13-digit reference number from your GCash receipt." }],
    });
    expect(parseReceiptSubmission(pngFile, "1234 567 890123", { requireReference: true })).toMatchObject({ receipt: { referenceNumber: "1234567890123" } });
  });

  it("is required when a hiker uploads a new receipt for live payments", async () => {
    goLive();
    userLookup.mockResolvedValue(hiker as never);
    const response = await request(app).post("/api/v1/bookings/booking-1/payment-receipt").set("Authorization", "Bearer token")
      .attach("receipt", PNG, { filename: "receipt.png", contentType: "image/png" });
    expect(response.status).toBe(422);
    expect(response.body.error.details).toContainEqual(expect.objectContaining({ field: "referenceNumber", code: "REFERENCE_NUMBER_REQUIRED" }));
    expect(prisma.booking.findFirst).not.toHaveBeenCalled();
  });
});

describe("Reused reference numbers", () => {
  it("lists other bookings that used the same reference number on the coordinator detail", async () => {
    findBooking.mockResolvedValue(booking() as never);
    findReceipts.mockResolvedValue([{ referenceNumber: "1234567890123", bookingId: "booking-0", status: "ACCEPTED" }] as never);
    const response = await request(app).get("/api/v1/coordinator/bookings/booking-1").set("Authorization", "Bearer token");
    expect(response.status).toBe(200);
    expect(findReceipts).toHaveBeenCalledWith(expect.objectContaining({ where: { referenceNumber: { in: ["1234567890123"] }, bookingId: { not: "booking-1" } } }));
    expect(response.body.payment.receipts[0].duplicateOf).toEqual([{ bookingId: "booking-0", receiptStatus: "ACCEPTED" }]);
  });

  it("does not query when no receipt has a reference number", async () => {
    findBooking.mockResolvedValue(booking({ paymentReceipts: [{ id: "receipt-1", amount: 325, referenceNumber: null, status: "SUBMITTED", createdAt: new Date() }] }) as never);
    const response = await request(app).get("/api/v1/coordinator/bookings/booking-1").set("Authorization", "Bearer token");
    expect(response.body.payment.receipts[0].duplicateOf).toEqual([]);
    expect(findReceipts).not.toHaveBeenCalled();
  });
});

describe("Payment review emails", () => {
  it("emails the hiker after a coordinator accepts the receipt", async () => {
    findBooking.mockResolvedValue({ status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION", paymentReceipts: [{ id: "receipt-2", status: "SUBMITTED" }] } as never);
    updateBookings.mockResolvedValue({ count: 1 } as never);
    updateReceipts.mockResolvedValue({ count: 1 } as never);
    findBookingOrThrow.mockResolvedValue(booking({ status: "CONFIRMED", downpaymentStatus: "VERIFIED" }) as never);
    const response = await request(app).post("/api/v1/bookings/booking-1/confirm").set("Authorization", "Bearer token");
    expect(response.status).toBe(200);
    expect(notifyPaymentAccepted).toHaveBeenCalledWith("booking-1", expect.anything());
  });

  it("sends nothing when a rescheduled booking is confirmed again without a new receipt", async () => {
    findBooking.mockResolvedValue({ status: "PENDING_CONFIRMATION", downpaymentStatus: "VERIFIED", paymentReceipts: [{ id: "receipt-2", status: "ACCEPTED" }] } as never);
    updateBookings.mockResolvedValue({ count: 1 } as never);
    findBookingOrThrow.mockResolvedValue(booking({ status: "CONFIRMED", downpaymentStatus: "VERIFIED" }) as never);
    expect((await request(app).post("/api/v1/bookings/booking-1/confirm").set("Authorization", "Bearer token")).status).toBe(200);
    expect(notifyPaymentAccepted).not.toHaveBeenCalled();
  });

  it("emails the hiker the reason after a coordinator rejects the receipt", async () => {
    findBooking.mockResolvedValue({ status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION", paymentReceipts: [{ id: "receipt-2", status: "SUBMITTED" }] } as never);
    updateBookings.mockResolvedValue({ count: 1 } as never);
    updateReceipts.mockResolvedValue({ count: 1 } as never);
    findBookingOrThrow.mockResolvedValue(booking({ downpaymentStatus: "REJECTED" }) as never);
    const response = await request(app).post("/api/v1/coordinator/bookings/booking-1/payment/reject").set("Authorization", "Bearer token").send({ reason: "  No such transfer  " });
    expect(response.status).toBe(200);
    expect(notifyPaymentRejected).toHaveBeenCalledWith("booking-1", "No such transfer", expect.anything());
  });

  it("sends nothing when the rejection is refused", async () => {
    findBooking.mockResolvedValue({ status: "CONFIRMED", downpaymentStatus: "VERIFIED", paymentReceipts: [] } as never);
    expect((await request(app).post("/api/v1/coordinator/bookings/booking-1/payment/reject").set("Authorization", "Bearer token").send({ reason: "x" })).status).toBe(409);
    expect(notifyPaymentRejected).not.toHaveBeenCalled();
  });
});
