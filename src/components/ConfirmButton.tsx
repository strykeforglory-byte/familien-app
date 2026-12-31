import { useState } from 'react'

/** Asks once more in place before doing something destructive. */
export function ConfirmButton({ label, question, onConfirm }: { label: string; question: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button type="button" className="danger" onClick={() => setAsking(true)}>{label}</button>
  return (
    <div className="confirm" role="group" aria-label={question}>
      <span>{question}</span>
      <button type="button" className="danger solid" onClick={onConfirm}>Ja</button>
      <button type="button" className="plain" onClick={() => setAsking(false)}>Nein</button>
    </div>
  )
}
