import type { Doctor } from '../types'
import './DeleteDoctorConfirm.css'

interface DeleteDoctorConfirmProps {
  doctor: Doctor
  /** True while the DELETE request is pending. */
  isDeleting: boolean
  /** Why the delete failed, e.g. the 409 "has upcoming bookings" message. */
  error?: string
  onConfirm: () => void
  onCancel: () => void
}

/** Body of the "Delete doctor?" modal. Markup only: the parent sends the request. */
export function DeleteDoctorConfirm({ doctor, isDeleting, error, onConfirm, onCancel }: DeleteDoctorConfirmProps) {
  return (
    <div className="delete-confirm">
      <p className="delete-confirm__text">
        <strong>{doctor.name}</strong> will be removed from the list. This cannot be undone.
      </p>

      {error && (
        <p role="alert" className="delete-confirm__error">
          {error}
        </p>
      )}

      <div className="delete-confirm__actions">
        {/* Focus starts on Cancel: pressing Enter by reflex must not delete anything. */}
        <button type="button" className="btn" data-autofocus onClick={onCancel} disabled={isDeleting}>
          Cancel
        </button>
        <button type="button" className="btn btn--danger" onClick={onConfirm} disabled={isDeleting}>
          {isDeleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </div>
  )
}
