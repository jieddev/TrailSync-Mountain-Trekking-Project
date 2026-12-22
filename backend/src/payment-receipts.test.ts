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
const booking = (overrides: Record<string, unknown> = {}) => ({
  id: "booking-1", trail: { id: "trl_sulfatara", name: "Sulfatara" }, scheduledDate: "2026-12-10", scheduledTime: "08:00",
  packagePrice: 550, downpaymentAmount: 325, paymentOption: "DOWNPAYMENT", status: "PENDING_CONFIRMATION", downpaymentStatus: "PENDING_VERIFICATION",
  createdAt: new Date("2026-12-01T00:00:00Z"), updatedAt: new Date("2026-12-01T00:00:00Z"),
  owner: { id: "owner-1", fullName: "Hiker One", email: "hiker@example.com" }, participants: [],
  paymentReceipts: [{ id: "receipt-2", amount: 325, referenceNumber: "1234567890123", status: "SUBMITTED", createdAt: new Date() }],
  ...overrides,
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("INSTAPAY_QR_IMAGE_PATH", "");
  vi.mocked(prisma.trailRestriction.findMany).mockResolvedValue([] as never);
  vi.mocked(firebaseAuth.verifyIdToken).mockResolvedValue({ uid: "verified-uid" } as never);
  userLookup.mockResolvedValue(coordinator as never);
  vi.mocked(prisma.$transaction).mockImplementation(async (callback: any) => callback(prisma) as never);
});

afterEach(() => vi.unstubAllEnvs());

describe("InstaPay payment method", () => {
  it("exposes only the QR image, never account details", () => {
    expect(paymentMethod()).toEqual({ provider: "INSTAPAY", qrImagePath: "/payments/instapay-qr.png" });
  });

  it("can point to another QR image", () => {
    vi.stubEnv("INSTAPAY_QR_IMAGE_PATH", "/payments/office-qr.jpg");
    expect(paymentMethod().qrImagePath).toBe("/payments/office-qr.jpg");
  });
});

describe("InstaPay reference number", () => {
  it("is optional", () => {
    expect(parseReceiptSubmission(pngFile, undefined)).toMatchObject({ receipt: { referenceNumber: null } });
    expect(parseReceiptSubmission(pngFile, " ")).toMatchObject({ receipt: { referenceNumber: null } });
  });

  it("accepts the formats of different banks, without spaces and in upper case", () => {
    expect(parseReceiptSubmission(pngFile, "1234 567 890123")).toMatchObject({ receipt: { referenceNumber: "1234567890123" } });
    expect(parseReceiptSubmission(pngFile, "ip-2026 ab12")).toMatchObject({ receipt: { referenceNumber: "IP-2026AB12" } });
  });

  it.each(["12345", "₱325.00", "1".repeat(36), 1234567890123])("refuses %s", (reference) => {
    expect(parseReceiptSubmission(pngFile, reference)).toMatchObject({ details: [{ field: "referenceNumber", code: "INVALID_REFERENCE_NUMBER" }] });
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
