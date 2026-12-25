type TrailPhotoProps = {
  trail: { slug: string; name: string }
  photoUrl: string | undefined
  className?: string
  loading?: 'lazy'
}

const waterfallPath =
  'M3 5h5.5M15.5 5H21M8.5 5v10M12 4v11M15.5 5v10M3 19c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1'
const mountainPath = 'M2.5 19 9 7l4 7 2.5-4 6 9ZM7 10.8l2 1.4 1.8-1.4'

// A trail's 16:9 photo, or a panel of the same size until it has one.
export default function TrailPhoto({
  trail,
  photoUrl,
  className = '',
  loading,
}: TrailPhotoProps) {
  if (photoUrl) {
    return (
      <img
        alt={`${trail.name} trail`}
        className={`aspect-video w-full object-cover ${className}`}
        height={540}
        loading={loading}
        src={photoUrl}
        width={960}
      />
    )
  }
  return (
    <div
      className={`flex aspect-video w-full flex-col items-center justify-center gap-2 bg-linear-to-br from-[#e8f1eb] to-[#c8dcd1] text-[#477a69] ${className}`}
    >
      <svg
        aria-hidden="true"
        className="size-14"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        viewBox="0 0 24 24"
      >
        <path
          d={trail.slug.endsWith('-falls') ? waterfallPath : mountainPath}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="text-sm font-bold text-[#2f5a4b]">Photo coming soon</p>
    </div>
  )
}
