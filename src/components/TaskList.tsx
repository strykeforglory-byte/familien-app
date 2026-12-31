import { useState, type FormEvent } from 'react'
import { useApp } from '../context'
import { namesOf, taskPersons } from '../logic/calendar'
import { addDays, formatDay, weekday, WEEKDAYS } from '../logic/dates'
import type { Task } from '../types'
import { ConfirmButton } from './ConfirmButton'
import { Icon } from './Icon'
import { PersonChips } from './Person'
import { Sheet } from './Sheet'

function dueText(due: string, day: string): string {
  if (due < day) return `überfällig seit ${formatDay(due)}`
  if (due === day) return 'heute'
  if (due === addDays(day, 1)) return 'morgen'
  return `${WEEKDAYS[weekday(due)]}, ${formatDay(due)}`
}

export function TaskList({ tasks }: { tasks: Task[] }) {
  const { data, store, day } = useApp()
  const [editing, setEditing] = useState<Task | null>(null)
  return (
    <>
      <ul className="shopping">
        {tasks.map((t) => (
          <li key={t.id} className="with-action">
            <button role="checkbox" aria-checked={t.done} aria-label={t.title} className="only-tick" onClick={() => store.save('tasks', { ...t, done: !t.done })}>
              <span className="tick">{t.done && <Icon name="check" />}</span>
            </button>
            <button className="task" onClick={() => setEditing(t)}>
              <strong className={t.done ? 'struck' : ''}>{t.title}</strong>
              {!t.done && (t.due || taskPersons(t).length > 0) && (
                <small className={t.due && t.due < day ? 'late' : ''}>{[t.due && dueText(t.due, day), namesOf(taskPersons(t), data.persons).join(', ')].filter(Boolean).join(' · ')}</small>
              )}
            </button>
          </li>
        ))}
      </ul>
      {editing && <TaskForm task={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

export function TaskForm({ task, onClose }: { task?: Task; onClose: () => void }) {
  const { store } = useApp()
  const [title, setTitle] = useState(task?.title ?? '')
  const [due, setDue] = useState(task?.due ?? '')
  const [persons, setPersons] = useState(task ? taskPersons(task) : [])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    store.save('tasks', { id: task?.id ?? crypto.randomUUID(), title: title.trim(), due: due || undefined, persons, done: task?.done ?? false, createdAt: task?.createdAt ?? Date.now() })
    onClose()
  }
  return (
    <Sheet title={task ? 'Aufgabe' : 'Neue Aufgabe'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>Was ist zu tun?<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Bis wann? (optional)<input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
        <h4>Wer macht es?</h4>
        <div className="chips" role="group" aria-label="Wer macht es?">
          <PersonChips selected={persons} onToggle={(id) => setPersons(persons.includes(id) ? persons.filter((p) => p !== id) : [...persons, id])} />
        </div>
        <div className="actions end">
          {task && <ConfirmButton label="Löschen" question="Aufgabe löschen?" onConfirm={() => { store.remove('tasks', task.id); onClose() }} />}
          <button className="primary">Speichern</button>
        </div>
      </form>
    </Sheet>
  )
}
