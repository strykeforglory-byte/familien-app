import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { clearIndexedDbPersistence, deleteDoc, doc, onSnapshot, terminate } from 'firebase/firestore'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import App, { Message } from '../App'
import { SEED_RECIPES } from '../seed'
import { firestoreStore } from '../store/firestoreStore'
import { createHousehold, createInvite, joinHousehold } from '../store/household'
import { forgetDevice, ownDeviceId, unsubscribe } from '../push/device'
import { ReminderSettings } from '../push/ReminderSettings'
import { ReminderSync } from '../push/ReminderSync'
import { REMINDER_SERVICE, reminderService } from '../push/service'
import { cloud, type Cloud } from './firebase'
import { finishGoogleSignIn, readGoogleResult, startGoogleSignIn } from './googleSignIn'

// Read before anything else looks at the address.
const googleResult = readGoogleResult()
const failed = (reason: string) => `Die Anmeldung hat nicht geklappt (${reason}). Bitte versuche es noch einmal.`

const INVITE_HASH = /^#\/einladung\/([A-Z0-9]+)/i

export default function CloudApp() {
  if (!cloud) return <Message title="Fast fertig"><p>Die gemeinsame Datenbank ist noch nicht eingerichtet.</p></Message>
  return <SignedOutOrIn cloud={cloud} />
}

function SignedOutOrIn({ cloud }: { cloud: Cloud }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [invite, setInvite] = useState(() => INVITE_HASH.exec(location.hash)?.[1] ?? '')
  const [busy, setBusy] = useState(!!googleResult?.idToken)
  const [error, setError] = useState(googleResult?.error && googleResult.error !== 'cancelled' ? failed(googleResult.error) : '')
  useEffect(() => onAuthStateChanged(cloud.auth, setUser), [cloud])
  useEffect(() => {
    if (!googleResult?.idToken) return
    finishGoogleSignIn(cloud.auth, googleResult.idToken)
      .catch((e) => setError(e.code === 'auth/network-request-failed' ? 'Keine Internetverbindung.' : failed(e.code)))
      .finally(() => setBusy(false))
  }, [cloud])

  if (user) return <Household key={user.uid} cloud={cloud} user={user} invite={invite} clearInvite={() => { setInvite(''); location.hash = '#/' }} />
  if (user === undefined || busy) return <Message title="Wird geladen …" />

  return (
    <Message title="Was steht heute an?">
      <p>{invite ? 'Du wurdest eingeladen. Melde dich an, um dem Haushalt beizutreten.' : 'Kalender, Aufgaben, Wochenplan und Einkaufsliste für die ganze Familie.'}</p>
      <button className="accent" onClick={() => startGoogleSignIn(location.hash)}>Mit Google anmelden</button>
      {error && <p role="alert">{error}</p>}
    </Message>
  )
}

interface HouseholdProps { cloud: Cloud; user: User; invite: string; clearInvite: () => void }

function Household({ cloud, user, invite, clearInvite }: HouseholdProps) {
  // undefined = not known yet, null = none
  const [householdId, setHouseholdId] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState('')
  useEffect(() => onSnapshot(doc(cloud.db, 'users', user.uid), { includeMetadataChanges: true }, (s) => {
    if (s.exists()) setHouseholdId(s.data().householdId)
    // Offline the cache cannot tell "none" from "not loaded yet".
    // Right after creating or joining, the server's answer may still be older than our own write.
    else if (!s.metadata.fromCache) setHouseholdId((known) => known ?? null)
  }, (e) => setError(e.message)), [cloud, user])

  if (error) return <Message title="Daten konnten nicht geladen werden"><p>{error}</p></Message>
  if (householdId === undefined) return <Message title="Wird geladen …"><p>Beim ersten Mal brauchst du dafür Internet.</p></Message>
  if (householdId === null || invite) return <Setup cloud={cloud} user={user} invite={invite} hasHousehold={!!householdId} onDone={clearInvite} />
  return <Ready key={householdId} cloud={cloud} user={user} householdId={householdId} />
}

