import type { TrailPreview } from '../trail-previews'

type TrailFactsProps = {
  preview: Pick<TrailPreview, 'distanceKm' | 'highestPointM'>
  className?: string
}

// How far and how high the recorded route goes. Approximate until the routes
// are verified.
export default function TrailFacts({
  preview,
  className = '',
}: TrailFactsProps) {
  return (
    <dl className={`grid grid-cols-2 gap-3 text-sm ${className}`}>
      <div>
        <dt className="font-semibold text-[#70857b]">Distance, one way</dt>
        <dd className="mt-1 text-lg font-bold text-[#173a2e]">
          About {preview.distanceKm.toFixed(1)} km
        </dd>
      </div>
      <div>
        <dt className="font-semibold text-[#70857b]">Highest recorded point</dt>
        <dd className="mt-1 text-lg font-bold text-[#173a2e]">
          About {preview.highestPointM.toLocaleString('en-PH')} m
        </dd>
      </div>
    </dl>
  )
}
