import { api } from '../../app/api'
import type { Doctor, Specialty } from './types'

export interface DoctorFilters {
    q: string
    specialty: Specialty | ''
}

export const doctorsApi = api.injectEndpoints({
    endpoints: (build) => ({
        getDoctors: build.query<Doctor[], DoctorFilters>({
            query: ({ q, specialty }) => ({
                url: '/doctors',
                params: { q: q.trim() || undefined, specialty: specialty || undefined },
            }),
            providesTags: (result) => [
                { type: 'Doctor', id: 'LIST' },
                ...(result ?? []).map(({ id }) => ({ type: 'Doctor' as const, id })),
            ],
        }),
    }),
})

export const { useGetDoctorsQuery } = doctorsApi