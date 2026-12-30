/**
 * Encrypts a push message for one phone (RFC 8291, aes128gcm). It happens here in the app, so the
 * service that sends the reminders later never sees what is in them.
 */
const utf8 = new TextEncoder()

export function toBase64Url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const fromBase64Url = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of parts) {
    all.set(p, i)
    i += p.length
  }
  return all
}

async function hkdf(salt: BufferSource, secret: BufferSource, info: Uint8Array<ArrayBuffer>, length: number) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

export const newKeys = () => crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as Promise<CryptoKeyPair>

/** `keys` and `salt` are only passed in by the test. */
export async function encrypt(text: string, phone: { p256dh: string; auth: string }, keys?: CryptoKeyPair, salt = crypto.getRandomValues(new Uint8Array(16))): Promise<Uint8Array> {
  const own = keys ?? (await newKeys())
  const theirKey = fromBase64Url(phone.p256dh)
  const ownKey = new Uint8Array(await crypto.subtle.exportKey('raw', own.publicKey))
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirKey, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, own.privateKey, 256)
  const secret = await hkdf(fromBase64Url(phone.auth), shared, join(utf8.encode('WebPush: info\0'), theirKey, ownKey), 32)
  const contentKey = await hkdf(salt, secret, join(utf8.encode('Content-Encoding: aes128gcm\0')), 16)
  const nonce = await hkdf(salt, secret, join(utf8.encode('Content-Encoding: nonce\0')), 12)
  const aes = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt'])
  // The byte 2 marks the last (here: only) record.
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, join(utf8.encode(text), new Uint8Array([2]))))
  const header = new Uint8Array(5)
  new DataView(header.buffer).setUint32(0, 4096)
  header[4] = ownKey.length
  return join(salt, header, ownKey, sealed)
}
