/** Runs against the Firebase emulators: `npm run test:rules` */
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, disableNetwork, doc, enableNetwork, getDoc, getDocs, initializeFirestore, setDoc, Timestamp, updateDoc, waitForPendingWrites,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { today, mondayOf } from '../src/logic/dates'
import { firestoreStore } from '../src/store/firestoreStore'
import { createHousehold, createInvite, joinHousehold } from '../src/store/household'
import type { Store } from '../src/store/types'
import type { Data } from '../src/types'

const apps: FirebaseApp[] = []
async function login(name: string): Promise<{ db: Firestore; uid: string }> {
  const app = initializeApp({ projectId: 'demo-familie', apiKey: 'demo' }, `${name}-${Math.random()}`)
  apps.push(app)
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const token = JSON.stringify({ sub: `${name}-${Date.now()}`, email: `${name}@example.com`, email_verified: true })
  const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(token))
  const db = initializeFirestore(app, { ignoreUndefinedProperties: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  return { db, uid: user.uid }
}
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'permission-denied' })
const fail = (e: Error) => { throw e }
const stops: (() => void)[] = []
function watch(store: Store) {
  let latest: Data | undefined
  stops.push(store.subscribe((d) => (latest = d), fail))
  return (check: (d: Data) => void) => expect.poll(() => { if (!latest) return 'no data'; try { check(latest); return 'ok' } catch (e) { return String(e) } }, { timeout: 8000 }).toBe('ok')
}

let a: Awaited<ReturnType<typeof login>>, b: typeof a, stranger: typeof a, hid: string
beforeAll(async () => {
  ;[a, b, stranger] = await Promise.all([login('a'), login('b'), login('stranger')])
  hid = await createHousehold(a.db, a.uid, 'Test')
})
afterAll(async () => {
  stops.forEach((stop) => stop())
  await Promise.all(apps.map(deleteApp))
})

describe('access rules', () => {
  it('keeps strangers out', async () => {
    await denied(getDoc(doc(stranger.db, 'households', hid)))
    await denied(getDocs(collection(stranger.db, 'households', hid, 'persons')))
    await denied(setDoc(doc(stranger.db, 'households', hid, 'recipes', 'x'), { name: 'x' }))
    await denied(getDocs(collection(stranger.db, 'households')))
    await denied(getDocs(collection(stranger.db, 'invites')))
    await denied(getDoc(doc(stranger.db, 'users', a.uid)))
    await denied(updateDoc(doc(stranger.db, 'households', hid), { members: [a.uid, stranger.uid] }))
    await denied(updateDoc(doc(stranger.db, 'households', hid), { members: [a.uid, stranger.uid], lastInvite: 'GUESSGUESS22' }))
    await denied(setDoc(doc(stranger.db, 'invites', 'ABCDEFGHJKMN'), { householdId: hid, expiresAt: Timestamp.now() }))
  })
  it('rejects unknown, expired and foreign invitations', async () => {
    await expect(joinHousehold(stranger.db, stranger.uid, 'NOPENOPENOPE')).rejects.toThrow('ungültig')
    const expired = `EXPIRED${Date.now()}`
    await setDoc(doc(a.db, 'invites', expired), { householdId: hid, expiresAt: Timestamp.fromMillis(Date.now() - 1000) })
    await expect(joinHousehold(stranger.db, stranger.uid, expired)).rejects.toThrow('ungültig')
    const own = await createHousehold(stranger.db, stranger.uid, 'Fremd')
    const code = await createInvite(stranger.db, own)
    await denied(updateDoc(doc(stranger.db, 'households', hid), { members: [a.uid, stranger.uid], lastInvite: code }))
  })
  it('lets an invited person in, who then cannot remove others', async () => {
    const code = await createInvite(a.db, hid)
    await joinHousehold(b.db, b.uid, ` ${code.slice(0, 4)}-${code.slice(4).toLowerCase()} `)
    expect((await getDoc(doc(b.db, 'households', hid))).data()!.members).toEqual([a.uid, b.uid])
    await joinHousehold(b.db, b.uid, code) // a second time changes nothing
    await denied(updateDoc(doc(b.db, 'households', hid), { members: [b.uid] }))
  })
})

