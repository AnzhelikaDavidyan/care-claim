import { formatLongDay, formatShortDay, isSunday } from '../../../shared/lib/clinicDate'
import './DayPicker.css'

interface DayPickerProps {
  /** YYYY-MM-DD dates to offer, in order. */
  days: string[]
  /** The chosen day, or '' for none. */
  value: string
  onChange: (date: string) => void
}

/**
 * One radio per day. Native radios give us, for free: one Tab stop for the whole group,
 * arrow keys between days (skipping disabled ones), Space to pick, and "selected, 3 of 14"
 * for screen readers.
 */
export function DayPicker({ days, value, onChange }: DayPickerProps) {
  return (
    <fieldset className="day-picker">
      <legend className="visually-hidden">Day</legend>
      {days.map((date) => {
        const closed = isSunday(date)
        const [weekday, ...rest] = formatShortDay(date).split(' ')
        return (
          <label key={date} className="day-picker__day">
            <input
              type="radio"
              name="day"
              value={date}
              checked={value === date}
              disabled={closed}
              onChange={() => onChange(date)}
              // The visible text is short ("Mon 7 Dec"); the full date reads better aloud.
              aria-label={closed ? `${formatLongDay(date)}, closed` : formatLongDay(date)}
              className="day-picker__input"
            />
            <span className="day-picker__weekday">{weekday}</span>
            <span className="day-picker__date">{rest.join(' ')}</span>
            {closed && <span className="day-picker__closed">Closed</span>}
          </label>
        )
      })}
    </fieldset>
  )
}
