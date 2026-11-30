export const SPECIALTIES = [
  'General practitioner',
  'Dentist',
  'Ophthalmologist',
  'Dermatologist',
  'Pediatrician',
  'Physiotherapist',
] as const
export type Specialty = (typeof SPECIALTIES)[number]

/** Narrows any value (a URL param, a request body field) to a known specialty. */
export function isSpecialty(value: unknown): value is Specialty {
  return typeof value === 'string' && (SPECIALTIES as readonly string[]).includes(value)
}

export interface Doctor {
  id: string
  name: string
  specialty: Specialty
  clinic: string
  city: string
  /** Consultation fee in euros, two decimals. */
  fee: number
}

/** Body of POST /api/doctors and PUT /api/doctors/:id. The server sets the id. */
export type NewDoctor = Omit<Doctor, 'id'>

/** A 30-minute appointment slot, in the clinic's local time (no time zone shift). */
export interface Slot {
  doctorId: string
  /** YYYY-MM-DD */
  date: string
  /** HH:mm */
  time: string
  available: boolean
}
