import { Router, type Request, type Response } from "express";
import type { Prisma } from "@prisma/client";

import { firebaseAuth } from "../lib/firebase-admin.js";
import { lockGuideQueue } from "../lib/guide-queue.js";
import { fail } from "../lib/http-errors.js";
import { cleanNamePart } from "../lib/person-name.js";
import { prisma } from "../lib/prisma.js";
import { asObject } from "../lib/validation.js";
import { requireFirebaseAuth } from "../middleware/require-firebase-auth.js";
import { requireRole, type RoleRequest } from "../middleware/require-role.js";

// Guide account management for coordinators. Deactivating is the normal way to
// remove a guide: it keeps their trek history, takes them off duty and disables
// their Firebase login. Only a guide with no history at all (for example one
// approved by mistake) can be deleted permanently.

const MAX_FULL_NAME_LENGTH = 150;

const accountSelect = {
  id: true,
  dutyStatus: true,
  createdAt: true,
  user: {
    select: {
      fullName: true,
      email: true,
      deactivatedAt: true,
      deactivatedBy: { select: { id: true, fullName: true } },
      _count: { select: { bookings: true } },
    },
  },
  _count: { select: { bookings: true, incidents: true, locations: true } },
} satisfies Prisma.GuideSelect;

type AccountRow = Prisma.GuideGetPayload<{ select: typeof accountSelect }>;

// Anything that points at the guide (or the guide's user) blocks a permanent delete.
const hasHistory = (guide: AccountRow) =>
  guide._count.bookings + guide._count.incidents + guide._count.locations + guide.user._count.bookings > 0;

function accountResponse(guide: AccountRow, completedTreks: number) {
  return {
    id: guide.id,
    fullName: guide.user.fullName,
    email: guide.user.email,
    dutyStatus: guide.dutyStatus,
    createdAt: guide.createdAt,
    deactivatedAt: guide.user.deactivatedAt,
    deactivatedBy: guide.user.deactivatedBy,
    completedTreks,
    canDelete: !hasHistory(guide),
  };
}

async function loadAccount(db: Prisma.TransactionClient | typeof prisma, guideId: string) {
  const guide = await db.guide.findUnique({ where: { id: guideId }, select: accountSelect });
  if (!guide) return null;
  const completedTreks = await db.booking.count({ where: { guideId, status: "COMPLETED" } });
  return accountResponse(guide, completedTreks);
}

// Only GUIDE users are managed here; anything else is reported as not found.
async function findGuide(db: Prisma.TransactionClient, guideId: string) {
  return db.guide.findFirst({
    where: { id: guideId, user: { role: "GUIDE" } },
    select: { id: true, dutyStatus: true, user: { select: { id: true, firebaseUid: true, deactivatedAt: true } } },
  });
}

// The database change is what blocks the guide (requireRole); the Firebase login
// is disabled as well, and a failure there is reported, not fatal.
async function setFirebaseLogin(request: Request, firebaseUid: string, disabled: boolean) {
  try {
    await firebaseAuth.updateUser(firebaseUid, { disabled });
    if (disabled) await firebaseAuth.revokeRefreshTokens(firebaseUid);
    return true;
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error, disabled }, "Guide Firebase login update failed");
    return false;
  }
}

const notFound = (response: Response) => fail(response, 404, "GUIDE_NOT_FOUND", "Guide was not found.");
const coordinatorId = (request: Request) => (request as RoleRequest).profile!.id;

export const coordinatorGuideAccountsRouter = Router();
coordinatorGuideAccountsRouter.use(requireFirebaseAuth, requireRole("COORDINATOR"));

coordinatorGuideAccountsRouter.get("/", async (request, response) => {
  try {
    const [guides, completed] = await Promise.all([
      prisma.guide.findMany({ where: { user: { role: "GUIDE" } }, select: accountSelect }),
      prisma.booking.groupBy({ by: ["guideId"], where: { status: "COMPLETED", guideId: { not: null } }, _count: { _all: true } }),
    ]);
    const completedByGuide = new Map(completed.map((group) => [group.guideId, group._count._all]));
    const items = guides
      .map((guide) => accountResponse(guide, completedByGuide.get(guide.id) ?? 0))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
    return response.status(200).json({ items });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Guide account list failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not retrieve guide accounts.");
  }
});

// Corrects the guide's name. The email is the Firebase login, so it cannot change here.
coordinatorGuideAccountsRouter.patch("/:guideId", async (request, response) => {
  const { guideId } = request.params;
  const fullName = cleanNamePart(asObject(request.body).fullName);
  if (!fullName || fullName.length > MAX_FULL_NAME_LENGTH) {
    return fail(response, 422, "VALIDATION_ERROR", "Review the guide's name and try again.", [
      fullName
        ? { field: "fullName", code: "TOO_LONG", message: `Keep the name to ${MAX_FULL_NAME_LENGTH} characters or fewer.` }
        : { field: "fullName", code: "REQUIRED", message: "Enter the guide's full name." },
    ]);
  }
  try {
    const account = await prisma.$transaction(async (tx) => {
      const guide = await findGuide(tx, guideId);
      if (!guide) return null;
      await tx.user.update({ where: { id: guide.user.id }, data: { fullName } });
      return loadAccount(tx, guideId);
    });
    if (!account) return notFound(response);
    return response.status(200).json(account);
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Guide rename failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not update the guide's name.");
  }
});

