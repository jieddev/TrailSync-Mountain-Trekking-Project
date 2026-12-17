import { describe, expect, it } from 'vitest'

import { extractReferenceNumber } from './receipt-reference'

// Roughly what tesseract reads from a GCash "Sent via GCash" receipt.
const receiptText = `GCash
Sent via GCash
TrailSync Tourism Office
+63 917 123 4567
Amount 325.00
Total Amount Sent P325.00
Ref No. 5012 345 678901 Dec 17, 2026 9:41 AM`

describe('extractReferenceNumber', () => {
  it('reads the labelled reference number, dropping the spaces', () => {
    expect(extractReferenceNumber(receiptText)).toBe('5012345678901')
  })

  it('accepts the Ref. No. and Reference No. labels', () => {
    expect(extractReferenceNumber('Ref. No. 5012 345 678901')).toBe(
      '5012345678901',
    )
    expect(extractReferenceNumber('Reference No.: 5012345678901')).toBe(
      '5012345678901',
    )
    expect(extractReferenceNumber('REF NO 5012 345 678901')).toBe(
      '5012345678901',
    )
  })

  it('fixes letters OCR confuses with digits in the reference', () => {
    expect(extractReferenceNumber('Ref No. 5O12 345 67890l')).toBe(
      '5012345678901',
    )
    expect(extractReferenceNumber('Ref No. 5012 3I5 678|01')).toBe(
      '5012315678101',
    )
  })

  it('uses a single unlabelled 13-digit number', () => {
    expect(
      extractReferenceNumber('Amount 325.00\n5012 345 678901\nDec 17, 2026'),
    ).toBe('5012345678901')
  })

  it('gives up when two unlabelled numbers could be the reference', () => {
    expect(extractReferenceNumber('5012 345 678901\n6012 345 678901')).toBe(
      null,
    )
  })

  it('ignores mobile numbers, amounts and dates', () => {
    expect(
      extractReferenceNumber(
        '+63 917 123 4567\n09171234567\nAmount 1,325.00\nDec 17, 2026',
      ),
    ).toBe(null)
  })

  it('returns null for empty text', () => {
    expect(extractReferenceNumber('')).toBe(null)
  })
})
