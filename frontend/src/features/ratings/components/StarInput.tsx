import { StarIcon } from './Stars'

const STARS = [
  { value: 1, meaning: 'Poor' },
  { value: 2, meaning: 'Fair' },
  { value: 3, meaning: 'Okay' },
  { value: 4, meaning: 'Good' },
  { value: 5, meaning: 'Excellent' },
]

// Radio buttons drawn as stars, so arrow keys and screen readers work as usual.
export default function StarInput({
  value,
  onChange,
  legend,
  disabled = false,
}: {
  value: number | null
  onChange: (stars: number) => void
  legend: string
  disabled?: boolean
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="text-sm leading-6 text-[#52675e]">{legend}</legend>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="-ml-1 flex">
          {STARS.map((star) => (
            <label
              className="cursor-pointer rounded-md p-1 has-disabled:cursor-not-allowed has-focus-visible:ring-2 has-focus-visible:ring-[#008755]"
              key={star.value}
            >
              <input
                checked={value === star.value}
                className="sr-only"
                name="trail-stars"
                onChange={() => onChange(star.value)}
                type="radio"
                value={star.value}
              />
              <StarIcon
                className={`size-9 transition-colors ${value !== null && star.value <= value ? 'text-[#e09a00]' : 'text-[#c3d0c9] hover:text-[#e5c67f]'}`}
              />
              <span className="sr-only">
                {star.value} {star.value === 1 ? 'star' : 'stars'}
              </span>
            </label>
          ))}
        </div>
        {value !== null && (
          <span className="text-sm font-bold text-[#173a2e]">
            {STARS[value - 1].meaning}
          </span>
        )}
      </div>
    </fieldset>
  )
}
