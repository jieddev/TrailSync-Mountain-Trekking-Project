import { type KeyboardEvent, useEffect, useRef, useState } from 'react'

import {
  type AddressSuggestion,
  fetchAddressSuggestions,
  MIN_ADDRESS_QUERY_LENGTH,
} from '../../../lib/address-suggestions'

const SEARCH_DELAY_MS = 300

const defaultStyles = {
  label: 'mb-2 block text-sm font-bold text-[#173a2e]',
  input:
    'block w-full rounded-xl border border-[#c8d7cf] bg-white px-4 py-3 text-[#173a2e] outline-none transition placeholder:text-[#83958c] focus:border-[#008755] focus:ring-2 focus:ring-[#008755]/15',
  message: 'min-h-5 pt-1 text-sm',
  error: 'text-rose-600',
}

type AddressComboboxProps = {
  error?: string
  id: string
  label: string
  name: string
  onChange: (address: string) => void
  placeholder?: string
  // Classes that match the box to the form it is in.
  styles?: typeof defaultStyles
  value: string
}

// Address box that suggests Philippine places. Typed text is always accepted;
// without suggestions it is a plain text box.
export default function AddressCombobox({
  error,
  id,
  label,
  name,
  onChange,
  placeholder,
  styles = defaultStyles,
  value,
}: AddressComboboxProps) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [hasNoMatch, setHasNoMatch] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const timer = useRef<number | undefined>(undefined)
  // Raised on every change so a late response to older text is ignored.
  const searchId = useRef(0)
  const isOpen = suggestions.length > 0
  const messageId = `${id}-message`
  const listId = `${id}-suggestions`
  const hint = hasNoMatch
    ? 'No matching place found. You can still type your full address.'
    : value.trim().length < MIN_ADDRESS_QUERY_LENGTH
      ? `Type at least ${MIN_ADDRESS_QUERY_LENGTH} letters, then choose your place.`
      : ''
  const optionId = (index: number) => `${listId}-${index}`

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function close() {
    window.clearTimeout(timer.current)
    searchId.current += 1
    setSuggestions([])
    setHasNoMatch(false)
    setActiveIndex(-1)
  }

  function handleType(address: string) {
    onChange(address)
    if (address.trim().length < MIN_ADDRESS_QUERY_LENGTH) {
      close()
      return
    }
    window.clearTimeout(timer.current)
    searchId.current += 1
    setActiveIndex(-1)
    const currentSearch = searchId.current
    timer.current = window.setTimeout(async () => {
      const results = await fetchAddressSuggestions(address)
      if (currentSearch !== searchId.current) return
      setSuggestions(results ?? [])
      setHasNoMatch(results?.length === 0)
      setActiveIndex(-1)
    }, SEARCH_DELAY_MS)
  }

  function select(suggestion: AddressSuggestion) {
    onChange(suggestion.text)
    close()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!isOpen) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((activeIndex + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(
        activeIndex <= 0 ? suggestions.length - 1 : activeIndex - 1,
      )
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      // Picks the suggestion instead of submitting the form.
      event.preventDefault()
      select(suggestions[activeIndex])
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    }
  }

  return (
    <div>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input
          aria-activedescendant={
            isOpen && activeIndex >= 0 ? optionId(activeIndex) : undefined
          }
          aria-autocomplete="list"
          aria-controls={isOpen ? listId : undefined}
          aria-describedby={messageId}
          aria-expanded={isOpen}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          className={styles.input}
          id={id}
          name={name}
          onBlur={close}
          onChange={(event) => handleType(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          role="combobox"
          type="text"
          value={value}
        />
        {isOpen && (
          <div
            className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-[#c8d7cf] bg-white shadow-lg"
            // Keeps focus in the input, so a click isn't lost to its blur.
            onMouseDown={(event) => event.preventDefault()}
          >
            <ul aria-label={`${label} suggestions`} id={listId} role="listbox">
              {suggestions.map((suggestion, index) => (
                <li
                  aria-selected={index === activeIndex}
                  className={`cursor-pointer px-4 py-2.5 text-sm hover:bg-[#f1f8f4] ${index === activeIndex ? 'bg-[#f1f8f4]' : ''}`}
                  id={optionId(index)}
                  key={suggestion.text}
                  onClick={() => select(suggestion)}
                  role="option"
                >
                  <span className="font-semibold text-[#173a2e]">
                    {suggestion.name}
                  </span>
                  {suggestion.within && (
                    <span className="text-[#52675e]"> {suggestion.within}</span>
                  )}
                </li>
              ))}
            </ul>
            {/* The PSA asks to be acknowledged as the source. */}
            <p className="border-t border-[#e7ece8] px-4 py-2 text-xs text-[#52675e]">
              Source: Philippine Statistics Authority (PSGC)
            </p>
          </div>
        )}
      </div>
      <p
        aria-live="polite"
        className={`${styles.message} ${error ? styles.error : 'text-[#52675e]'}`}
        id={messageId}
      >
        {error || hint}
      </p>
    </div>
  )
}
