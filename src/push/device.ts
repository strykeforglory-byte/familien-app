import { fromBase64Url, toBase64Url } from './encrypt'

const DEVICE_ID = 'reminder-device'

export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const ownDeviceId = () => localStorage.getItem(DEVICE_ID) ?? ''
export const forgetDevice = () => localStorage.removeItem(DEVICE_ID)
export function newDeviceId(): string {
  const id = ownDeviceId() || crypto.randomUUID()
  localStorage.setItem(DEVICE_ID, id)
  return id
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const waited = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Die App ist noch nicht fertig geladen. Lade sie neu und versuche es noch einmal.')), 10_000))
  return Promise.race([navigator.serviceWorker.ready, waited])
}

/** The push address of this phone; asks for a new one if there is none or the service has a new key. */
export async function subscribe(serviceKey: string): Promise<{ endpoint: string; p256dh: string; auth: string }> {
  const { pushManager } = await registration()
  let subscription = await pushManager.getSubscription()
  const key = subscription?.options.applicationServerKey
  if (subscription && (!key || toBase64Url(new Uint8Array(key)) !== serviceKey)) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(serviceKey) })
  const { endpoint, keys } = subscription.toJSON()
  return { endpoint: endpoint!, p256dh: keys!.p256dh, auth: keys!.auth }
}

export async function unsubscribe(): Promise<void> {
  const registered = await navigator.serviceWorker?.getRegistration()
  await (await registered?.pushManager?.getSubscription())?.unsubscribe()
}

export function deviceLabel(): string {
  const agent = navigator.userAgent
  const browser = /Firefox/.test(agent) ? 'Firefox' : /SamsungBrowser/.test(agent) ? 'Samsung Internet' : /Edg/.test(agent) ? 'Edge' : /Chrome/.test(agent) ? 'Chrome' : 'Browser'
  return `${browser} auf ${/Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iPhone' : 'dem Computer'}`
}
