import { useState } from 'react'
import type { Occurrence } from '../logic/calendar'
import type { CalendarEvent } from '../types'
import { EventForm } from './EventForm'
import { OccurrenceSheet } from './OccurrenceSheet'

type Open = { new: string } | { edit: CalendarEvent; date: string } | { eventId: string; date: string } | null

/** The sheets behind events, shared by the start page and the calendar. */
export function useEventSheets() {
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)
  const sheets = !open ? null
    : 'new' in open ? <EventForm date={open.new} onClose={close} />
    : 'edit' in open ? <EventForm event={open.edit} date={open.date} onClose={close} />
    : <OccurrenceSheet eventId={open.eventId} date={open.date} onClose={close} onEdit={(edit) => setOpen({ edit, date: open.date })} />
  return { sheets, addOn: (date: string) => setOpen({ new: date }), show: (o: Occurrence) => setOpen({ eventId: o.event.id, date: o.date }) }
}
