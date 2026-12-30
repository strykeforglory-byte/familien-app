import { useState } from 'react'
import { Icon } from '../components/Icon'
import { TaskForm, TaskList } from '../components/TaskList'
import { useApp } from '../context'
import { sortTasks } from '../logic/calendar'

export default function Tasks() {
  const { data, store } = useApp()
  const [adding, setAdding] = useState(false)
  const open = sortTasks(data.tasks.filter((t) => !t.done))
  const done = data.tasks.filter((t) => t.done).sort((a, b) => b.createdAt - a.createdAt)
  return (
    <>
      <header className="band">
        <h1>Aufgaben</h1>
        <button className="accent" onClick={() => setAdding(true)}><Icon name="plus" />Aufgabe</button>
      </header>
      <div className="page">
        {open.length ? <TaskList tasks={open} /> : <p className="muted">Nichts offen.</p>}
        {done.length > 0 && (
          <section>
            <h2>Erledigt</h2>
            <TaskList tasks={done} />
            <button className="plain" onClick={() => store.remove('tasks', ...done.map((t) => t.id))}>Erledigte entfernen</button>
          </section>
        )}
      </div>
      {adding && <TaskForm onClose={() => setAdding(false)} />}
    </>
  )
}
