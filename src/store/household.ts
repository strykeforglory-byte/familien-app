import { arrayUnion, doc, getDoc, getDocFromServer, setDoc, Timestamp, updateDoc, type Firestore } from 'firebase/firestore'
import { DEFAULT_SLOTS, DEFAULT_STAPLES } from '../types'

const INVITE_DAYS = 7
// No 0/O, 1/I/L, so a code can also be read out loud.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function randomCode(length = 12): string {
  let code = ''
  while (code.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
      // Skip the tail of the byte range so every letter is equally likely.
      if (byte < 248 && code.length < length) code += ALPHABET[byte % ALPHABET.length]
    }
  }
  return code
}

export async function createHousehold(db: Firestore, uid: string, name: string): Promise<string> {
  const id = crypto.randomUUID()
  await setDoc(doc(db, 'households', id), { name, members: [uid], slots: DEFAULT_SLOTS, staples: DEFAULT_STAPLES })
  await setDoc(doc(db, 'users', uid), { householdId: id })
  return id
}

export async function createInvite(db: Firestore, householdId: string): Promise<string> {
  const code = randomCode()
  const expiresAt = Timestamp.fromMillis(Date.now() + INVITE_DAYS * 86_400_000)
  await setDoc(doc(db, 'invites', code), { householdId, expiresAt })
  return code
}

export async function joinHousehold(db: Firestore, uid: string, rawCode: string): Promise<void> {
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (!code) throw new Error('Bitte einen Code eingeben.')
  // An expired code is refused by the rules, which looks the same as an unknown one.
  const invite = await getDocFromServer(doc(db, 'invites', code)).catch((e) => {
    if (e.code === 'permission-denied') return null
    throw e
  })
  if (!invite?.exists()) throw new Error('Dieser Code ist ungültig oder abgelaufen.')
  const householdId = invite.data().householdId as string
  const ref = doc(db, 'households', householdId)
  // Members can read the household; for everyone else this fails and they need to join.
  const already = await getDoc(ref).then((s) => s.exists(), () => false)
  if (!already) await updateDoc(ref, { members: arrayUnion(uid), lastInvite: code })
  await setDoc(doc(db, 'users', uid), { householdId })
}
