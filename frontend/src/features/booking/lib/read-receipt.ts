import { extractReferenceNumber } from './receipt-reference'

// Reads the GCash reference number from a receipt screenshot with OCR, in the
// browser. tesseract.js is imported only here, on first use, so it stays out
// of the main bundle; its worker and English data come from its CDN, and the
// image itself never leaves the device. Any failure gives null: the hiker
// then types the number.
export async function readReferenceFromImage(
  file: File,
): Promise<string | null> {
  try {
    const { createWorker } = await import('tesseract.js')
    const worker = await createWorker('eng')
    try {
      const { data } = await worker.recognize(file)
      return extractReferenceNumber(data.text)
    } finally {
      await worker.terminate()
    }
  } catch {
    return null
  }
}
