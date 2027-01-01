import type { NextFunction, Request, Response } from "express";
import multer from "multer";

import { accuracyDetails, coordinateDetails } from "./geo.js";
import { fail, type ErrorDetail } from "./http-errors.js";
import { prisma } from "./prisma.js";
import { isPrismaUniqueConstraintError } from "./prisma-errors.js";
import { detectImageType, sendImage } from "./receipt-upload.js";

// Trek photos (API_CONTRACT_V1.md §11). The guide takes photos during the trek;
// the app keeps them on the phone and uploads them one by one once the trek is
// completed and it has a connection. Coordinators view them on the completed
// booking, and the guide on their own completed trek in the app.

export const MAX_PHOTOS_PER_TREK = 10;
// The app shrinks photos to about 1600 px (a few hundred KB) before uploading.
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
// The app makes clientId as a UUID; anything this shape is accepted.
const CLIENT_ID = /^[A-Za-z0-9-]{8,64}$/;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 8, fieldSize: 1024 },
}).single("photo");

function photoError(response: Response, code: string, message: string) {
  return fail(response, 422, "VALIDATION_ERROR", "Review the photo and try again.", [{ field: "photo", code, message }]);
}

// Parses a multipart body with one "photo" image.
export function photoUpload(request: Request, response: Response, next: NextFunction) {
  upload(request, response, (error: unknown) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") return photoError(response, "PHOTO_TOO_LARGE", "The photo must be 5 MB or smaller.");
      if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FILE_COUNT") return photoError(response, "UNEXPECTED_FILE", "Attach one photo in the photo field.");
      return photoError(response, error.code, "The upload could not be read.");
    }
    return next(error);
  });
}

export type PhotoLocation = { latitude: number; longitude: number; accuracyM: number | null; distanceFromStartM: number | null };
export type PhotoSubmission = {
  buffer: Buffer;
  mimeType: string;
  sizeBytes: number;
  clientId: string;
  takenAt: Date;
  location: PhotoLocation | null;
};

// Form fields are text. A missing or blank field is null; anything else is
// read as a number ("abc" becomes NaN, which the checks below refuse).
function formNumber(value: unknown): unknown {
  if (value === undefined) return null;
  if (typeof value !== "string") return value;
  return value.trim() === "" ? null : Number(value);
}

// The photo's geotag: latitude and longitude together, or neither when the
// phone had no GPS fix. accuracyM and distanceFromStartM (how far along the
// trail, in metres) are optional and only come with a location.
function parseLocation(body: Record<string, unknown>): { details: ErrorDetail[] } | { location: PhotoLocation | null } {
  const latitude = formNumber(body.latitude);
  const longitude = formNumber(body.longitude);
  const accuracyM = formNumber(body.accuracyM);
  const distance = formNumber(body.distanceFromStartM);
  if (latitude === null && longitude === null) {
    if (accuracyM === null && distance === null) return { location: null };
    return { details: [{ field: "latitude", code: "INVALID_LOCATION", message: "Send the latitude and longitude with the accuracy or distance." }] };
  }
  const details = [...coordinateDetails(latitude, longitude), ...accuracyDetails(accuracyM)];
  if (distance !== null && !(typeof distance === "number" && Number.isFinite(distance) && distance >= 0)) {
    details.push({ field: "distanceFromStartM", code: "INVALID_LOCATION", message: "The distance must be zero or more metres." });
  }
  if (details.length) return { details };
  return {
    location: {
      latitude: latitude as number,
      longitude: longitude as number,
      accuracyM: accuracyM as number | null,
      distanceFromStartM: distance as number | null,
    },
  };
}

export function parsePhotoSubmission(
  file: Express.Multer.File | undefined,
  body: Record<string, unknown>,
  now: Date,
): { details: ErrorDetail[] } | { photo: PhotoSubmission } {
  const details: ErrorDetail[] = [];
  const type = file ? detectImageType(file.buffer) : null;
  if (!file || file.size === 0) details.push({ field: "photo", code: "PHOTO_REQUIRED", message: "Attach the photo." });
  else if (!type) details.push({ field: "photo", code: "UNSUPPORTED_FILE_TYPE", message: "Upload a JPG, PNG or WebP image." });
  const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
  if (!CLIENT_ID.test(clientId)) details.push({ field: "clientId", code: "INVALID_CLIENT_ID", message: "Send the photo's id from the app." });
  const taken = typeof body.takenAt === "string" ? new Date(body.takenAt) : null;
  if (!taken || Number.isNaN(taken.valueOf())) details.push({ field: "takenAt", code: "INVALID_DATE", message: "Use an ISO 8601 date and time." });
  const location = parseLocation(body);
  if ("details" in location) details.push(...location.details);
  if (details.length || !file || !type || !taken || "details" in location) return { details };
  return {
    photo: {
      buffer: file.buffer,
      mimeType: type.mimeType,
      sizeBytes: file.size,
      clientId,
      // A photo from the future is the phone's clock being ahead.
      takenAt: taken < now ? taken : now,
      location: location.location,
    },
  };
}