coordinatorGuideAccountsRouter.post("/:guideId/deactivate", async (request, response) => {
  const { guideId } = request.params;
  try {
    // Under the queue lock, so dispatch cannot assign this guide mid-change.
    const result = await prisma.$transaction(async (tx) => {
      await lockGuideQueue(tx);
      const guide = await findGuide(tx, guideId);
      if (!guide) return { refusal: "GUIDE_NOT_FOUND" as const };
      if (guide.user.deactivatedAt) return { refusal: "ALREADY_DEACTIVATED" as const };
      if (guide.dutyStatus === "ASSIGNED") return { refusal: "GUIDE_ON_TREK" as const };
      await tx.guide.update({ where: { id: guideId }, data: { dutyStatus: "OFF_DUTY", availableSince: null } });
      await tx.user.update({ where: { id: guide.user.id }, data: { deactivatedAt: new Date(), deactivatedById: coordinatorId(request) } });
      return { firebaseUid: guide.user.firebaseUid, account: await loadAccount(tx, guideId) };
    });
    if ("refusal" in result) {
      if (result.refusal === "GUIDE_NOT_FOUND") return notFound(response);
      if (result.refusal === "ALREADY_DEACTIVATED") return fail(response, 409, "ALREADY_DEACTIVATED", "This guide's account is already deactivated.");
      return fail(response, 409, "GUIDE_ON_TREK", "This guide is on an assigned trek. Complete the trek first.");
    }
    const loginDisabled = await setFirebaseLogin(request, result.firebaseUid, true);
    return response.status(200).json({ ...result.account, loginDisabled });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Guide deactivation failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not deactivate the guide.");
  }
});

// The guide comes back off duty and reports in from the app as usual.
coordinatorGuideAccountsRouter.post("/:guideId/reactivate", async (request, response) => {
  const { guideId } = request.params;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const guide = await findGuide(tx, guideId);
      if (!guide) return { refusal: "GUIDE_NOT_FOUND" as const };
      if (!guide.user.deactivatedAt) return { refusal: "NOT_DEACTIVATED" as const };
      await tx.user.update({ where: { id: guide.user.id }, data: { deactivatedAt: null, deactivatedById: null } });
      return { firebaseUid: guide.user.firebaseUid, account: await loadAccount(tx, guideId) };
    });
    if ("refusal" in result) {
      if (result.refusal === "GUIDE_NOT_FOUND") return notFound(response);
      return fail(response, 409, "NOT_DEACTIVATED", "This guide's account is already active.");
    }
    const loginEnabled = await setFirebaseLogin(request, result.firebaseUid, false);
    return response.status(200).json({ ...result.account, loginEnabled });
  } catch (error) {
    request.log?.error({ requestId: request.id, err: error }, "Guide reactivation failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not reactivate the guide.");
  }
});

// Permanent: removes the guide, their account request and their Firebase login,
// so the email can apply again. Refused once the guide has any history.
coordinatorGuideAccountsRouter.delete("/:guideId", async (request, response) => {
  const { guideId } = request.params;
  try {
    const result = await prisma.$transaction(async (tx) => {
      await lockGuideQueue(tx);
      const guide = await tx.guide.findFirst({ where: { id: guideId, user: { role: "GUIDE" } }, select: { ...accountSelect, user: { select: { ...accountSelect.user.select, id: true, firebaseUid: true } } } });
      if (!guide) return { refusal: "GUIDE_NOT_FOUND" as const };
      if (hasHistory(guide)) return { refusal: "GUIDE_HAS_HISTORY" as const };
      await tx.guideApplication.deleteMany({ where: { firebaseUid: guide.user.firebaseUid } });
      await tx.user.delete({ where: { id: guide.user.id } }); // the guide row cascades
      return { firebaseUid: guide.user.firebaseUid };
    });
    if ("refusal" in result) {
      if (result.refusal === "GUIDE_NOT_FOUND") return notFound(response);
      return fail(response, 409, "GUIDE_HAS_HISTORY", "This guide has trek history, so the account cannot be deleted. Deactivate it instead.");
    }
    let loginDeleted = true;
    try {
      await firebaseAuth.deleteUser(result.firebaseUid);
    } catch (error) {
      if ((error as { code?: string }).code !== "auth/user-not-found") {
        loginDeleted = false;
        request.log?.error({ requestId: request.id, err: error }, "Guide Firebase login deletion failed");
      }
    }
    return response.status(200).json({ id: guideId, loginDeleted });
  } catch (error) {
    // A foreign key (e.g. a booking assigned after the check) means history exists.
    if ((error as { code?: string }).code === "P2003") {
      return fail(response, 409, "GUIDE_HAS_HISTORY", "This guide has trek history, so the account cannot be deleted. Deactivate it instead.");
    }
    request.log?.error({ requestId: request.id, err: error }, "Guide deletion failed");
    return fail(response, 500, "INTERNAL_SERVER_ERROR", "Could not delete the guide.");
  }
});