function Setup({ cloud, user, invite, hasHousehold, onDone }: { cloud: Cloud; user: User; invite: string; hasHousehold: boolean; onDone: () => void }) {
  const [code, setCode] = useState(invite)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError('')
    try {
      await action()
      onDone()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  const create = (e: FormEvent) => {
    e.preventDefault()
    run(async () => {
      const id = await createHousehold(cloud.db, user.uid, name.trim())
      firestoreStore(cloud.db, id, (err) => setError(err.message)).save('recipes', ...SEED_RECIPES)
    })
  }
  const join = (e: FormEvent) => {
    e.preventDefault()
    run(() => joinHousehold(cloud.db, user.uid, code))
  }
  return (
    <Message title={invite ? 'Haushalt beitreten' : 'Willkommen'}>
      {hasHousehold && <p>Du gehörst schon zu einem Haushalt. Wenn du beitrittst, siehst du danach den neuen.</p>}
      <form className="form" onSubmit={join}>
        <label>Einladungscode<input required value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" autoComplete="off" /></label>
        <button className="accent" disabled={busy}>Beitreten</button>
        {hasHousehold && <button type="button" onClick={onDone}>Nicht beitreten</button>}
      </form>
      {!invite && (
        <form className="form" onSubmit={create}>
          <p>Oder starte neu und lade danach die anderen ein:</p>
          <label>Name des Haushalts<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Familie …" /></label>
          <button className="accent" disabled={busy}>Haushalt anlegen</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </Message>
  )
}

function Ready({ cloud, user, householdId }: { cloud: Cloud; user: User; householdId: string }) {
  const [writeError, setWriteError] = useState('')
  const store = useMemo(() => firestoreStore(cloud.db, householdId, (e) => setWriteError(e.message)), [cloud, householdId])
  const service = useMemo(() => REMINDER_SERVICE && reminderService(REMINDER_SERVICE, householdId, () => user.getIdToken()) || null, [user, householdId])
  return (
    <App
      store={store}
      writeError={writeError}
      background={service && <ReminderSync service={service} />}
      account={<><ReminderSettings service={service} /><Account cloud={cloud} user={user} householdId={householdId} /></>}
    />
  )
}

function Account({ cloud, user, householdId }: { cloud: Cloud; user: User; householdId: string }) {
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const link = `${location.origin}${location.pathname}#/einladung/${code}`
  const invite = () => {
    setNote('')
    createInvite(cloud.db, householdId).then(setCode, () => setNote('Dafür brauchst du Internet.'))
  }
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Familien-App', url: link })
      else {
        await navigator.clipboard.writeText(link)
        setNote('Link kopiert.')
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNote('Teilen hat nicht geklappt. Du kannst den Code auch vorlesen.')
    }
  }
  const leave = async () => {
    // This phone should not get reminders any more; without reception signing out still has to work.
    if (ownDeviceId()) {
      const removed = Promise.all([deleteDoc(doc(cloud.db, 'households', householdId, 'devices', ownDeviceId())), unsubscribe()])
      await Promise.race([removed.catch(() => {}), new Promise((done) => setTimeout(done, 3000))])
      forgetDevice()
    }
    await signOut(cloud.auth)
    // Remove the local copy so the next person on this device sees nothing.
    await terminate(cloud.db)
    await clearIndexedDbPersistence(cloud.db).catch(() => {})
    location.reload()
  }
  return (
    <section>
      <h2>Gemeinsam nutzen</h2>
      {code ? (
        <>
          <p>Code <strong className="code">{code.match(/.{4}/g)!.join(' ')}</strong>, 7 Tage gültig. Schick ihn nur an deine Familie.</p>
          <button className="primary" onClick={share}>Einladungslink teilen</button>
        </>
      ) : (
        <button className="primary" onClick={invite}>Jemanden einladen</button>
      )}
      {note && <p role="status">{note}</p>}
      <p className="muted">Angemeldet als {user.email}</p>
      <button className="plain" onClick={leave}>Abmelden</button>
    </section>
  )
}