describe('sync between two people', () => {
  it('shares plan, list and ticks live, also after being offline', async () => {
    const sa = firestoreStore(a.db, hid, fail)
    const sb = firestoreStore(b.db, hid, fail)
    const seesA = watch(sa)
    const seesB = watch(sb)
    const monday = mondayOf(today())
    sa.save('entries', { id: 'e1', date: today(), meal: 'dinner', title: 'Reste', eaters: [], guests: 0 })
    sa.save('extras', { id: 'x1', text: 'Milch', done: false, createdAt: 1 })
    await seesB((d) => { expect(d.entries[0].title).toBe('Reste'); expect(d.extras[0].text).toBe('Milch') })

    // Both tick at the same time, one of them without reception.
    await disableNetwork(b.db)
    sb.setCheck(monday, 'erdäpfel (fest)/2.', { g: 500 })
    await seesB((d) => expect(d.checks[monday]).toEqual({ 'erdäpfel (fest)/2.': { g: 500 } }))
    sa.setCheck(monday, 'milch', { ml: 1000, Stück: 1 })
    await enableNetwork(b.db)
    await waitForPendingWrites(b.db)
    const both = { 'erdäpfel (fest)/2.': { g: 500 }, milch: { ml: 1000, Stück: 1 } }
    await seesA((d) => expect(d.checks[monday]).toEqual(both))
    await seesB((d) => expect(d.checks[monday]).toEqual(both))

    sb.setCheck(monday, 'milch', { ml: 500 })
    await seesA((d) => expect(d.checks[monday].milch).toEqual({ ml: 500 }))
    sa.setCheck(monday, 'milch', null)
    await seesB((d) => expect(Object.keys(d.checks[monday])).toEqual(['erdäpfel (fest)/2.']))
    sb.remove('entries', 'e1')
    await seesA((d) => expect(d.entries).toEqual([]))
  })

  it('shares events, tasks and packed things, and ticks of both add up', async () => {
    const sa = firestoreStore(a.db, hid, fail)
    const sb = firestoreStore(b.db, hid, fail)
    const seesA = watch(sa)
    const seesB = watch(sb)
    const event = { id: 'ev1', title: 'Schule', persons: ['k'], date: today(), weekdays: [0, 1], pause: undefined, pack: [{ what: 'Jause' }], days: { [today()]: { fetch: '?', bring: undefined } } }
    sa.save('events', event)
    sa.save('tasks', { id: 't1', title: 'Anrufen', done: false, createdAt: 1 })
    await seesB((d) => { expect(d.events[0]).toEqual({ id: 'ev1', title: 'Schule', persons: ['k'], date: today(), weekdays: [0, 1], pack: [{ what: 'Jause' }], days: { [today()]: { fetch: '?' } } }); expect(d.tasks[0].title).toBe('Anrufen') })
    sa.setPacked(today(), 'ev1|Jause', true)
    sb.setPacked(today(), 'ev1|Buch. A/B', true)
    await seesA((d) => expect(d.packed[today()]).toEqual({ 'ev1|Jause': true, 'ev1|Buch. A/B': true }))
    sb.setPacked(today(), 'ev1|Jause', false)
    await seesA((d) => expect(d.packed[today()]).toEqual({ 'ev1|Buch. A/B': true }))
    await denied(getDocs(collection(stranger.db, 'households', hid, 'events')))
    await denied(getDocs(collection(stranger.db, 'households', hid, 'devices')))
  })
  it('knows whether the data is up to date', async () => {
    let synced: boolean | undefined
    stops.push(firestoreStore(b.db, hid, fail).subscribe((_, s) => (synced = s), fail))
    await expect.poll(() => synced, { timeout: 8000 }).toBe(true)
    await disableNetwork(b.db)
    await expect.poll(() => synced, { timeout: 8000 }).toBe(false)
    await enableNetwork(b.db)
    await expect.poll(() => synced, { timeout: 8000 }).toBe(true)
  })
})
