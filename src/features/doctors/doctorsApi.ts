import { api } from '../../app/api'
import type { Doctor, NewDoctor, Specialty } from './types'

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
        getDoctor: build.query<Doctor, string>({
            query: (id) => `/doctors/${id}`,
            // Same id tag as the list's cards: editing or deleting this doctor refetches it too.
            providesTags: (_result, _error, id) => [{ type: 'Doctor', id }],
        }),
        createDoctor: build.mutation<Doctor, NewDoctor>({
            query: (body) => ({ url: '/doctors', method: 'POST', body }),
            invalidatesTags: (_result, error) => (error ? [] : [{ type: 'Doctor', id: 'LIST' }]),
        }),
        updateDoctor: build.mutation<Doctor, Doctor>({
            query: ({ id, ...body }) => ({ url: `/doctors/${id}`, method: 'PUT', body }),
            invalidatesTags: (_result, error, { id }) =>
                error ? [] : [{ type: 'Doctor', id }, { type: 'Doctor', id: 'LIST' }],
        }),

        deleteDoctor: build.mutation<void, string>({
            query: (id) => ({ url: `/doctors/${id}`, method: 'DELETE' }),
            invalidatesTags: (_result, error, id) =>
                error ? [] : [{ type: 'Doctor', id }, { type: 'Doctor', id: 'LIST' }],
        }),
    }),
})

export const {
    useGetDoctorsQuery,
    useGetDoctorQuery,
    useCreateDoctorMutation,
    useUpdateDoctorMutation,
    useDeleteDoctorMutation,
} = doctorsApi