export const photoSelect = {
  id: true, takenAt: true, latitude: true, longitude: true, accuracyM: true, distanceFromStartM: true, sizeBytes: true, createdAt: true,
} as const;

type PhotoRow = {
  id: string;
  takenAt: Date;
  latitude: number | null;
  longitude: number | null;
  accuracyM: number | null;
  distanceFromStartM: number | null;
  sizeBytes: number;
  createdAt: Date;
};

export function photoResponse(photo: PhotoRow) {
  return {
    id: photo.id,
    takenAt: photo.takenAt.toISOString(),
    location:
      photo.latitude !== null && photo.longitude !== null
        ? { latitude: photo.latitude, longitude: photo.longitude, accuracyM: photo.accuracyM, distanceFromStartM: photo.distanceFromStartM }
        : null,
    sizeBytes: photo.sizeBytes,
    createdAt: photo.createdAt.toISOString(),
  };
}

type Refused = { refusal: "BOOKING_NOT_FOUND" | "TREK_NOT_COMPLETED" | "PHOTO_LIMIT_REACHED" };

// Stores a photo for the guide's own completed trek. Sending the same clientId
// again returns the photo already stored, so the app can safely retry.
export async function recordPhoto(guideId: string, bookingId: string, photo: PhotoSubmission): Promise<Refused | { photo: PhotoRow; created: boolean }> {
  const existing = () => prisma.trekPhoto.findUnique({ where: { bookingId_clientId: { bookingId, clientId: photo.clientId } }, select: photoSelect });
  try {
    return await prisma.$transaction(async (tx): Promise<Refused | { photo: PhotoRow; created: boolean }> => {
      // Locks the booking row so two uploads at once can't pass the limit together.
      const [booking] = await tx.$queryRaw<{ guideId: string | null; status: string }[]>`
        SELECT "guideId", "status"::text AS "status" FROM "bookings" WHERE "id" = ${bookingId} FOR UPDATE`;
      if (!booking || booking.guideId !== guideId) return { refusal: "BOOKING_NOT_FOUND" };
      const stored = await tx.trekPhoto.findUnique({ where: { bookingId_clientId: { bookingId, clientId: photo.clientId } }, select: photoSelect });
      if (stored) return { photo: stored, created: false };
      if (booking.status !== "COMPLETED") return { refusal: "TREK_NOT_COMPLETED" };
      if ((await tx.trekPhoto.count({ where: { bookingId } })) >= MAX_PHOTOS_PER_TREK) return { refusal: "PHOTO_LIMIT_REACHED" };
      const created = await tx.trekPhoto.create({
        data: {
          bookingId,
          clientId: photo.clientId,
          takenAt: photo.takenAt,
          latitude: photo.location?.latitude ?? null,
          longitude: photo.location?.longitude ?? null,
          accuracyM: photo.location?.accuracyM ?? null,
          distanceFromStartM: photo.location?.distanceFromStartM ?? null,
          mimeType: photo.mimeType,
          sizeBytes: photo.sizeBytes,
          file: { create: { data: new Uint8Array(photo.buffer) } },
        },
        select: photoSelect,
      });
      return { photo: created, created: true };
    });
  } catch (error) {
    // The same photo raced in from a retry; the other request stored it.
    if (isPrismaUniqueConstraintError(error)) {
      const stored = await existing();
      if (stored) return { photo: stored, created: false };
    }
    throw error;
  }
}

// A booking's photos in the order they were taken; null for an unknown booking.
export async function listPhotos(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { photos: { select: photoSelect, orderBy: [{ takenAt: "asc" }, { id: "asc" }] } },
  });
  return booking ? booking.photos.map(photoResponse) : null;
}

// The guide's own trek's photos, in the order they were taken; null for an
// unknown booking or another guide's. clientId lets the app match each photo to
// the copy it keeps on the phone.
export async function listGuidePhotos(guideId: string, bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { guideId: true, photos: { select: { ...photoSelect, clientId: true }, orderBy: [{ takenAt: "asc" }, { id: "asc" }] } },
  });
  if (!booking || booking.guideId !== guideId) return null;
  return booking.photos.map((photo) => ({ ...photoResponse(photo), clientId: photo.clientId }));
}

// With a guideId, only a photo of that guide's own booking is found.
export async function sendPhotoFile(response: Response, bookingId: string, photoId: string, guideId?: string) {
  const photo = await prisma.trekPhoto.findFirst({
    where: { id: photoId, bookingId, ...(guideId === undefined ? {} : { booking: { guideId } }) },
    select: { mimeType: true, file: { select: { data: true } } },
  });
  if (!photo?.file) return fail(response, 404, "PHOTO_NOT_FOUND", "Photo was not found.");
  return sendImage(response, photo.mimeType, photo.file.data);
}
