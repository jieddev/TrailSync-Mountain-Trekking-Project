import type { Prisma } from "@prisma/client";

import { cleanNamePart } from "./person-name.js";

// A review is a rating with a comment. It is public as soon as it is posted,
// unless a coordinator hides it.
export const MAX_COMMENT_LENGTH = 500;

export const writtenReview = { comment: { not: null } } satisfies Prisma.TrailRatingWhereInput;
export const publicReview = { ...writtenReview, hiddenAt: null } satisfies Prisma.TrailRatingWhereInput;

export const reviewerSelect = { fullName: true, firstName: true, lastName: true } satisfies Prisma.UserSelect;

export const publicReviewSelect = {
  id: true, stars: true, comment: true, commentedAt: true, user: { select: reviewerSelect },
} satisfies Prisma.TrailRatingSelect;

export const newestReviewFirst = [{ commentedAt: "desc" }, { id: "asc" }] satisfies Prisma.TrailRatingOrderByWithRelationInput[];

type Reviewer = Prisma.UserGetPayload<{ select: typeof reviewerSelect }>;

const NAME_SUFFIX = /^(jr|sr|i{1,3}|iv|v)\.?$/i;

// "Ana S.": all of a reviewer's name that the public sees. Accounts made before
// sign-up asked for name parts only have fullName.
export function reviewerName({ fullName, firstName, lastName }: Reviewer): string {
  const words = (cleanNamePart(fullName) ?? "").split(" ").filter((word, index) => index === 0 || !NAME_SUFFIX.test(word));
  const first = cleanNamePart(firstName) ?? words[0];
  const last = cleanNamePart(lastName) ?? (words.length > 1 ? words[words.length - 1] : null);
  return last ? `${first} ${[...last][0].toUpperCase()}.` : first;
}

export function publicReviewResponse(review: Prisma.TrailRatingGetPayload<{ select: typeof publicReviewSelect }>) {
  return {
    id: review.id,
    reviewer: reviewerName(review.user),
    stars: review.stars,
    comment: review.comment,
    commentedAt: review.commentedAt,
  };
}
