import { useEffect, useRef } from 'react'
import { useApp } from '../context'
import { remindersFor } from '../logic/reminders'
import { ownDeviceId, subscribe, supported } from './device'
import type { ReminderService } from './service'

const PAUSE = 3000

/**
 * Hands the reminders of the coming weeks to the service whenever something changed. All changes are made
 * in the app, so whoever makes one also brings the reminders up to date for every phone.
 */
export function ReminderSync({ service }: { service: ReminderService }) {
  const { data, store, synced, day } = useApp()
  const { events, tasks, persons, packed, devices } = data
  const sent = useRef('')

  // Browsers replace push addresses now and then.
  const own = devices.find((d) => d.id === ownDeviceId())
  const checked = useRef(false)
  useEffect(() => {
    if (!own || !synced || checked.current || !supported() || Notification.permission !== 'granted') return
    checked.current = true
    service.key().then(subscribe).then((s) => {
      if (s.endpoint !== own.endpoint) store.save('devices', { ...own, ...s })
    }).catch(() => { checked.current = false })
  }, [own, synced, service, store])

  useEffect(() => {
    // Old data must not overwrite reminders based on newer data.
    if (!synced) return
    let retry = 0
    const send = async () => {
      const list = devices.flatMap((device) => remindersFor({ events, tasks, persons, packed }, device, new Date()).map((reminder) => ({ device, reminder })))
      const content = JSON.stringify(list.map(({ device, reminder }) => [device.endpoint, reminder]))
      if (content === sent.current || (!devices.length && !sent.current)) return
      try {
        const gone = await service.plan(list)
        sent.current = content
        const dead = devices.filter((d) => gone.includes(d.endpoint)).map((d) => d.id)
        if (dead.length) store.remove('devices', ...dead)
      } catch {
        // Without reception the app keeps working; try again while it is open.
        retry = window.setTimeout(send, 60_000)
      }
    }
    const timer = window.setTimeout(send, PAUSE)
    return () => {
      clearTimeout(timer)
      clearTimeout(retry)
    }
  }, [events, tasks, persons, packed, devices, day, synced, service, store])
  return null
}
