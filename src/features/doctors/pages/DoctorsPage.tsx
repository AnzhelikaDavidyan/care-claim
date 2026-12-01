import { useSearchParams } from 'react-router'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { EmptyState, ErrorState } from '../../../shared/ui/StatePanel'
import { DoctorCard } from '../components/DoctorCard'
import { DoctorsFilters } from '../components/DoctorsFilters'
import { DoctorsGrid, DoctorsGridSkeleton } from '../components/DoctorsGrid'
import { useGetDoctorsQuery } from '../doctorsApi'
import { isSpecialty, type Specialty } from '../types'
import './DoctorsPage.css'

export function DoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const debouncedQuery = useDebounce(query, 300)
  const rawSpecialty = searchParams.get('specialty') ?? ''
  const specialty: Specialty | '' = isSpecialty(rawSpecialty) ? rawSpecialty : ''

  const { currentData: doctors = [], error, isFetching, refetch } = useGetDoctorsQuery({ q: debouncedQuery, specialty })
  const isLoading = isFetching || query !== debouncedQuery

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
        {/* T2 adds the "Add doctor" button here. */}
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
            <DoctorCard key={doctor.id} doctor={doctor} />
          ))}
        </DoctorsGrid>
      )}
    </section>
  )
}
