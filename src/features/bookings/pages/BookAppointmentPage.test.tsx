import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { renderApp } from '../../../test/render'

// Saturday 5 December 2026, 11:00 in Paris. Only Date is faked, so MSW and user-event timers still run.
const NOW = new Date('2026-12-05T10:00:00Z')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('BookAppointmentPage: doctor and day', () => {
  test('shows the doctor, and 14 days starting today with Sundays closed', async () => {
    renderApp('/doctors/d-001/book')

    expect(await screen.findByText(/Dr\. /)).toBeInTheDocument()
    const days = screen.getAllByRole('radio')
    expect(days).toHaveLength(14)
    expect(days[0]).toHaveAccessibleName('Saturday 5 December')
    expect(days[13]).toHaveAccessibleName('Friday 18 December')
    expect(screen.getByRole('radio', { name: 'Sunday 6 December, closed' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Sunday 13 December, closed' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Monday 7 December' })).toBeEnabled()
  })

  test('picking a day puts it in the URL and clears the chosen time', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/doctors/d-001/book?date=2026-12-07&time=09:30')

    expect(await screen.findByRole('radio', { name: 'Monday 7 December' })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: 'Tuesday 8 December' }))

    expect(screen.getByRole('radio', { name: 'Tuesday 8 December' })).toBeChecked()
    const params = new URLSearchParams(router.state.location.search)
    expect(params.get('date')).toBe('2026-12-08')
    expect(params.has('time')).toBe(false)
  })

  test.each([
    ['a past day', '2026-11-30'],
    ['a Sunday', '2026-12-06'],
    ['a day past the window', '2026-12-19'],
    ['not a date', 'tomorrow'],
  ])('ignores %s in the URL', async (_label, date) => {
    renderApp(`/doctors/d-001/book?date=${date}`)

    await screen.findAllByRole('radio')
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument()
  })

  test('unknown doctor shows "Doctor not found" with a way back', async () => {
    renderApp('/doctors/d-999/book')

    expect(await screen.findByText('Doctor not found')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Back to doctors/ }).length).toBeGreaterThan(0)
  })
})
