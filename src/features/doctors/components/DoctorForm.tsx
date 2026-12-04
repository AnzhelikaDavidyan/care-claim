import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { doctorSchema, type DoctorFormValues } from '../doctorSchema'
import { SPECIALTIES } from '../types'
import './DoctorForm.css'

interface DoctorFormProps {
  /** Edit: the doctor's current values. Add: leave it out. */
  initialValues?: DoctorFormValues
  /** "Add doctor" or "Save changes". */
  submitLabel: string
  /** Gets clean, checked values. Returns a Promise so the form knows when saving ends. */
  onSubmit: (values: DoctorFormValues) => Promise<void>
  onCancel: () => void
  /** Message from a failed save (400 invalid, 404 deleted meanwhile, 500). The parent gets it from the mutation. */
  serverError?: string
}

/** Add/edit doctor fields, checked by doctorSchema. No fetching: the parent saves. */
export function DoctorForm({ initialValues, submitLabel, onSubmit, onCancel, serverError }: DoctorFormProps) {
  const id = useId()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(doctorSchema),
    // Specialty and fee are left out for Add: the select starts on "Choose…" and the fee is empty.
    defaultValues: initialValues ?? { name: '', clinic: '', city: '' },
  })

  const fieldIds = (name: keyof DoctorFormValues) => ({
    inputId: `${id}-${name}`,
    errorId: `${id}-${name}-error`,
  })

  const name = fieldIds('name')
  const specialty = fieldIds('specialty')
  const clinic = fieldIds('clinic')
  const city = fieldIds('city')
  const fee = fieldIds('fee')

  return (
    <form className="doctor-form" noValidate onSubmit={handleSubmit(onSubmit)}>
      <div className="field">
        <label className="field__label" htmlFor={name.inputId}>
          Name
        </label>
        <input
          id={name.inputId}
          className="field__control"
          autoComplete="off"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? name.errorId : undefined}
          {...register('name')}
        />
        {errors.name && (
          <p id={name.errorId} className="field__error">
            {errors.name.message}
          </p>
        )}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={specialty.inputId}>
          Specialty
        </label>
        <select
          id={specialty.inputId}
          className="field__control"
          aria-invalid={errors.specialty ? true : undefined}
          aria-describedby={errors.specialty ? specialty.errorId : undefined}
          {...register('specialty')}
        >
          <option value="">Choose a specialty…</option>
          {SPECIALTIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {errors.specialty && (
          <p id={specialty.errorId} className="field__error">
            {errors.specialty.message}
          </p>
        )}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={clinic.inputId}>
          Clinic
        </label>
        <input
          id={clinic.inputId}
          className="field__control"
          autoComplete="off"
          aria-invalid={errors.clinic ? true : undefined}
          aria-describedby={errors.clinic ? clinic.errorId : undefined}
          {...register('clinic')}
        />
        {errors.clinic && (
          <p id={clinic.errorId} className="field__error">
            {errors.clinic.message}
          </p>
        )}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={city.inputId}>
          City
        </label>
        <input
          id={city.inputId}
          className="field__control"
          autoComplete="off"
          aria-invalid={errors.city ? true : undefined}
          aria-describedby={errors.city ? city.errorId : undefined}
          {...register('city')}
        />
        {errors.city && (
          <p id={city.errorId} className="field__error">
            {errors.city.message}
          </p>
        )}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={fee.inputId}>
          Fee (€)
        </label>
        <input
          id={fee.inputId}
          className="field__control"
          type="number"
          step="0.01"
          inputMode="decimal"
          aria-invalid={errors.fee ? true : undefined}
          aria-describedby={errors.fee ? fee.errorId : undefined}
          {...register('fee', { valueAsNumber: true })}
        />
        {errors.fee && (
          <p id={fee.errorId} className="field__error">
            {errors.fee.message}
          </p>
        )}
      </div>

      {serverError && (
        <p role="alert" className="doctor-form__server-error">
          {serverError}
        </p>
      )}

      <div className="doctor-form__actions">
        <button type="button" className="btn" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
