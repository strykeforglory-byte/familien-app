/**
 * Reminder service for the family app (Cloudflare Worker, free plan).
 *
 * The app hands over finished, encrypted push messages with the time they are due. This service only
 * keeps them and passes them on in time. It cannot read them and has no access to the family's data.
 */
import { DurableObject } from 'cloudflare:workers'

const APP = 'https://strykeforglory-byte.github.io'
const MAX_MESSAGES = 1000
const MINUTE = 60_000
/** A reminder that is later than this is of no use any more. */
const TOO_LATE = 60 * MINUTE
/** Free plan: at most 50 outgoing requests per run. */
const PER_RUN = 40

/** Only real push services, so nobody can use this to send requests elsewhere. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/]

function isPushAddress(address, env) {
  try {
    const url = new URL(address)
    if (env.TEST_PUSH_ORIGIN && url.origin === env.TEST_PUSH_ORIGIN) return true
    return url.protocol === 'https:' && !url.port && PUSH_HOSTS.some((h) => h.test(url.hostname))
  } catch {
    return false
  }
}
const isBody = (b) => typeof b === 'string' && b.length < 5400 && /^[\w-]+$/.test(b)

const base64Url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const text = (value) => base64Url(new TextEncoder().encode(JSON.stringify(value)))

/** The database only shows a household to its members, so it decides who may use the service. */
async function isMember(env, householdId, authorization) {
  const url = `${env.FIRESTORE}/v1/projects/${env.PROJECT}/databases/(default)/documents/households/${householdId}?mask.fieldPaths=members`
  const response = await fetch(url, { headers: { Authorization: authorization } })
  await response.body?.cancel()
  return response.status === 200
}

export default {
  async fetch(request, env) {
    const headers = { 'Access-Control-Allow-Origin': env.APP_ORIGIN || APP, Vary: 'Origin' }
    const reply = (body, status = 200) => Response.json(body, { status, headers })
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: { ...headers, 'Access-Control-Allow-Methods': 'GET, PUT, POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } })
    }
    const { pathname } = new URL(request.url)
    if (pathname === '/') return reply({ service: 'familien-erinnerungen' })
    const [, householdId, action] = /^\/households\/([\w-]{8,64})\/(key|messages|test)$/.exec(pathname) ?? []
    if (!householdId) return reply({ error: 'not found' }, 404)
    const authorization = request.headers.get('Authorization') ?? ''
    if (!/^Bearer \S+$/.test(authorization) || !(await isMember(env, householdId, authorization))) return reply({ error: 'forbidden' }, 403)

    const household = env.HOUSEHOLDS.getByName(householdId)
    if (action === 'key' && request.method === 'GET') return reply({ key: await household.publicKey() })
    const body = await request.json().catch(() => null)
    if (action === 'messages' && request.method === 'PUT') {
      const fine = Array.isArray(body) && body.length <= MAX_MESSAGES && body.every((m) => Number.isInteger(m?.at) && isPushAddress(m.endpoint, env) && isBody(m.body))
      return fine ? reply({ gone: await household.plan(body) }) : reply({ error: 'invalid' }, 400)
    }
    if (action === 'test' && request.method === 'POST') {
      return isPushAddress(body?.endpoint, env) && isBody(body.body) ? reply({ status: await household.push(body) }) : reply({ error: 'invalid' }, 400)
    }
    return reply({ error: 'not found' }, 404)
  },
}

/** Keeps the messages of one household and wakes up when the next one is due. */
export class Household extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, endpoint TEXT NOT NULL, body TEXT NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS gone (endpoint TEXT PRIMARY KEY)')
  }

  /** The key pair that identifies this service to the push services; made on first use. */
  async keys() {
    let keys = await this.ctx.storage.get('keys')
    if (!keys) {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
      const made = { publicKey: base64Url(await crypto.subtle.exportKey('raw', pair.publicKey)), privateKey: await crypto.subtle.exportKey('jwk', pair.privateKey) }
      // Another request may have been faster while this one was waiting.
      keys = await this.ctx.storage.get('keys')
      if (!keys) await this.ctx.storage.put('keys', (keys = made))
    }
    return keys
  }

  async publicKey() {
    return (await this.keys()).publicKey
  }

  /** Replaces all future messages. What is already due stays until it has been sent. */
  async plan(messages) {
    const now = Date.now()
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM messages WHERE at > ?', now)
      for (const m of messages) if (m.at > now) this.sql.exec('INSERT INTO messages (at, endpoint, body) VALUES (?, ?, ?)', m.at, m.endpoint, m.body)
    })
    await this.wakeForNext()
    const gone = this.sql.exec('SELECT endpoint FROM gone').toArray().map((r) => r.endpoint)
    // The app has removed the phone once it no longer sends anything for it.
    const used = new Set(messages.map((m) => m.endpoint))
    for (const endpoint of gone) if (!used.has(endpoint)) this.sql.exec('DELETE FROM gone WHERE endpoint = ?', endpoint)
    return gone
  }

  async wakeForNext(earliest = 0) {
    const { at } = this.sql.exec('SELECT MIN(at) AS at FROM messages').one()
    if (at === null) await this.ctx.storage.deleteAlarm()
    else await this.ctx.storage.setAlarm(Math.max(at, earliest))
  }

  async alarm() {
    const now = Date.now()
    this.sql.exec('DELETE FROM messages WHERE at < ?', now - TOO_LATE)
    const due = this.sql.exec('SELECT * FROM messages WHERE at <= ? ORDER BY at LIMIT ?', now, PER_RUN).toArray()
    let failed = false
    await Promise.all(due.map(async (m) => {
      const status = await this.push(m).catch(() => 0)
      // Try again later if the push service is unreachable or busy.
      if (status === 0 || status === 429 || status >= 500) failed = true
      else this.sql.exec('DELETE FROM messages WHERE id = ?', m.id)
    }))
    await this.wakeForNext(failed ? now + 2 * MINUTE : 0)
  }

  async push({ endpoint, body }) {
    const { publicKey, privateKey } = await this.keys()
    const claims = `${text({ typ: 'JWT', alg: 'ES256' })}.${text({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: `${APP}/familien-app/` })}`
    const key = await crypto.subtle.importKey('jwk', privateKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
    const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(claims))
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `vapid t=${claims}.${base64Url(signature)}, k=${publicKey}`, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '7200', Urgency: 'high' },
      body: fromBase64Url(body),
    })
    await response.body?.cancel()
    if (response.status === 404 || response.status === 410) {
      this.sql.exec('INSERT OR IGNORE INTO gone VALUES (?)', endpoint)
      this.sql.exec('DELETE FROM messages WHERE endpoint = ?', endpoint)
    }
    return response.status
  }
}
