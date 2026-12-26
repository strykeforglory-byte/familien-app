import { initializeApp, type FirebaseOptions } from 'firebase/app'
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential, signInWithPopup } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'
import { firebaseConfig } from '../firebaseConfig'

/** `VITE_EMULATOR=1 npm run dev` works against the local emulators instead of the real project. */
const emulator = Boolean(import.meta.env.VITE_EMULATOR)
const config: FirebaseOptions | null = emulator ? { projectId: 'demo-familie', apiKey: 'demo', authDomain: 'localhost' } : firebaseConfig

function connect(options: FirebaseOptions) {
  const app = initializeApp(options)
  const auth = getAuth(app)
  // Keeps everything on the phone, so plan and shopping list work without reception.
  const db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
  return { auth, db }
}

export function signIn({ auth }: Cloud) {
  if (emulator) {
    // The Google popup needs the internet; the auth emulator accepts any made-up account.
    const sub = `test-${Date.now()}`
    return signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email: `${sub}@example.com`, email_verified: true })))
  }
  return signInWithPopup(auth, new GoogleAuthProvider())
}

export const cloud = config && connect(config)
export type Cloud = NonNullable<typeof cloud>
