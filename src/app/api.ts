import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'

export const api = createApi({
    reducerPath: 'api',
    baseQuery: fetchBaseQuery({ baseUrl: new URL('/api', window.location.origin).href }),
    tagTypes: ['Doctor'],
    endpoints: () => ({}),
})