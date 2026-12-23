import { type KeyboardEvent, useEffect, useRef, useState } from 'react'

import {
  type AddressSuggestion,
  fetchAddressSuggestions,
  MIN_ADDRESS_QUERY_LENGTH,
  preloadAddressSuggestions,
} from '../../../lib/address-suggestions'

const SEARCH_DELAY_MS = 300

type AddressComboboxProps = {
  error?: string
  id: string
  label: string
  name: string
  onChange: (address: string) => void
  placeholder?: string
  value: string
}

// Address box with Google place suggestions. Typed text is always accepted;
// without suggestions it is a plain text box.
export default function AddressCombobox({
  error,
  id,
  label,
  name,
  onChange,
  placeholder,
  value,
}: AddressComboboxProps) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [activeIndex, setActiveIndex] = useState(-1)
  const timer = useRef<number | undefined>(undefined)
  // Raised on every change so a late response to older text is ignored.
  const searchId = useRef(0)
  const isOpen = suggestions.length > 0
  const errorId = `${id}-error`
  const listId = `${id}-suggestions`
  const optionId = (index: number) => `${listId}-${index}`

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function close() {
    window.clearTimeout(timer.current)
    searchId.current += 1
    setSuggestions([])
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
      setSuggestions(results)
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
      <label
        className="mb-2 block text-sm font-bold text-[#173a2e]"
        htmlFor={id}
      >
        {label}
      </label>
      <div className="relative">
        <input
          aria-activedescendant={
            isOpen && activeIndex >= 0 ? optionId(activeIndex) : undefined
          }
          aria-autocomplete="list"
          aria-controls={isOpen ? listId : undefined}
          aria-describedby={errorId}
          aria-expanded={isOpen}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          className="block w-full rounded-xl border border-[#c8d7cf] bg-white px-4 py-3 text-[#173a2e] outline-none transition placeholder:text-[#83958c] focus:border-[#008755] focus:ring-2 focus:ring-[#008755]/15"
          id={id}
          name={name}
          onBlur={close}
          onChange={(event) => handleType(event.target.value)}
          onFocus={preloadAddressSuggestions}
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
                  key={suggestion.id}
                  onClick={() => select(suggestion)}
                  role="option"
                >
                  <span className="font-semibold text-[#173a2e]">
                    {suggestion.mainText}
                  </span>
                  {suggestion.secondaryText && (
                    <span className="text-[#52675e]">
                      {' '}
                      {suggestion.secondaryText}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {/* Google requires this attribution inside the list, unaltered. */}
            <p
              className="border-t border-[#e7ece8] px-4 py-2 text-right font-[Roboto,sans-serif] text-xs font-normal tracking-normal whitespace-nowrap text-[#5e5e5e]"
              translate="no"
            >
              Google Maps
            </p>
          </div>
        )}
      </div>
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
