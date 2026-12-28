// Today's Asia/Manila date, used only for showing and checking forms; the API
// enforces its own date rules.
export function manilaTodayIso(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
