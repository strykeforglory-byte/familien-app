import type { Reminder } from '../logic/reminders'
import type { Device } from '../types'
import { encrypt, toBase64Url } from './encrypt'

/**
 * Address of the reminder service (folder "reminders"), e.g. "https://familien-erinnerungen.NAME.workers.dev".
 * Not a secret. While it is null, everything works except reminders.
 */
export const REMINDER_SERVICE: string | null = import.meta.env?.VITE_REMINDER_SERVICE ?? null

export interface ServiceMessage { at: number; endpoint: string; body: string }

const seal = async (device: Device, { title, body, tag }: Omit<Reminder, 'at'>) =>
  toBase64Url(await encrypt(JSON.stringify({ title, body, tag }), device))

/** Talks to the service in the name of the signed-in person. */
export function reminderService(url: string, householdId: string, getToken: () => Promise<string>) {
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${url}/households/${householdId}/${path}`, {
      method,
      headers: { Authorization: `Bearer ${await getToken()}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`Der Erinnerungsdienst antwortet nicht richtig (${response.status}).`)
    return response.json()
  }
  return {
    key: async (): Promise<string> => (await call('GET', 'key')).key,
    /** Replaces everything planned. Returns addresses of phones that no longer accept messages. */
    async plan(list: { device: Device; reminder: Reminder }[]): Promise<string[]> {
      const messages: ServiceMessage[] = await Promise.all(list.map(async ({ device, reminder }) => ({ at: reminder.at, endpoint: device.endpoint, body: await seal(device, reminder) })))
      return (await call('PUT', 'messages', messages)).gone
    },
    async test(device: Device): Promise<void> {
      const body = await seal(device, { title: 'Erinnerungen sind an', body: 'So meldet sich die Familien-App.', tag: 'test' })
      const { status } = await call('POST', 'test', { endpoint: device.endpoint, body })
      if (status < 200 || status >= 300) throw new Error(`Die Nachricht wurde nicht angenommen (${status}).`)
    },
  }
}
export type ReminderService = ReturnType<typeof reminderService>
