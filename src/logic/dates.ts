/** Dates are handled as local YYYY-MM-DD strings, so time zones and DST never shift a day. */
export function toIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, n: number): string {
  const d = fromIso(iso)
  d.setDate(d.getDate() + n)
  return toIso(d)
}

/** 0 = Monday … 6 = Sunday */
export const weekday = (iso: string) => (fromIso(iso).getDay() + 6) % 7
export const mondayOf = (iso: string) => addDays(iso, -weekday(iso))
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i))
export const today = () => toIso(new Date())

export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']

export const formatDay = (iso: string) => {
  const d = fromIso(iso)
  return `${d.getDate()}.${d.getMonth() + 1}.`
}

export const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

export const longDay = (iso: string) => `${WEEKDAYS[weekday(iso)]}, ${fromIso(iso).getDate()}. ${MONTHS[fromIso(iso).getMonth()]}`

export const addMonths = (iso: string, n: number) => {
  const d = fromIso(iso)
  return toIso(new Date(d.getFullYear(), d.getMonth() + n, 1))
}

export const weekLabel = (monday: string) => `${formatDay(monday)} bis ${formatDay(addDays(monday, 6))}`
