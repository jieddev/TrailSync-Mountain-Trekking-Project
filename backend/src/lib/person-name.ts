// A hiker's name as entered at sign-up. Middle name and suffix are optional.
export type NameParts = {
  firstName: string;
  middleName: string | null;
  lastName: string;
  suffix: string | null;
};

export const NAME_PART_MAX_LENGTH = 50;
export const SUFFIX_MAX_LENGTH = 10;

// Trims and collapses inner spaces; a blank part becomes null.
export function cleanNamePart(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/\s+/g, " ");
  return cleaned || null;
}

// "Juan Santos Dela Cruz Jr.": the parts that are present, in order.
export function composeFullName(parts: NameParts): string {
  return [parts.firstName, parts.middleName, parts.lastName, parts.suffix]
    .map(cleanNamePart)
    .filter((part): part is string => part !== null)
    .join(" ");
}

const PART_RULES = [
  { field: "firstName", label: "First name", required: true, max: NAME_PART_MAX_LENGTH },
  { field: "middleName", label: "Middle name", required: false, max: NAME_PART_MAX_LENGTH },
  { field: "lastName", label: "Last name", required: true, max: NAME_PART_MAX_LENGTH },
  { field: "suffix", label: "Suffix", required: false, max: SUFFIX_MAX_LENGTH },
] as const;

// Every bad name part, with messages that can be shown beside a form's fields.
export function namePartErrors(body: Record<string, unknown>): { field: keyof NameParts; code: string; message: string }[] {
  return PART_RULES.flatMap(({ field, label, required, max }) => {
    const value = body[field];
    if (value !== undefined && value !== null && typeof value !== "string") return [{ field, code: "INVALID_TYPE", message: `${label} must be text.` }];
    const cleaned = cleanNamePart(value);
    if (!cleaned) return required ? [{ field, code: "REQUIRED", message: `${label} is required.` }] : [];
    return cleaned.length > max ? [{ field, code: "TOO_LONG", message: `${label} must be at most ${max} characters.` }] : [];
  });
}

// Reads the name parts from a request body. Returns an error message for the first bad part.
export function parseNameParts(body: Record<string, unknown>): { parts: NameParts } | { error: string } {
  const firstName = cleanNamePart(body.firstName);
  const middleName = cleanNamePart(body.middleName);
  const lastName = cleanNamePart(body.lastName);
  const suffix = cleanNamePart(body.suffix);

  for (const [field, value] of [["middleName", body.middleName], ["suffix", body.suffix]] as const) {
    if (value !== undefined && value !== null && typeof value !== "string") {
      return { error: `${field} must be a string when given.` };
    }
  }
  if (!firstName) return { error: "firstName is required and must be a non-empty string." };
  if (!lastName) return { error: "lastName is required and must be a non-empty string." };
  for (const [field, value, max] of [
    ["firstName", firstName, NAME_PART_MAX_LENGTH],
    ["middleName", middleName, NAME_PART_MAX_LENGTH],
    ["lastName", lastName, NAME_PART_MAX_LENGTH],
    ["suffix", suffix, SUFFIX_MAX_LENGTH],
  ] as const) {
    if (value && value.length > max) return { error: `${field} must be at most ${max} characters.` };
  }

  return { parts: { firstName, middleName, lastName, suffix } };
}
