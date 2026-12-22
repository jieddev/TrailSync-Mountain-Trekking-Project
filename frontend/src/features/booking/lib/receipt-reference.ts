// Finds a 13-digit reference number in text read from a receipt screenshot by
// OCR. That is the format GCash prints ("Ref No. 5012 345 678901"), and hikers
// can pay an InstaPay QR from GCash; other formats are typed by the hiker.
// Returns digits only, or null when no single clear candidate is found: the
// hiker then types it, and the server validates it either way.

const REFERENCE_LENGTH = 13

// "Ref", "Ref.", "Ref No.", "Reference No.:", "Ref #", followed by the digit
// groups. O, I, l and | are kept because OCR mistakes them for 0 and 1.
const LABELLED =
  /\bref(?:erence)?\.?\s*(?:no\.?|number|#)?\s*:?\s*([0-9OoIl| ]+)/gi

const OCR_DIGITS: Record<string, string> = {
  O: '0',
  o: '0',
  I: '1',
  l: '1',
  '|': '1',
}

// Adds digit groups until there are exactly 13 digits. Anything that does not
// land on 13 (a time right after the number, say) is not a reference.
function referenceFromGroups(groups: string[]) {
  let digits = ''
  for (const group of groups) {
    digits += group
    if (digits.length >= REFERENCE_LENGTH) break
  }
  return digits.length === REFERENCE_LENGTH ? digits : null
}

function labelledReference(text: string) {
  for (const match of text.matchAll(LABELLED)) {
    const groups = match[1]
      .trim()
      .split(/ +/)
      .map((group) => group.replace(/[OoIl|]/g, (char) => OCR_DIGITS[char]))
    if (groups.some((group) => !/^\d+$/.test(group))) continue
    const reference = referenceFromGroups(groups)
    if (reference) return reference
  }
  return null
}

// Without a label, accept a 13-digit run (groups split by single spaces) only
// when it is the only one, so phone numbers and amounts are never picked.
function unlabelledReference(text: string) {
  const candidates = new Set<string>()
  for (const line of text.split(/\r?\n/)) {
    for (const run of line.match(/(?<![\d+.,])\d+(?: \d+)*(?![\d.,])/g) ?? []) {
      const digits = run.replace(/ /g, '')
      if (digits.length === REFERENCE_LENGTH) candidates.add(digits)
    }
  }
  return candidates.size === 1 ? [...candidates][0] : null
}

export function extractReferenceNumber(text: string): string | null {
  return labelledReference(text) ?? unlabelledReference(text)
}
