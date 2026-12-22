import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseMailFrom, sendCertificateEmail, sendPaymentAcceptedEmail, sendPaymentRejectedEmail, sendVerificationCodeEmail } from "./lib/mailer.js";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  vi.stubEnv("BREVO_API_KEY", "test-key");
  vi.stubEnv("MAIL_FROM", "TrailSync <sender@example.com>");
  vi.stubEnv("SMTP_USER", "");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const sentBody = () => JSON.parse(fetchMock.mock.calls[0]![1].body as string);

describe("Sending email through Brevo", () => {
  it("posts the verification code from the configured sender", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));
    await sendVerificationCodeEmail("hiker@example.com", "123456");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.headers["api-key"]).toBe("test-key");
    expect(sentBody()).toMatchObject({
      sender: { name: "TrailSync", email: "sender@example.com" },
      to: [{ email: "hiker@example.com" }],
      subject: "Your TrailSync verification code: 123456",
    });
    expect(sentBody().attachment).toBeUndefined();
  });

  it("attaches the certificate PDF as base64", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));
    await sendCertificateEmail("hiker@example.com", "Ana Cruz", "Sulfatara", new Uint8Array([37, 80, 68, 70]));

    expect(sentBody().attachment).toEqual([{ name: "TrailSync-Certificate-Ana-Cruz.pdf", content: Buffer.from("%PDF").toString("base64") }]);
  });

  it("fails when Brevo refuses the email, so callers can report it", async () => {
    fetchMock.mockResolvedValue(new Response('{"message":"sender not verified"}', { status: 400 }));
    await expect(sendVerificationCodeEmail("hiker@example.com", "123456")).rejects.toThrow(/Brevo answered 400/);
  });

  it("only logs when no mail service is configured", async () => {
    vi.stubEnv("BREVO_API_KEY", "");
    await sendVerificationCodeEmail("hiker@example.com", "123456");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("InstaPay payment review emails", () => {
  const booking = {
    recipient: "Ana <Cruz>", trailName: "Sulfatara", scheduledDate: "2026-12-10", scheduledTime: "08:00",
    amountPaid: 325, balanceDueOnSite: 325, bookingUrl: "https://trailsync.example/bookings/booking-1",
  };

  it("confirms the booking and asks for the cash balance", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));
    await sendPaymentAcceptedEmail("hiker@example.com", booking);
    const body = sentBody();
    expect(body.subject).toBe("Booking confirmed: Sulfatara on Thursday, December 10, 2026, 08:00");
    expect(body.textContent).toContain("₱325");
    expect(body.textContent).toContain("Please bring ₱325 in cash");
    expect(body.htmlContent).toContain("Ana &#60;Cruz&#62;");
    expect(body.htmlContent).toContain('href="https://trailsync.example/bookings/booking-1"');
  });

  it("says a fully paid package needs no cash", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));
    await sendPaymentAcceptedEmail("hiker@example.com", { ...booking, amountPaid: 650, balanceDueOnSite: 0 });
    expect(sentBody().textContent).toContain("Your package is fully paid.");
  });

  it("gives the rejection reason, escaped, and asks for a new screenshot", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));
    await sendPaymentRejectedEmail("hiker@example.com", booking, "Amount <is> wrong");
    const body = sentBody();
    expect(body.subject).toBe("Action needed: your InstaPay receipt for Sulfatara");
    expect(body.textContent).toContain("Reason: Amount <is> wrong");
    expect(body.htmlContent).toContain("Amount &#60;is&#62; wrong");
    expect(body.textContent).toContain("Upload a new screenshot: https://trailsync.example/bookings/booking-1");
  });
});

describe("parseMailFrom", () => {
  it.each([
    ["TrailSync <a@b.com>", { name: "TrailSync", email: "a@b.com" }],
    ['"Trail Sync" <a@b.com>', { name: "Trail Sync", email: "a@b.com" }],
    ["<a@b.com>", { email: "a@b.com" }],
    ["a@b.com", { email: "a@b.com" }],
  ])("reads %s", (from, expected) => {
    expect(parseMailFrom(from)).toEqual(expected);
  });
});
