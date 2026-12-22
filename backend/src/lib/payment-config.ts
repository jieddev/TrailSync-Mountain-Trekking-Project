import { fileURLToPath } from "node:url";
import path from "node:path";

// The InstaPay QR code shown to hikers when they pay. TrailSync never handles
// money: hikers pay in their own bank or e-wallet app and upload a screenshot,
// and a coordinator checks it. No payment gateway is involved.
//
// Served by the web app from frontend/public. INSTAPAY_QR_IMAGE_PATH overrides it.
export const INSTAPAY_QR_PATH = "/payments/instapay-qr.png";

const DEFAULT_UPLOAD_DIR = fileURLToPath(new URL("../../uploads", import.meta.url));

export function paymentMethod() {
  return {
    provider: "INSTAPAY" as const,
    qrImagePath: process.env.INSTAPAY_QR_IMAGE_PATH?.trim() || INSTAPAY_QR_PATH,
  };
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
