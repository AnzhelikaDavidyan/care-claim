import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'

export const api = createApi({
    reducerPath: 'api',
    baseQuery: fetchBaseQuery({ baseUrl: new URL('/api', window.location.origin).href }),
    // Doctor: lists and single doctors. Slot: one doctor's slots on one day. Booking: the bookings list (T4).
    tagTypes: ['Doctor', 'Slot', 'Booking'],
    endpoints: () => ({}),
})
