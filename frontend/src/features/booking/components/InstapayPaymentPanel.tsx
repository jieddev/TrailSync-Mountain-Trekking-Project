import type { PaymentMethod } from '../../../lib/trails-api'

type InstapayPaymentPanelProps = {
  method: PaymentMethod
}

// The InstaPay QR code. TrailSync only shows it: hikers pay in their own bank
// or e-wallet app, and no money passes through the system.
export default function InstapayPaymentPanel({
  method,
}: InstapayPaymentPanelProps) {
  return (
    <div className="rounded-xl border border-[#c8d7cf] bg-[#f7faf8] p-4">
      <p className="text-sm font-bold text-[#173a2e]">Pay with InstaPay</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-center">
        <figure className="justify-self-center text-center">
          <img
            alt="InstaPay QR code"
            className="size-48 rounded-lg border border-[#d5e1da] bg-white p-1"
            height={192}
            src={method.qrImagePath}
            width={192}
          />
          <figcaption className="pt-2 text-xs">
            <a
              className="font-bold text-[#007e4f] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
              download="TrailSync-InstaPay-QR.png"
              href={method.qrImagePath}
            >
              Save QR image
            </a>
          </figcaption>
        </figure>
        <div className="text-sm leading-6 text-[#52675e]">
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Scan the QR code with any bank or e-wallet app that supports
              InstaPay. Booking on your phone? Save the image and upload it in
              that app.
            </li>
            <li>Enter the amount for the payment option you chose.</li>
            <li>Take a screenshot of the receipt and upload it below.</li>
          </ol>
          <p className="mt-3 text-xs leading-5 text-[#70857b]">
            TrailSync doesn’t process or hold your payment. A tourism
            coordinator checks your receipt before confirming.
          </p>
        </div>
      </div>
    </div>
  )
}
