import { useEffect, useId, useRef, type ReactNode } from 'react'
import './Modal.css'

interface ModalProps {
  title: string
  /** Called on Esc and on the close button. The parent unmounts the modal to close it. */
  onClose: () => void
  children: ReactNode
}

/**
 * A modal on the native <dialog>. showModal() gives us, for free: the backdrop, a focus trap,
 * an inert page behind it, Esc, and focus going back to the button that opened it.
 * Open = mounted: render it with `{isOpen && <Modal …/>}`.
 */
export function Modal({ title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    // showModal() focuses the first focusable element, which is the Close button. Start in the first field instead.
    dialog?.querySelector<HTMLElement>('input, select, textarea')?.focus()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Esc: the browser would close the dialog itself. Stop it, so React state stays the only source of truth.
        event.preventDefault()
        onClose()
      }}
    >
      <header className="modal__header">
        <h2 id={titleId} className="modal__title">
          {title}
        </h2>
        <button type="button" className="btn btn--icon" aria-label="Close" onClick={onClose}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      {children}
    </dialog>
  )
}
