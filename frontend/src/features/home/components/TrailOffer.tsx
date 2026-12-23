import { Link } from 'react-router-dom'

import type { TrailClosure } from '../../../lib/trail-restrictions-api'
import type { Trail } from '../../../lib/trails-api'
import BookTrailLink from '../../booking/components/BookTrailLink'
import TrailClosureNotice from '../../booking/components/TrailClosureNotice'
import { formatMoney, totalRangeLabel } from '../../booking/lib/booking-form'
import {
  fullGroupPricePerPerson,
  groupSizeLabel,
  guideCountLabel,
} from '../../booking/lib/trail-package'
import { primaryLinkClass, secondaryLinkClass } from '../lib/ui'
import { TRAIL_PREVIEWS } from '../trail-previews'
import TrailFacts from './TrailFacts'

// Why to book a trail: its description, how far it goes, and what it costs.
export default function TrailOffer({
  trail,
  closures,
}: {
  trail: Trail
  closures: TrailClosure[]
}) {
  const preview = TRAIL_PREVIEWS.find((item) => item.id === trail.slug)

  return (
    <>
      {trail.description && (
        <p className="mt-2 text-sm leading-6 text-[#52675e]">
          {trail.description}
        </p>
      )}
      <TrailClosureNotice className="mt-4" closures={closures} />
      {preview && (
        <TrailFacts
          className="mt-4 border-t border-[#e7ece8] pt-4"
          preview={preview}
        />
      )}
      <div className="mt-auto pt-4">
        <p className="text-sm text-[#52675e]">
          <span className="text-xl font-bold text-[#173a2e]">
            {totalRangeLabel(trail)}
          </span>{' '}
          total per group, fees included
        </p>
        <p className="mt-1 text-sm text-[#52675e]">
          {groupSizeLabel(trail.package)} · {guideCountLabel(trail.package)}{' '}
          included
        </p>
        <p className="mt-1 text-sm font-semibold text-[#007e4f]">
          Only {formatMoney(fullGroupPricePerPerson(trail))} each with a full
          group of {trail.package.maximumParticipants}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <BookTrailLink className={primaryLinkClass} trail={trail} />
          <Link
            aria-label={`View details of ${trail.name}`}
            className={secondaryLinkClass}
            to={`/trails/${encodeURIComponent(trail.slug)}`}
          >
            View details
          </Link>
        </div>
      </div>
    </>
  )
}
