import { START_TIMES } from '../lib/booking-form'

type StartTimeFieldProps = {
  error?: string
  id: string
  label: string
  onChange: (startTime: string) => void
  value: string
}

// The hours a trek can start, styled like AuthFormField beside it.
export default function StartTimeField({
  error,
  id,
  label,
  onChange,
  value,
}: StartTimeFieldProps) {
  const errorId = `${id}-error`

  return (
    <div>
      <label
        className="mb-2 block text-sm font-bold text-[#173a2e]"
        htmlFor={id}
      >
        {label}
      </label>
      <select
        aria-describedby={errorId}
        aria-invalid={Boolean(error)}
        className="block h-[50px] w-full rounded-xl border border-[#c8d7cf] bg-white px-4 text-[#173a2e] outline-none transition focus:border-[#008755] focus:ring-2 focus:ring-[#008755]/15"
        id={id}
        name="scheduledTime"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">Select a start time</option>
        {START_TIMES.map((time) => (
          <option key={time.value} value={time.value}>
            {time.label}
          </option>
        ))}
      </select>
      <p
        aria-live="polite"
        className="min-h-5 pt-1 text-sm text-rose-600"
        id={errorId}
      >
        {error}
      </p>
    </div>
  )
}
