import { Link, useParams, useSearchParams } from 'react-router'
import { clinicToday, isSunday, nextDays } from '../../../shared/lib/clinicDate'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { EmptyState, ErrorState } from '../../../shared/ui/StatePanel'
import { useGetDoctorQuery } from '../../doctors/doctorsApi'
import { DayPicker } from '../components/DayPicker'
import './BookAppointmentPage.css'

/** How far ahead members can book. */
const BOOKING_WINDOW_DAYS = 14

/** Book a doctor: day → slot → patient → confirm. The chosen day and time live in the URL. */
export function BookAppointmentPage() {
  const { id = '' } = useParams()
  const { data: doctor, error, isLoading, refetch } = useGetDoctorQuery(id)

  const days = nextDays(clinicToday(), BOOKING_WINDOW_DAYS)

  const [searchParams, setSearchParams] = useSearchParams()
  // The URL is user input: someone can type ?date=1999-01-01 or an old link can point to a past day.
  // Only a bookable day in the window counts; anything else means "no day chosen yet".
  const rawDate = searchParams.get('date') ?? ''
  const date = days.includes(rawDate) && !isSunday(rawDate) ? rawDate : ''

  function chooseDay(next: string) {
    setSearchParams(
      (params) => {
        params.set('date', next)
        // A time belongs to one day: 09:30 on Monday says nothing about Tuesday.
        params.delete('time')
        return params
      },
      // Replace, don't push: arrowing through 14 days shouldn't leave 14 history entries for Back.
      { replace: true },
    )
  }

  const notFound = error && 'status' in error && error.status === 404

  return (
    <section className="book-page">
      <header>
        <Link to="/doctors" className="book-page__back">
          ← Back to doctors
        </Link>
        <h1 className="book-page__title">Book an appointment</h1>
        {doctor && (
          <p className="book-page__doctor">
            <strong>{doctor.name}</strong> · {doctor.specialty} · {doctor.clinic}, {doctor.city}
          </p>
        )}
      </header>

      {isLoading && <p className="book-page__loading">Loading doctor…</p>}

      {notFound && (
        <EmptyState title="Doctor not found" action={<Link to="/doctors">Back to doctors</Link>}>
          This doctor may have been removed.
        </EmptyState>
      )}

      {error && !notFound && (
        <ErrorState
          title="Couldn't load this doctor"
          action={
            <button type="button" className="btn" onClick={() => refetch()}>
              Retry
            </button>
          }
        >
          {errorMessage(error)}
        </ErrorState>
      )}

      {doctor && (
        <section className="book-step" aria-labelledby="step-day">
          <h2 id="step-day" className="book-step__title">
            Choose a day
          </h2>
          <DayPicker days={days} value={date} onChange={chooseDay} />
        </section>
      )}
    </section>
  )
}
