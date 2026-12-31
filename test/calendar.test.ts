import { describe, expect, it } from 'vitest'
import { exportFile, importFile } from '../src/backup'
import { changeDay, taskPersons, dayWithCancelled, extrasOf, occurrencesOn, OPEN, rideOf, sortTasks } from '../src/logic/calendar'
import { addDays, addMonths } from '../src/logic/dates'
import { easter, publicHoliday, schoolBreak } from '../src/logic/holidays'
import { remindersFor } from '../src/logic/reminders'
import { encrypt, fromBase64Url, toBase64Url } from '../src/push/encrypt'
import { memoryStore } from '../src/store/memoryStore'
import { DEFAULT_SLOTS, type CalendarEvent, type Data, type Person } from '../src/types'

// Invented family and times; no real data in this public repository.
const person = (id: string, name: string, kind: Person['kind'] = 'child'): Person => ({ id, name, kind, portion: 1, likes: [], avoids: [], except: [] })
const persons = [person('a', 'Alex', 'adult'), person('m', 'Mia'), person('t', 'Tom')]
const event = (over: Partial<CalendarEvent>): CalendarEvent => ({ id: 'e', title: 'Termin', persons: ['m'], date: '2027-01-11', pack: [], ...over })
const school = event({ id: 's', title: 'Schule', weekdays: [0, 1, 2, 3, 4], start: '08:00', end: '13:00', pause: 'school', pack: [{ what: 'Jause' }, { what: 'Turnsachen', weekdays: [1] }] })
const data = (over: Partial<Data> = {}): Data => ({
  household: { id: 'h', name: 'Test', members: [], slots: DEFAULT_SLOTS, staples: [] },
  persons, recipes: [], entries: [], extras: [], checks: {}, events: [], tasks: [], shops: [], shopItems: [], devices: [], packed: {}, ...over,
})
const range = (from: string, to: string) => { const all = []; for (let d = from; d <= to; d = addDays(d, 1)) all.push(d); return all }

describe('holidays in Styria', () => {
  it('knows the public holidays', () => {
    expect([2026, 2027, 2028, 2038].map(easter)).toEqual(['2026-04-05', '2027-03-28', '2028-04-16', '2038-04-25'])
    expect(range('2027-01-01', '2027-12-31').filter(publicHoliday)).toEqual([
      '2027-01-01', '2027-01-06', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-17', '2027-05-27', '2027-08-15', '2027-10-26', '2027-11-01', '2027-12-08', '2027-12-25', '2027-12-26',
    ])
  })
  it('matches the official calendar for 2026/27', () => {
    const of = (name: string) => { const days = range('2026-09-01', '2027-09-30').filter((d) => schoolBreak(d) === name); return [days[0], days.at(-1)] }
    expect(of('Herbstferien')).toEqual(['2026-10-27', '2026-10-31'])
    expect(of('Weihnachtsferien')).toEqual(['2026-12-24', '2027-01-06'])
    expect(of('Semesterferien')).toEqual(['2027-02-15', '2027-02-20'])
    expect(of('Osterferien')).toEqual(['2027-03-20', '2027-03-29'])
    expect(of('Pfingstferien')).toEqual(['2027-05-15', '2027-05-17'])
    expect(range('2027-07-01', '2027-09-30').filter(schoolBreak)).toEqual(range('2027-07-10', '2027-09-12'))
    expect(schoolBreak('2026-09-13')).toBe('Sommerferien')
    expect(schoolBreak('2026-09-14')).toBeUndefined()
    expect(schoolBreak('2027-03-19')).toContain('schulfrei')
  })
})

