import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";

import { fail, type ErrorDetail } from "./http-errors.js";
import { receiptsDir } from "./payment-config.js";

export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const REFERENCE_NUMBER = /^\d{13}$/;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RECEIPT_BYTES, files: 1, fields: 5, fieldSize: 64 * 1024 },
}).single("receipt");

function receiptError(response: Response, code: string, message: string) {
  return fail(response, 422, "VALIDATION_ERROR", "Review the payment receipt and try again.", [{ field: "receipt", code, message }]);
}

// Parses a multipart body with one optional "receipt" image. JSON requests pass
// through untouched, so routes can report a missing receipt themselves.
export function receiptUpload(request: Request, response: Response, next: NextFunction) {
  upload(request, response, (error: unknown) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") return receiptError(response, "RECEIPT_TOO_LARGE", "The screenshot must be 5 MB or smaller.");
      if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FILE_COUNT") return receiptError(response, "UNEXPECTED_FILE", "Attach one screenshot in the receipt field.");
      return fail(response, 422, "VALIDATION_ERROR", "The upload could not be read.", [{ field: "receipt", code: error.code, message: "The upload could not be read." }]);
    }
    return next(error);
  });
}

type ImageType = { mimeType: "image/jpeg" | "image/png" | "image/webp"; extension: "jpg" | "png" | "webp" };

// The type comes from the file's first bytes, not its name or the browser's claim.
export function detectImageType(buffer: Buffer): ImageType | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { mimeType: "image/jpeg", extension: "jpg" };
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mimeType: "image/png", extension: "png" };
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return { mimeType: "image/webp", extension: "webp" };
  return null;
}

export type ReceiptSubmission = { buffer: Buffer; mimeType: string; extension: string; sizeBytes: number; referenceNumber: string | null };

// Checks the uploaded screenshot and the GCash reference number, which is
// required when payments are live (paymentsLive()) and optional in test mode.
export function parseReceiptSubmission(
  file: Express.Multer.File | undefined,
  referenceNumber: unknown,
  { requireReference = false }: { requireReference?: boolean } = {},
): { details: ErrorDetail[] } | { receipt: ReceiptSubmission } {
  const details: ErrorDetail[] = [];
  const type = file ? detectImageType(file.buffer) : null;
  if (!file || file.size === 0) details.push({ field: "receipt", code: "RECEIPT_REQUIRED", message: "Upload a screenshot of your GCash receipt." });
  else if (!type) details.push({ field: "receipt", code: "UNSUPPORTED_FILE_TYPE", message: "Upload a JPG, PNG or WebP image." });
  const reference = typeof referenceNumber === "string" ? referenceNumber.replace(/\s+/g, "") : "";
  if (referenceNumber !== undefined && referenceNumber !== null && typeof referenceNumber !== "string") {
    details.push({ field: "referenceNumber", code: "INVALID_REFERENCE_NUMBER", message: "The GCash reference number has 13 digits." });
  } else if (reference && !REFERENCE_NUMBER.test(reference)) {
    details.push({ field: "referenceNumber", code: "INVALID_REFERENCE_NUMBER", message: "The GCash reference number has 13 digits." });
  } else if (!reference && requireReference) {
    details.push({ field: "referenceNumber", code: "REFERENCE_NUMBER_REQUIRED", message: "Enter the 13-digit reference number from your GCash receipt." });
  }
  if (details.length || !file || !type) return { details };
  return { receipt: { buffer: file.buffer, mimeType: type.mimeType, extension: type.extension, sizeBytes: file.size, referenceNumber: reference || null } };
}

// The receipt row's file fields. The image goes into the database, not the
// disk, because hosts such as Render's free tier wipe the disk on restart.
export function receiptFileData(receipt: ReceiptSubmission) {
  return {
    storedFileName: `${randomUUID()}.${receipt.extension}`,
    mimeType: receipt.mimeType,
    sizeBytes: receipt.sizeBytes,
    file: { create: { data: new Uint8Array(receipt.buffer) } },
  };
}

// Selects what sendReceiptFile needs.
export const receiptFileSelect = { storedFileName: true, mimeType: true, file: { select: { data: true } } } as const;

// Receipts uploaded before images moved into the database still live on disk.
export async function deleteAllReceiptFiles() {
  await rm(receiptsDir(), { recursive: true, force: true });
}

export function receiptFilePath(storedFileName: string) {
  return path.join(receiptsDir(), path.basename(storedFileName));
}

type StoredReceipt = { storedFileName: string; mimeType: string; file?: { data: Uint8Array } | null };

function setImageHeaders(response: Response, mimeType: string) {
  response.setHeader("Content-Type", mimeType);
  response.setHeader("Cache-Control", "private, no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Content-Disposition", "inline");
}

// Sends image bytes stored in the database. It is never cached and never
// sniffed as another type.
export function sendImage(response: Response, mimeType: string, data: Uint8Array) {
  setImageHeaders(response, mimeType);
  return response.status(200).end(Buffer.from(data));
}

// Sends a stored screenshot, from the database or, for old receipts, the disk.
export function sendReceiptFile(response: Response, receipt: StoredReceipt) {
  if (receipt.file) return sendImage(response, receipt.mimeType, receipt.file.data);
  setImageHeaders(response, receipt.mimeType);
  return response.sendFile(receiptFilePath(receipt.storedFileName), (error) => {
    if (!error || response.headersSent) return;
    response.removeHeader("Content-Type");
    response.removeHeader("Content-Disposition");
    fail(response, 404, "RECEIPT_FILE_MISSING", "The receipt image was not found.");
  });
}
