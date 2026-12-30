import { useState } from 'react'
import { useApp } from '../context'
import { DEFAULT_TIMES } from '../logic/reminders'
import { deviceLabel, forgetDevice, newDeviceId, ownDeviceId, subscribe, supported, unsubscribe } from './device'
import type { ReminderService } from './service'

export function ReminderSettings({ service }: { service: ReminderService | null }) {
  const { data, store } = useApp()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const own = data.devices.find((d) => d.id === ownDeviceId())
  const others = data.devices.filter((d) => d !== own)

  const run = async (action: () => Promise<string>) => {
    setBusy(true)
    setNote('')
    try {
      setNote(await action())
    } catch (e) {
      setNote(e instanceof TypeError ? 'Keine Verbindung zum Erinnerungsdienst.' : (e as Error).message)
    }
    setBusy(false)
  }
  const enable = () => run(async () => {
    if ((await Notification.requestPermission()) !== 'granted') return 'Benachrichtigungen sind für diese App gesperrt. Erlaube sie in den Einstellungen des Browsers und versuche es noch einmal.'
    const device = { id: newDeviceId(), label: deviceLabel(), ...DEFAULT_TIMES, ...(await subscribe(await service!.key())) }
    store.save('devices', device)
    await service!.test(device)
    return 'Eingeschaltet. Gleich kommt eine Probe-Erinnerung.'
  })
  const disable = () => run(async () => {
    await unsubscribe()
    store.remove('devices', own!.id)
    forgetDevice()
    return 'Ausgeschaltet.'
  })

  return (
    <section>
      <h2>Erinnerungen</h2>
      <p className="muted">Am Vorabend und in der Früh: was einzupacken ist, welche Fahrt noch offen ist und was zu erledigen ist. Was abgehakt ist, wird nicht mehr erwähnt.</p>
      {!service ? <p>Der Erinnerungsdienst ist noch nicht eingerichtet.</p>
        : !supported() ? <p>Dieser Browser kann keine Erinnerungen anzeigen. Öffne die App am Handy in Chrome oder Firefox.</p>
        : own ? (
          <>
            <div className="pair times">
              <label>Am Vorabend<input type="time" value={own.evening} onChange={(e) => store.save('devices', { ...own, evening: e.target.value })} /></label>
              <label>In der Früh<input type="time" value={own.morning} onChange={(e) => store.save('devices', { ...own, morning: e.target.value })} /></label>
            </div>
            <p className="muted">Gilt für dieses Gerät. Ein leeres Feld schaltet die Erinnerung ab.</p>
            <div className="actions">
              <button className="plain" disabled={busy} onClick={() => run(async () => { await service.test(own); return 'Probe-Erinnerung ist unterwegs.' })}>Probe schicken</button>
              <button className="plain" disabled={busy} onClick={disable}>Ausschalten</button>
            </div>
          </>
        ) : <button className="primary" disabled={busy} onClick={enable}>Auf diesem Gerät einschalten</button>}
      {note && <p role="status">{note}</p>}
      {others.length > 0 && <p className="muted">Auch eingeschaltet: {others.map((d) => d.label).join(', ')}</p>}
    </section>
  )
}
