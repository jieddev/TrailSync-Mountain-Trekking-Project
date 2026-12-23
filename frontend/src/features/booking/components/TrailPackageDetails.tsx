import type { Trail } from '../../../lib/trails-api'
import { formatMoney, totalRangeLabel } from '../lib/booking-form'
import { groupSizeLabel, guideCountLabel } from '../lib/trail-package'

// Group size, guides, price, fees and the total the group pays.
export default function TrailPackageDetails({ trail }: { trail: Trail }) {
  const hasFees =
    trail.fees.garbage +
      trail.fees.environmental +
      trail.fees.entrancePerPerson >
    0
  const money = (amount: number) =>
    formatMoney({ amount, currency: trail.package.price.currency })

  return (
    <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-[#e7ece8] pt-4 text-sm">
      <div>
        <dt className="font-semibold text-[#70857b]">Group size</dt>
        <dd className="mt-1 text-lg font-bold text-[#173a2e]">
          {groupSizeLabel(trail.package)}
        </dd>
      </div>
      <div>
        <dt className="font-semibold text-[#70857b]">Guide</dt>
        <dd className="mt-1 text-lg font-bold text-[#173a2e]">
          {guideCountLabel(trail.package)}
        </dd>
      </div>
      <div>
        <dt className="font-semibold text-[#70857b]">Package price</dt>
        <dd className="mt-1 text-lg font-bold text-[#173a2e]">
          {formatMoney(trail.package.price)}
        </dd>
      </div>
      <div>
        <dt className="font-semibold text-[#70857b]">
          Downpayment{hasFees && ' from'} (
          {trail.paymentRequirement.downpaymentPercent}% of total)
        </dt>
        <dd className="mt-1 text-lg font-bold text-[#173a2e]">
          {formatMoney(trail.paymentRequirement)}
        </dd>
      </div>
      <div className="col-span-2 rounded-xl bg-[#f1f8f4] p-4">
        <dt className="font-semibold text-[#52675e]">Total amount</dt>
        <dd className="mt-1 text-2xl font-bold text-[#002d20]">
          {totalRangeLabel(trail)}
        </dd>
        {trail.fees.entrancePerPerson > 0 && (
          <dd className="mt-1 text-[#52675e]">
            For 1 to {trail.package.maximumParticipants} people, fees included
          </dd>
        )}
      </div>
      {hasFees && (
        <div className="col-span-2">
          <dt className="sr-only">Additional fees</dt>
          <dd className="text-[#52675e]">
            Package price plus {money(trail.fees.garbage)} garbage fee,{' '}
            {money(trail.fees.environmental)} environmental fee and{' '}
            {money(trail.fees.entrancePerPerson)} entrance fee per person
          </dd>
        </div>
      )}
    </dl>
  )
}
