import type { SerializedError } from '@reduxjs/toolkit'
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { Modal } from '../../../shared/ui/Modal'
import { EmptyState, ErrorState } from '../../../shared/ui/StatePanel'
import { DeleteDoctorConfirm } from '../components/DeleteDoctorConfirm'
import { DoctorCard } from '../components/DoctorCard'
import { DoctorForm } from '../components/DoctorForm'
import { DoctorsFilters } from '../components/DoctorsFilters'
import { DoctorsGrid, DoctorsGridSkeleton } from '../components/DoctorsGrid'
import type { DoctorFormValues } from '../doctorSchema'
import { useCreateDoctorMutation, useDeleteDoctorMutation, useGetDoctorsQuery, useUpdateDoctorMutation } from '../doctorsApi'
import { isSpecialty, type Doctor, type Specialty } from '../types'
import './DoctorsPage.css'

/** Which modal is open. `null` means none. */
type DoctorDialog = { mode: 'create' } | { mode: 'edit'; doctor: Doctor } | { mode: 'delete'; doctor: Doctor }

const DIALOG_TITLES: Record<DoctorDialog['mode'], string> = {
  create: 'Add doctor',
  edit: 'Edit doctor',
  delete: 'Delete doctor?',
}

/** unwrap() rejects with exactly these two error types. */
type MutationError = FetchBaseQueryError | SerializedError

export function DoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const debouncedQuery = useDebounce(query, 300)
  const rawSpecialty = searchParams.get('specialty') ?? ''
  const specialty: Specialty | '' = isSpecialty(rawSpecialty) ? rawSpecialty : ''

  const { currentData, error, isFetching, refetch } = useGetDoctorsQuery({ q: debouncedQuery, specialty })
  const doctors = currentData ?? []
  // Skeletons only when there is nothing to show for these filters yet (first load, new filters, Retry).
  // A refetch after add/edit/delete keeps the cards on screen: rebuilding them would flash the grid
  // and remove the Edit button that should get focus back when the modal closes.
  const isLoading = (isFetching && currentData === undefined) || query !== debouncedQuery

  const [dialog, setDialog] = useState<DoctorDialog | null>(null)
  const [dialogError, setDialogError] = useState('')
  const [createDoctor, { isLoading: isCreating }] = useCreateDoctorMutation()
  const [updateDoctor, { isLoading: isUpdating }] = useUpdateDoctorMutation()
  const [deleteDoctor, { isLoading: isDeleting }] = useDeleteDoctorMutation()
  const isBusy = isCreating || isUpdating || isDeleting

  // After a delete, the card whose button opened the modal is gone, so focus would fall back to <body>.
  // We move it to the page heading instead, once the modal has closed (see the effect below).
  const headingRef = useRef<HTMLHeadingElement>(null)
  const focusHeadingOnClose = useRef(false)

  useEffect(() => {
    // Runs after the Modal's cleanup (which hands focus back to the deleted card's button), so ours wins.
    if (dialog === null && focusHeadingOnClose.current) {
      focusHeadingOnClose.current = false
      headingRef.current?.focus()
    }
  }, [dialog])

  const openDialog = (next: DoctorDialog) => {
    setDialogError('')
    setDialog(next)
  }

  const closeDialog = () => {
    // Keep it open while a request runs: the user should see whether it worked.
    if (!isBusy) setDialog(null)
  }

  const onSave = async (values: DoctorFormValues) => {
    if (!dialog || dialog.mode === 'delete') return
    setDialogError('')
    try {
      // unwrap() turns RTK Query's { data } | { error } result into a value or a thrown error.
      if (dialog.mode === 'edit') await updateDoctor({ ...values, id: dialog.doctor.id }).unwrap()
      else await createDoctor(values).unwrap()
      setDialog(null)
    } catch (error) {
      setDialogError(errorMessage(error as MutationError))
    }
  }

  const onConfirmDelete = async () => {
    if (dialog?.mode !== 'delete') return
    setDialogError('')
    try {
      await deleteDoctor(dialog.doctor.id).unwrap()
      focusHeadingOnClose.current = true
      setDialog(null)
    } catch (error) {
      // 409: the doctor has upcoming bookings. The server's message says so; the modal stays open to show it.
      setDialogError(errorMessage(error as MutationError))
    }
  }

  const onRetry = () => {
    void refetch()
  }

  const updateParam = (key: string, value: string, replace = false) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace },
    )
  }

  const onQueryChange = (value: string) => {
    updateParam('q', value, true)
  }

  const onSpecialtyChange = (value: Specialty | '') => {
    updateParam('specialty', value)
  }

  const onClearSearch = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('q')
      next.delete('specialty')
      return next
    })
  }

  return (
    <section className="doctors-page">
      <header className="doctors-page__header">
        <div>
          {/* tabIndex -1: focusable from code (after a delete), but not a Tab stop. */}
          <h1 ref={headingRef} tabIndex={-1} className="doctors-page__title">
            Doctors
          </h1>
          <p className="doctors-page__subtitle">
            {!isLoading && !error && `${doctors.length} doctors · `}book an appointment or manage the list
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => openDialog({ mode: 'create' })}>
          Add doctor
        </button>
      </header>

      <DoctorsFilters query={query} specialty={specialty} onQueryChange={onQueryChange} onSpecialtyChange={onSpecialtyChange} />

      {isLoading ? (
        <DoctorsGridSkeleton />
      ) : error ? (
        <ErrorState
          title="Could not load doctors"
          action={
            <button type="button" className="btn" onClick={onRetry}>
              Retry
            </button>
          }
        >
          {errorMessage(error)}
        </ErrorState>
      ) : doctors.length === 0 ? (
        <EmptyState
          title="No doctors match your search"
          action={
            <button type="button" className="btn" onClick={onClearSearch}>
              Clear search
            </button>
          }
        >
          Try another name or specialty.
        </EmptyState>
      ) : (
        <DoctorsGrid>
          {doctors.map((doctor) => (
            <DoctorCard
              key={doctor.id}
              doctor={doctor}
              onEdit={(d) => openDialog({ mode: 'edit', doctor: d })}
              onDelete={(d) => openDialog({ mode: 'delete', doctor: d })}
            />
          ))}
        </DoctorsGrid>
      )}

      {dialog && (
        <Modal title={DIALOG_TITLES[dialog.mode]} onClose={closeDialog}>
          {dialog.mode === 'delete' ? (
            <DeleteDoctorConfirm
              doctor={dialog.doctor}
              isDeleting={isDeleting}
              error={dialogError}
              onConfirm={() => void onConfirmDelete()}
              onCancel={closeDialog}
            />
          ) : (
            <DoctorForm
              initialValues={dialog.mode === 'edit' ? dialog.doctor : undefined}
              submitLabel={dialog.mode === 'edit' ? 'Save changes' : 'Add doctor'}
              onSubmit={onSave}
              onCancel={closeDialog}
              serverError={dialogError}
            />
          )}
        </Modal>
      )}
    </section>
  )
}
