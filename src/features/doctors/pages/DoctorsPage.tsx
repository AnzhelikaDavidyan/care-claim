import type { SerializedError } from '@reduxjs/toolkit'
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { Modal } from '../../../shared/ui/Modal'
import { EmptyState, ErrorState } from '../../../shared/ui/StatePanel'
import { DoctorCard } from '../components/DoctorCard'
import { DoctorForm } from '../components/DoctorForm'
import { DoctorsFilters } from '../components/DoctorsFilters'
import { DoctorsGrid, DoctorsGridSkeleton } from '../components/DoctorsGrid'
import type { DoctorFormValues } from '../doctorSchema'
import { useCreateDoctorMutation, useGetDoctorsQuery, useUpdateDoctorMutation } from '../doctorsApi'
import { isSpecialty, type Doctor, type Specialty } from '../types'
import './DoctorsPage.css'

/** Which modal is open. `null` means none. */
type DoctorDialog = { mode: 'create' } | { mode: 'edit'; doctor: Doctor }

export function DoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const debouncedQuery = useDebounce(query, 300)
  const rawSpecialty = searchParams.get('specialty') ?? ''
  const specialty: Specialty | '' = isSpecialty(rawSpecialty) ? rawSpecialty : ''

  const { currentData: doctors = [], error, isFetching, refetch } = useGetDoctorsQuery({ q: debouncedQuery, specialty })
  const isLoading = isFetching || query !== debouncedQuery

  const [dialog, setDialog] = useState<DoctorDialog | null>(null)
  const [saveError, setSaveError] = useState('')
  const [createDoctor, { isLoading: isCreating }] = useCreateDoctorMutation()
  const [updateDoctor, { isLoading: isUpdating }] = useUpdateDoctorMutation()
  const isSaving = isCreating || isUpdating

  const openDialog = (next: DoctorDialog) => {
    setSaveError('')
    setDialog(next)
  }

  const closeDialog = () => {
    // Keep it open while saving: the user should see whether the save worked.
    if (!isSaving) setDialog(null)
  }

  const onSave = async (values: DoctorFormValues) => {
    if (!dialog) return
    setSaveError('')
    try {
      // unwrap() turns RTK Query's { data } | { error } result into a value or a thrown error.
      if (dialog.mode === 'edit') await updateDoctor({ ...values, id: dialog.doctor.id }).unwrap()
      else await createDoctor(values).unwrap()
      setDialog(null)
    } catch (error) {
      // unwrap() rejects with exactly these two error types.
      setSaveError(errorMessage(error as FetchBaseQueryError | SerializedError))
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
          <h1 className="doctors-page__title">Doctors</h1>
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
            <DoctorCard key={doctor.id} doctor={doctor} onEdit={(d) => openDialog({ mode: 'edit', doctor: d })} />
          ))}
        </DoctorsGrid>
      )}

      {dialog && (
        <Modal title={dialog.mode === 'edit' ? 'Edit doctor' : 'Add doctor'} onClose={closeDialog}>
          <DoctorForm
            initialValues={dialog.mode === 'edit' ? dialog.doctor : undefined}
            submitLabel={dialog.mode === 'edit' ? 'Save changes' : 'Add doctor'}
            onSubmit={onSave}
            onCancel={closeDialog}
            serverError={saveError}
          />
        </Modal>
      )}
    </section>
  )
}
