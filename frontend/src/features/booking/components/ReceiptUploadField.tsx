import { useEffect, useId, useRef, useState } from 'react'

import AuthFormField from '../../auth/components/AuthFormField'
import { RECEIPT_TYPES } from '../lib/booking-form'
import { readReferenceFromImage } from '../lib/read-receipt'

type OcrStatus = 'idle' | 'reading' | 'filled' | 'not-found'

type ReceiptUploadFieldProps = {
  receipt: File | null
  referenceNumber: string
  onReceiptChange: (file: File | null) => void
  onReferenceNumberChange: (value: string) => void
  receiptError?: string
  referenceNumberError?: string
  // True when payments are live: the coordinator matches the reference number
  // against the GCash account's transaction history.
  referenceRequired?: boolean
  idPrefix?: string
}

// Picks the GCash receipt screenshot and shows a preview before sending.
export default function ReceiptUploadField({
  receipt,
  referenceNumber,
  onReceiptChange,
  onReferenceNumberChange,
  receiptError,
  referenceNumberError,
  referenceRequired = false,
  idPrefix = 'payment',
}: ReceiptUploadFieldProps) {
  const generatedId = useId()
  const inputId = `${idPrefix}-receipt-${generatedId}`
  const errorId = `${inputId}-error`
  // The preview URL is made when a file is picked (not in an effect) and is
  // shown only while that file is still the selected one.
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(
    null,
  )
  const latestUrl = useRef('')
  const previewUrl = preview && preview.file === receipt ? preview.url : ''
  // Reading the reference number from the screenshot (OCR). Only the file
  // still selected may fill the field, and never over a number the hiker typed.
  const [ocr, setOcr] = useState<OcrStatus>('idle')
  const readingFile = useRef<File | null>(null)
  const autoFilled = useRef('')
  const currentReference = useRef(referenceNumber)

  useEffect(() => {
    currentReference.current = referenceNumber
  }, [referenceNumber])

  useEffect(
    () => () => {
      if (latestUrl.current) URL.revokeObjectURL(latestUrl.current)
    },
    [],
  )

  async function readReference(file: File) {
    readingFile.current = file
    setOcr('reading')
    const found = await readReferenceFromImage(file)
    if (readingFile.current !== file) return
    const typed = currentReference.current.trim()
    if (typed && typed !== autoFilled.current) {
      setOcr('idle')
    } else if (found) {
      autoFilled.current = found
      onReferenceNumberChange(found)
      setOcr('filled')
    } else {
      setOcr('not-found')
    }
  }

  function handleFile(file: File | null) {
    if (latestUrl.current) URL.revokeObjectURL(latestUrl.current)
    latestUrl.current = file ? URL.createObjectURL(file) : ''
    setPreview(file ? { file, url: latestUrl.current } : null)
    onReceiptChange(file)
    if (file && RECEIPT_TYPES.includes(file.type)) {
      void readReference(file)
    } else {
      readingFile.current = null
      setOcr('idle')
    }
  }

  function handleReferenceChange(value: string) {
    // Once the hiker edits the number, it is theirs: drop the OCR note.
    if (value !== autoFilled.current) setOcr('idle')
    onReferenceNumberChange(value)
  }

  const defaultHint = referenceRequired
    ? 'The 13-digit Ref. No. on your GCash receipt.'
    : 'Optional. The 13-digit Ref. No. on your GCash receipt.'
  const referenceHint = {
    idle: defaultHint,
    reading: 'Reading the reference number from your screenshot…',
    filled: 'Filled in from your screenshot. Check it matches your receipt.',
    'not-found':
      'We couldn’t read it. Type the 13-digit Ref. No. from your receipt.',
  }[ocr]

  return (
    <div className="grid gap-2">
      <div>
        <label
          className="mb-2 block text-sm font-bold text-[#173a2e]"
          htmlFor={inputId}
        >
          GCash receipt screenshot
        </label>
        <div
          className={`flex flex-col gap-3 rounded-xl border border-dashed p-4 sm:flex-row sm:items-center ${receiptError ? 'border-rose-300 bg-rose-50/40' : 'border-[#c8d7cf] bg-white'}`}
        >
          {previewUrl ? (
            <img
              alt="Preview of the selected receipt"
              className="h-28 w-20 shrink-0 rounded-md border border-[#e7ece8] object-cover"
              src={previewUrl}
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-28 w-20 shrink-0 items-center justify-center rounded-md bg-[#f3f6f2] text-xs text-[#83958c]"
            >
              No image
            </div>
          )}
          <div className="min-w-0 text-sm">
            <input
              accept={RECEIPT_TYPES.join(',')}
              aria-describedby={errorId}
              aria-invalid={Boolean(receiptError)}
              className="block w-full text-sm text-[#52675e] file:mr-3 file:rounded-lg file:border file:border-[#d5e1da] file:bg-white file:px-3 file:py-2 file:text-sm file:font-bold file:text-[#007e4f] hover:file:bg-[#f3f6f2]"
              id={inputId}
              onChange={(event) => handleFile(event.target.files?.[0] ?? null)}
              type="file"
            />
            <p className="pt-2 text-xs text-[#70857b]">
              {receipt
                ? `${receipt.name} · ${(receipt.size / 1024 / 1024).toFixed(2)} MB`
                : 'JPG, PNG or WebP, up to 5 MB.'}
            </p>
          </div>
        </div>
        <p
          aria-live="polite"
          className="min-h-5 pt-1 text-sm text-rose-600"
          id={errorId}
        >
          {receiptError}
        </p>
      </div>
      <AuthFormField
        autoComplete="off"
        error={referenceNumberError}
        hint={referenceHint}
        id={`${idPrefix}-reference-number`}
        inputMode="numeric"
        label={
          referenceRequired
            ? 'GCash reference number'
            : 'GCash reference number (optional)'
        }
        name="referenceNumber"
        onChange={(event) => handleReferenceChange(event.target.value)}
        type="text"
        value={referenceNumber}
      />
    </div>
  )
}
