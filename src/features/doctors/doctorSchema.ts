import { z } from 'zod'
import { SPECIALTIES, type NewDoctor } from './types'

/** Rules for the add/edit doctor form. They match the server's parseDoctor in mocks/handlers.ts. */
export const doctorSchema = z.object({
  name: z.string().trim().min(1, "Enter the doctor's name"),
  specialty: z.enum(SPECIALTIES, { error: 'Choose a specialty' }),
  clinic: z.string().trim().min(1, 'Enter the clinic'),
  city: z.string().trim().min(1, 'Enter the city'),
  fee: z
    .number({ error: 'Enter a fee' })
    .positive('The fee must be more than 0')
    .refine((fee) => Math.round(fee * 100) / 100 === fee, 'Use at most two decimals'),
}) satisfies z.ZodType<NewDoctor>

export type DoctorFormValues = z.infer<typeof doctorSchema>