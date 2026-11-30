import { delay, http, HttpResponse } from 'msw'
import type { Booking, NewBooking } from '../features/bookings/types'
import { isSpecialty, type Doctor, type NewDoctor } from '../features/doctors/types'
import { createDb, slotsFor, type Db } from './db'

export interface MockApiOptions {
  db?: Db
  /** Random latency range in ms. */
  delayMs?: [min: number, max: number]
  /** Share of requests that fail with a 500, from 0 to 1. */
  errorRate?: number
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Checks a doctor body from the client. The server never trusts the client's types,
 * so every field is checked at runtime. Returns the cleaned doctor or an error message.
 */
function parseDoctor(body: unknown): { doctor: NewDoctor } | { error: string } {
  const { name, specialty, clinic, city, fee } = (body ?? {}) as Partial<Record<keyof NewDoctor, unknown>>
  if (typeof name !== 'string' || !name.trim()) return { error: 'name is required' }
  if (!isSpecialty(specialty)) return { error: 'specialty must be one of the known specialties' }
  if (typeof clinic !== 'string' || !clinic.trim()) return { error: 'clinic is required' }
  if (typeof city !== 'string' || !city.trim()) return { error: 'city is required' }
  // A number, above 0, in euros with at most two decimals (49.99 is fine, 49.999 is not).
  if (typeof fee !== 'number' || !Number.isFinite(fee) || fee <= 0 || Math.round(fee * 100) / 100 !== fee) {
    return { error: 'fee must be a positive amount in euros with at most two decimals' }
  }
  return { doctor: { name: name.trim(), specialty, clinic: clinic.trim(), city: city.trim(), fee } }
}

/**
 * The mock API. In the browser it is slow and fails on purpose, so every screen
 * has to handle loading and error states. Tests pass `delayMs: [0, 0]` and `errorRate: 0`.
 *
 * GET  /api/doctors?q=&specialty=   doctors, filtered by name or clinic and specialty
 * POST /api/doctors                201 with the new doctor, 400 if the body is invalid
 * GET  /api/doctors/:id             one doctor, 404 if unknown
 * PUT  /api/doctors/:id             200 with the updated doctor, 400 if invalid, 404 if unknown
 * DELETE /api/doctors/:id           204, 404 if unknown, 409 if they have upcoming bookings
 * GET  /api/doctors/:id/slots?date= that day's slots, booked ones have available: false
 * GET  /api/bookings                all bookings, by date and time
 * POST /api/bookings                201 with the booking, 409 if the slot is already taken
 * GET  /api/claims                  all claims, newest care date first
 */
export function createHandlers({ db = createDb(), delayMs = [300, 1200], errorRate = 0.1 }: MockApiOptions = {}) {
  async function simulateNetwork() {
    const [min, max] = delayMs
    await delay(min + Math.random() * (max - min))
    if (Math.random() < errorRate) {
      return HttpResponse.json({ message: 'Random server error (mock)' }, { status: 500 })
    }
    return undefined
  }

  const findDoctor = (id: unknown) => db.doctors.find((d) => d.id === id)
  // Ids look like d-001. A counter that only goes up, like a database sequence:
  // "highest id + 1" would hand out d-025 again after d-025 is deleted.
  let lastDoctorNumber = Math.max(0, ...db.doctors.map((d) => Number(d.id.slice(2))))

  return [
    http.get('/api/doctors', async ({ request }) => {
      const failure = await simulateNetwork()
      if (failure) return failure
      const params = new URL(request.url).searchParams
      const q = (params.get('q') ?? '').trim().toLowerCase()
      const specialty = params.get('specialty')
      const doctors = db.doctors.filter(
        (d) => (!q || d.name.toLowerCase().includes(q) || d.clinic.toLowerCase().includes(q)) && (!specialty || d.specialty === specialty),
      )
      return HttpResponse.json(doctors)
    }),

    http.get('/api/doctors/:id', async ({ params }) => {
      const failure = await simulateNetwork()
      if (failure) return failure
      const doctor = findDoctor(params.id)
      if (!doctor) return HttpResponse.json({ message: 'Doctor not found' }, { status: 404 })
      return HttpResponse.json(doctor)
    }),

    http.post('/api/doctors', async ({ request }) => {
      const failure = await simulateNetwork()
      if (failure) return failure
      const parsed = parseDoctor(await request.json())
      if ('error' in parsed) return HttpResponse.json({ message: parsed.error }, { status: 400 })

      lastDoctorNumber += 1
      const doctor: Doctor = { id: `d-${String(lastDoctorNumber).padStart(3, '0')}`, ...parsed.doctor }
      db.doctors.push(doctor)
      return HttpResponse.json(doctor, { status: 201 })
    }),

    http.put('/api/doctors/:id', async ({ params, request }) => {
      const failure = await simulateNetwork()
      if (failure) return failure
      const index = db.doctors.findIndex((d) => d.id === params.id)
      if (index === -1) return HttpResponse.json({ message: 'Doctor not found' }, { status: 404 })
      const parsed = parseDoctor(await request.json())
      if ('error' in parsed) return HttpResponse.json({ message: parsed.error }, { status: 400 })

      // The id comes from the URL, never from the body: the client cannot move a doctor to another id.
      // Bookings keep their own copy of doctorName, like a receipt, so they are left as they were.
      const doctor: Doctor = { ...parsed.doctor, id: db.doctors[index].id }
      db.doctors[index] = doctor
      return HttpResponse.json(doctor)
    }),

    http.delete('/api/doctors/:id', async ({ params }) => {
      const failure = await simulateNetwork()
      if (failure) return failure
      const doctor = findDoctor(params.id)
      if (!doctor) return HttpResponse.json({ message: 'Doctor not found' }, { status: 404 })
      // Patients are expecting these appointments: they must be cancelled or moved first.
      const upcoming = db.bookings.filter((b) => b.doctorId === doctor.id && b.status === 'confirmed' && b.date >= db.today)
      if (upcoming.length > 0) {
        return HttpResponse.json(
          { message: `${doctor.name} has ${upcoming.length} upcoming booking${upcoming.length === 1 ? '' : 's'}. Cancel or move them first.` },
          { status: 409 },
        )
      }
      db.doctors = db.doctors.filter((d) => d.id !== doctor.id)
      return new HttpResponse(null, { status: 204 })
    }),

    http.get('/api/doctors/:id/slots', async ({ params, request }) => {
      const failure = await simulateNetwork()
      if (failure) return failure
      if (!findDoctor(params.id)) return HttpResponse.json({ message: 'Doctor not found' }, { status: 404 })
      const date = new URL(request.url).searchParams.get('date') ?? ''
      if (!DATE.test(date)) return HttpResponse.json({ message: 'date must be YYYY-MM-DD' }, { status: 400 })
      return HttpResponse.json(slotsFor(db, String(params.id), date))
    }),

    http.get('/api/bookings', async () => {
      const failure = await simulateNetwork()
      if (failure) return failure
      return HttpResponse.json(db.bookings)
    }),

    http.post('/api/bookings', async ({ request }) => {
      const failure = await simulateNetwork()
      if (failure) return failure
      const body = (await request.json()) as Partial<NewBooking>
      const { doctorId, date, time, patientName, phone, reason = '' } = body
      if (!doctorId || !date || !time || !patientName?.trim() || !phone?.trim()) {
        return HttpResponse.json({ message: 'doctorId, date, time, patientName and phone are required' }, { status: 400 })
      }
      const doctor = findDoctor(doctorId)
      if (!doctor) return HttpResponse.json({ message: 'Doctor not found' }, { status: 404 })
      // The server re-checks availability: the client's slot list may be out of date.
      const slot = slotsFor(db, doctorId, date).find((s) => s.time === time)
      if (!slot?.available) return HttpResponse.json({ message: 'This slot was just taken' }, { status: 409 })

      const lastNumber = Math.max(2000, ...db.bookings.map((b) => Number(b.id.slice(3))))
      const booking: Booking = {
        id: `BK-${lastNumber + 1}`,
        doctorId,
        doctorName: doctor.name,
        specialty: doctor.specialty,
        date,
        time,
        patientName: patientName.trim(),
        phone: phone.trim(),
        reason: reason.trim(),
        status: 'confirmed',
        createdAt: new Date().toISOString(),
      }
      db.bookings.push(booking)
      db.bookings.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      return HttpResponse.json(booking, { status: 201 })
    }),

    http.get('/api/claims', async () => {
      const failure = await simulateNetwork()
      if (failure) return failure
      return HttpResponse.json(db.claims)
    }),
  ]
}
