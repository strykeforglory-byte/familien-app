import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'

/** Bottom sheet. Uses <dialog>, so the Android back gesture closes it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-body">
        <header>
          <h2>{title}</h2>
          <button className="round" onClick={onClose} aria-label="Schließen"><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
