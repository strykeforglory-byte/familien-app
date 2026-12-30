import { addDays, fromIso, toIso, weekday } from './dates'

/** Easter Sunday (Gregorian calendar, Meeus/Jones/Butcher). */
export function easter(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114
  return toIso(new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1))
}

const FIXED: Record<string, string> = {
  '01-01': 'Neujahr', '01-06': 'Heilige Drei Könige', '05-01': 'Staatsfeiertag', '08-15': 'Mariä Himmelfahrt', '10-26': 'Nationalfeiertag',
  '11-01': 'Allerheiligen', '12-08': 'Mariä Empfängnis', '12-25': 'Christtag', '12-26': 'Stefanitag',
}

/** Name of the Austrian public holiday on this day, if any. */
export function publicHoliday(iso: string): string | undefined {
  const fixed = FIXED[iso.slice(5)]
  if (fixed) return fixed
  const e = easter(Number(iso.slice(0, 4)))
  if (iso === addDays(e, 1)) return 'Ostermontag'
  if (iso === addDays(e, 39)) return 'Christi Himmelfahrt'
  if (iso === addDays(e, 50)) return 'Pfingstmontag'
  if (iso === addDays(e, 60)) return 'Fronleichnam'
  return undefined
}

/** The nth Monday of a month (1 = January). */
function monday(year: number, month: number, nth: number): string {
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  return addDays(first, ((7 - weekday(first)) % 7) + 7 * (nth - 1))
}

/**
 * School holidays in Styria, calculated from § 2 Steiermärkisches Schulzeit-Ausführungsgesetz, for schools
 * without lessons on Saturdays. Days a school declares free itself are not known here.
 */
export function schoolBreak(iso: string): string | undefined {
  const year = fromIso(iso).getFullYear()
  const day = iso.slice(5)
  const within = (from: string, to: string) => iso >= from && iso <= to
  const e = easter(year)

  if (day >= '12-24' || day <= '01-06' || (day === '12-23' && weekday(iso) === 0)) return 'Weihnachtsferien'
  const winter = monday(year, 2, 3)
  if (within(winter, addDays(winter, 5))) return 'Semesterferien'
  if (within(addDays(e, -8), addDays(e, 1))) return 'Osterferien'
  if (within(addDays(e, 48), addDays(e, 50))) return 'Pfingstferien'
  // The first Saturday from 5 July until the second Monday in September.
  const july = `${year}-07-05`
  if (within(addDays(july, (5 - weekday(july) + 7) % 7), addDays(monday(year, 9, 2), -1))) return 'Sommerferien'
  if (day >= '10-27' && day <= '10-31') return 'Herbstferien'
  if (day === '03-19') return 'Josefitag, schulfrei'
  if (day === '11-02') return 'Allerseelen, schulfrei'
  if (iso === addDays(e, 40) || iso === addDays(e, 61)) return 'Schulfreier Freitag'
  return undefined
}

export const dayName = (iso: string) => publicHoliday(iso) ?? schoolBreak(iso)
