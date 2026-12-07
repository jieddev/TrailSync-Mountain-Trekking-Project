import { fileURLToPath } from "node:url";
import path from "node:path";

// GCash details shown to hikers when they pay. Hikers send money in the GCash
// app and upload a screenshot; a coordinator checks it against the account's
// transaction history. No payment gateway is involved.
//
// Payments are live once GCASH_ACCOUNT_NAME and GCASH_ACCOUNT_NUMBER are both
// set. Without them TrailSync runs in test mode with placeholder details, so a
// dev machine never shows a real account by mistake.
const PLACEHOLDER_ACCOUNT_NAME = "TrailSync Tourism Office (TEST)";
const PLACEHOLDER_ACCOUNT_NUMBER = "0917 000 0000";

// Served by the web app from frontend/public. GCASH_QR_IMAGE_PATH overrides the live one.
export const GCASH_QR_SAMPLE_PATH = "/payments/gcash-qr-sample.png";
export const GCASH_QR_LIVE_PATH = "/payments/gcash-qr.png";

const DEFAULT_UPLOAD_DIR = fileURLToPath(new URL("../../uploads", import.meta.url));

export function paymentMethod() {
  const accountName = process.env.GCASH_ACCOUNT_NAME?.trim();
  const accountNumber = process.env.GCASH_ACCOUNT_NUMBER?.trim();
  const live = Boolean(accountName && accountNumber);
  return {
    provider: "GCASH" as const,
    accountName: live ? accountName! : PLACEHOLDER_ACCOUNT_NAME,
    accountNumber: live ? accountNumber! : PLACEHOLDER_ACCOUNT_NUMBER,
    qrImagePath: live ? process.env.GCASH_QR_IMAGE_PATH?.trim() || GCASH_QR_LIVE_PATH : GCASH_QR_SAMPLE_PATH,
    testMode: !live,
  };
}

// Real money: hikers must give the GCash reference number so coordinators can
// match it to the account's transaction history.
export function paymentsLive() {
  return !paymentMethod().testMode;
}

// Where receipt screenshots are stored. Relative paths resolve from backend/.
export function uploadDir() {
  const configured = process.env.UPLOAD_DIR?.trim();
  if (!configured) return DEFAULT_UPLOAD_DIR;
  return path.isAbsolute(configured) ? configured : fileURLToPath(new URL(`../../${configured}`, import.meta.url));
}

export function receiptsDir() {
  return path.join(uploadDir(), "receipts");
}
