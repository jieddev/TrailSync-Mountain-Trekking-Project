const starPath =
  'M12 2.2l3.02 6.12 6.75.98-4.89 4.76 1.16 6.73L12 17.61l-6.04 3.18 1.16-6.73L2.23 9.3l6.75-.98z'

export function StarIcon({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="currentColor"
      viewBox="0 0 24 24"
    >
      <path d={starPath} />
    </svg>
  )
}

// Five stars filled to the value, so 4.4 fills part of the last one. Only a
// picture: the text beside it gives the number.
export default function Stars({
  value,
  size = 'size-4',
  className = '',
}: {
  value: number
  size?: string
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 gap-0.5 ${className}`}
    >
      {[0, 1, 2, 3, 4].map((index) => {
        const filled = Math.min(1, Math.max(0, value - index))
        return (
          <span className={`relative ${size}`} key={index}>
            <StarIcon className="size-full text-[#d3ddd7]" />
            <span
              className="absolute inset-y-0 left-0 overflow-hidden"
              style={{ width: `${filled * 100}%` }}
            >
              <StarIcon className={`${size} max-w-none text-[#e09a00]`} />
            </span>
          </span>
        )
      })}
    </span>
  )
}