describe('events', () => {
  const on = (e: CalendarEvent, d: string) => occurrencesOn([e], d).length === 1
  it('repeats weekly and pauses as chosen', () => {
    expect(on(school, '2027-01-08')).toBe(false) // before the first day
    expect(on(school, '2027-01-16')).toBe(false) // Saturday
    expect(on(school, '2027-02-12')).toBe(true)
    expect(on(school, '2027-02-16')).toBe(false) // school holidays
    expect(on({ ...school, pause: 'holidays' }, '2027-02-16')).toBe(true)
    expect(on({ ...school, pause: 'holidays' }, '2027-05-06')).toBe(false)
    expect(on({ ...school, pause: undefined }, '2027-05-06')).toBe(true)
    expect(on({ ...school, until: '2027-01-20' }, '2027-01-21')).toBe(false)
  })
  it('covers single and longer events', () => {
    expect(on(event({}), '2027-01-11')).toBe(true)
    expect(on(event({}), '2027-01-18')).toBe(false)
    expect(on(event({ endDate: '2027-01-13' }), '2027-01-13')).toBe(true)
    expect(on(event({ endDate: '2027-01-13' }), '2027-01-14')).toBe(false)
  })
  it('changes one day without touching the others', () => {
    const tuesday = '2027-01-12'
    const change = (e: CalendarEvent, c: Parameters<typeof changeDay>[1]) => changeDay(dayWithCancelled([e], tuesday)[0], c)
    let e = change(school, { fetch: 'a', end: '12:00' })
    e = change(e, { pack: ['Lineal'] })
    const [o] = occurrencesOn([e], tuesday)
    expect(o).toMatchObject({ fetch: 'a', start: '08:00', end: '12:00' })
    expect(o.pack.map((p) => p.what)).toEqual(['Jause', 'Turnsachen', 'Lineal'])
    expect(extrasOf(o)).toEqual(['Lineal'])
    const [next] = occurrencesOn([e], '2027-01-13')
    expect(next).toMatchObject({ fetch: '', end: '13:00' })
    expect(next.pack.map((p) => p.what)).toEqual(['Jause'])
    e = change(e, { off: true })
    expect(on(e, tuesday)).toBe(false)
    expect(dayWithCancelled([e], tuesday)[0].off).toBe(true)
    expect(on(change(e, { off: false }), tuesday)).toBe(true)
  })
  it('changes a single event directly', () => {
    const [o] = occurrencesOn([event({ pack: [{ what: 'Buch' }] })], '2027-01-11')
    expect(changeDay(o, { bring: 'a' })).toMatchObject({ bring: 'a' })
    expect(changeDay(o, { pack: [...extrasOf(o), 'Stift'] }).pack).toEqual([{ what: 'Buch' }, { what: 'Stift' }])
  })
  it('opens a ride again when the person is gone', () => {
    expect(rideOf('a', persons)).toBe('a')
    expect(rideOf('x', persons)).toBe(OPEN)
    expect(rideOf('', persons)).toBe('')
  })
})

