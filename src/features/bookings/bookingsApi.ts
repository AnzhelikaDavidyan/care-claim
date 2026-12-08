import { api } from '../../app/api'
import type { Slot } from '../doctors/types'
import type { Booking, NewBooking } from './types'

export interface SlotsArgs {
  doctorId: string
  /** YYYY-MM-DD, clinic's local date. */
  date: string
}

/** One cache tag per doctor and day, so a booking refreshes only the day it touched. */
const slotsTag = (doctorId: string, date: string) => ({ type: 'Slot' as const, id: `${doctorId}:${date}` })

export const bookingsApi = api.injectEndpoints({
  endpoints: (build) => ({
    getSlots: build.query<Slot[], SlotsArgs>({
      query: ({ doctorId, date }) => ({ url: `/doctors/${doctorId}/slots`, params: { date } }),
      providesTags: (_result, _error, { doctorId, date }) => [slotsTag(doctorId, date)],
    }),

    createBooking: build.mutation<Booking, NewBooking>({
      query: (body) => ({ url: '/bookings', method: 'POST', body }),
      invalidatesTags: (_result, error, { doctorId, date }) => {
        // Booked: that slot is now taken, and the bookings list has a new row.
        if (!error) return [slotsTag(doctorId, date), { type: 'Booking', id: 'LIST' }]
        // 409: someone else took the slot, so our slot list is out of date. Refresh it,
        // so the taken slot shows as taken when the user picks again.
        if ('status' in error && error.status === 409) return [slotsTag(doctorId, date)]
        // 400, 404, 500: nothing on the server changed.
        return []
      },
    }),
  }),
})

export const { useGetSlotsQuery, useCreateBookingMutation } = bookingsApi
