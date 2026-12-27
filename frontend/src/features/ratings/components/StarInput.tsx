const STARS = [1, 2, 3, 4, 5]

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
      <div className="mt-2 flex">
        {STARS.map((star) => (
          <label
            className="cursor-pointer rounded-md px-1 has-disabled:cursor-not-allowed has-focus-visible:ring-2 has-focus-visible:ring-[#008755]"
            key={star}
          >
            <input
              checked={value === star}
              className="sr-only"
              name="trail-stars"
              onChange={() => onChange(star)}
              type="radio"
              value={star}
            />
            <span
              aria-hidden="true"
              className={`text-4xl leading-none ${value !== null && star <= value ? 'text-[#b97700]' : 'text-[#b5c4bc]'}`}
            >
              {value !== null && star <= value ? '★' : '☆'}
            </span>
            <span className="sr-only">
              {star} {star === 1 ? 'star' : 'stars'}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