describe('reminders', () => {
  const both = { evening: '19:00', morning: '06:30' }
  const local = (s: string) => new Date(s).getTime()
  it('come the evening before and on the same morning, without what is packed', () => {
    const swim = event({ id: 'w', title: 'Schwimmen', persons: ['m', 't'], date: '2027-01-12', pack: [{ what: 'Badetuch' }, { what: 'Brille' }], fetch: OPEN })
    const d = data({ events: [swim], packed: { '2027-01-12': { 'w|Brille': true } }, tasks: [{ id: '1', title: 'Formular', due: '2027-01-12', done: false, createdAt: 1 }, { id: '2', title: 'Alt', due: '2027-01-12', done: true, createdAt: 1 }] })
    const list = remindersFor(d, both, new Date('2027-01-11T12:00'))
    expect(list).toEqual([
      { at: local('2027-01-11T19:00'), title: 'Für morgen einpacken', body: 'Mia und Tom: Badetuch\nNoch offen: Schwimmen (abholen)\nZu erledigen: Formular', tag: '2027-01-12' },
      { at: local('2027-01-12T06:30'), title: 'Heute mitnehmen', body: list[0].body, tag: '2027-01-12' },
    ])
    expect(remindersFor(d, { evening: '', morning: '06:30' }, new Date('2027-01-11T12:00'))).toHaveLength(1)
    expect(remindersFor(d, both, new Date('2027-01-11T19:00:01'))).toHaveLength(1)
  })
  it('stay silent on days without anything to pack or in the holidays', () => {
    expect(remindersFor(data({ events: [event({})] }), both, new Date('2027-01-10T12:00'))).toEqual([])
    const days = new Set(remindersFor(data({ events: [school] }), both, new Date('2027-02-10T12:00')).map((r) => r.tag))
    expect([...days].slice(0, 4)).toEqual(['2027-02-11', '2027-02-12', '2027-02-22', '2027-02-23'])
  })
  it('keep the clock time when daylight saving starts', () => {
    const times = remindersFor(data({ events: [{ ...school, pause: undefined, date: '2027-01-01' }] }), both, new Date('2027-03-25T12:00')).map((r) => new Date(r.at).toTimeString().slice(0, 5))
    expect(new Set(times)).toEqual(new Set(['19:00', '06:30']))
  })
  it('are encrypted as in the example of RFC 8291', async () => {
    const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'
    const raw = fromBase64Url(pub)
    const jwk = { kty: 'EC', crv: 'P-256', x: toBase64Url(raw.slice(1, 33)), y: toBase64Url(raw.slice(33)) }
    const alg = { name: 'ECDH', namedCurve: 'P-256' }
    const keys = {
      publicKey: await crypto.subtle.importKey('jwk', jwk, alg, true, []),
      privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, alg, false, ['deriveBits']),
    }
    const phone = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }
    expect(toBase64Url(await encrypt('When I grow up, I want to be a watermelon', phone, keys, fromBase64Url('DGv6ra1nlYgDCS1FRnbzlw')))).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
  })
})

describe('files', () => {
  const load = (file: object, start: Partial<Data> = {}) => {
    const store = memoryStore(data(start))
    importFile(JSON.stringify({ app: 'familien-app', version: 1, ...file }), store, persons)
    let latest!: Data
    store.subscribe((d) => (latest = d), () => {})
    return latest
  }
  it('adds events by name and leaves everything else alone', () => {
    const entry = { id: 'x', date: '2027-01-11', meal: 'dinner' as const, title: 'Reste', eaters: [], guests: 0 }
    const d = load({ events: [{ id: 'n', title: 'Chor', persons: ['mia'], date: '2027-01-11', bring: 'Alex' }] }, { entries: [entry] })
    expect(d.events).toEqual([{ id: 'n', title: 'Chor', persons: ['m'], date: '2027-01-11', bring: 'a', pack: [] }])
    expect(d.persons).toEqual(persons)
    expect(d.entries).toEqual([entry])
  })
  it('restores a backup with calendar and tasks', () => {
    const before = data({ events: [school], tasks: [{ id: '1', title: 'A', done: false, createdAt: 5, persons: ['a', 'm'] }], shops: [{ id: 'h', name: 'Markt', createdAt: 1 }], shopItems: [{ id: 'milch', shop: 'h' }] })
    const after = load(exportFile(before))
    expect(after.events).toEqual(before.events)
    expect(after.tasks).toEqual(before.tasks)
    expect(after.shops).toEqual(before.shops)
    expect(after.shopItems).toEqual(before.shopItems)
  })
})

it('keeps the person of older tasks', () => {
  const old = { id: '1', title: 'A', person: 'a', done: false, createdAt: 1 }
  expect(taskPersons(old)).toEqual(['a'])
  expect(taskPersons({ ...old, persons: ['a', 'm'] })).toEqual(['a', 'm'])
  expect(taskPersons({ ...old, persons: [] })).toEqual([])
})

it('sorts tasks by date, those without one last, and counts months', () => {
  const task = (id: string, due?: string) => ({ id, title: id, due, done: false, createdAt: 1 })
  expect(sortTasks([task('none'), task('late', '2027-02-01'), task('soon', '2027-01-01')]).map((t) => t.id)).toEqual(['soon', 'late', 'none'])
  expect(addMonths('2027-01-31', 1)).toBe('2027-02-01')
  expect(addMonths('2027-01-31', -1)).toBe('2026-12-01')
})
