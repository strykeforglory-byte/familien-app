import { GoogleAuthProvider, signInWithCredential, type Auth } from 'firebase/auth'

/**
 * Google sign-in as a plain full-page redirect back to this app.
 *
 * Firebase's own popup/redirect goes through <project>.firebaseapp.com and needs that domain's
 * session storage. Installed web apps lose it on the way ("missing initial state"). Here only our
 * own origin is involved. APP_URL must be listed under "Authorized redirect URIs" of the OAuth client.
 */
const CLIENT_ID = '1045081022778-s1h4n30vigpuq2vtmv67s6o2fdtis9sc.apps.googleusercontent.com'
const APP_URL = location.origin + import.meta.env.BASE_URL
const PENDING = 'google-sign-in'
const MAX_AGE = 15 * 60_000

interface Pending {
  state: string
  nonce: string
  /** Address to return to, e.g. an invitation. */
  hash: string
  startedAt: number
}

export interface GoogleResult {
  hash: string
  idToken?: string
  /** 'cancelled' if the person went back, otherwise a reason to show. */
  error?: string
}

export function startGoogleSignIn(hash: string) {
  const pending: Pending = { state: crypto.randomUUID(), nonce: crypto.randomUUID(), hash, startedAt: Date.now() }
  // Local instead of session storage: the way back may end in a different tab.
  localStorage.setItem(PENDING, JSON.stringify(pending))
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: APP_URL,
    response_type: 'id_token',
    scope: 'openid email profile',
    prompt: 'select_account',
    state: pending.state,
    nonce: pending.nonce,
  })
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params}`)
}

function nonceOf(idToken: string): unknown {
  try {
    return JSON.parse(atob(idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).nonce
  } catch {
    return undefined
  }
}

/** Reads Google's answer from the address, once, and removes it from there. */
export function readGoogleResult(): GoogleResult | null {
  const params = new URLSearchParams(location.hash.slice(1))
  const idToken = params.get('id_token')
  const error = params.get('error')
  if (!params.has('state') || (!idToken && !error)) return null

  let pending: Pending | null = null
  try {
    pending = JSON.parse(localStorage.getItem(PENDING) ?? 'null')
  } catch {
    // Treated like a missing request below.
  }
  localStorage.removeItem(PENDING)
  const hash = pending?.hash ?? ''
  history.replaceState(null, '', location.pathname + hash)

  // Only accept an answer to a request that was started here.
  if (!pending || pending.state !== params.get('state') || Date.now() - pending.startedAt > MAX_AGE) return { hash, error: 'abgelaufen' }
  if (error || !idToken) return { hash, error: error === 'access_denied' ? 'cancelled' : (error ?? 'unbekannt') }
  if (nonceOf(idToken) !== pending.nonce) return { hash, error: 'ungültig' }
  return { hash, idToken }
}

export const finishGoogleSignIn = (auth: Auth, idToken: string) => signInWithCredential(auth, GoogleAuthProvider.credential(idToken))
