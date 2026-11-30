import type { Booking, NewBooking } from '../features/bookings/types'
import type { Claim } from '../features/claims/types'
import type { Doctor, NewDoctor, Slot } from '../features/doctors/types'
import { server } from '../test/server'
import { addDays, createDb, scheduleFor } from './db'
import { createHandlers } from './handlers'

const TODAY = '2026-11-27' // a Friday
const api = (path: string) => new URL(path, window.location.origin)
const send = (method: string, path: string, body: unknown) =>
  fetch(api(path), { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const post = (path: string, body: unknown) => send('POST', path, body)
const put = (path: string, body: unknown) => send('PUT', path, body)
const del = (path: string) => fetch(api(path), { method: 'DELETE' })

const NEW_DOCTOR: NewDoctor = { name: 'Dr. Ines Morel', specialty: 'Dentist', clinic: 'Cabinet Voltaire', city: 'Paris', fee: 60.5 }

/** Each test gets its own db, so POSTs do not leak between tests. */
function useFreshDb() {
  const db = createDb({ today: TODAY })
  server.use(...createHandlers({ db, delayMs: [0, 0], errorRate: 0 }))
  return db
}

async function firstFreeSlot(doctorId: string): Promise<Slot> {
  for (let offset = 1; offset < 14; offset++) {
    const res = await fetch(api(`/api/doctors/${doctorId}/slots?date=${addDays(TODAY, offset)}`))
    const free = ((await res.json()) as Slot[]).find((s) => s.available)
    if (free) return free
  }
  throw new Error('no free slot in two weeks')
}

describe('mock API', () => {
  test('GET /api/doctors returns doctors, filtered by name or clinic and specialty', async () => {
    const db = useFreshDb()
    const all: Doctor[] = await (await fetch(api('/api/doctors'))).json()
    expect(all).toHaveLength(24)

    const dentists: Doctor[] = await (await fetch(api('/api/doctors?specialty=Dentist'))).json()
    expect(dentists.length).toBeGreaterThan(0)
    expect(dentists.every((d) => d.specialty === 'Dentist')).toBe(true)

    const clinic = db.doctors[0].clinic
    const byClinic: Doctor[] = await (await fetch(api(`/api/doctors?q=${encodeURIComponent(clinic.toLowerCase())}`))).json()
    expect(byClinic.every((d) => d.clinic === clinic)).toBe(true)
  })

  test('GET /api/doctors/:id returns 404 for an unknown doctor', async () => {
    useFreshDb()
    expect((await fetch(api('/api/doctors/d-001'))).status).toBe(200)
    expect((await fetch(api('/api/doctors/nope'))).status).toBe(404)
  })

  test('GET slots follows opening hours and marks booked slots unavailable', async () => {
    const db = useFreshDb()
    const sunday = addDays(TODAY, 2)
    const sundaySlots: Slot[] = await (await fetch(api(`/api/doctors/d-001/slots?date=${sunday}`))).json()
    expect(sundaySlots).toEqual([])

    const upcoming = db.bookings.find((b) => b.status === 'confirmed' && b.date >= TODAY)!
    const slots: Slot[] = await (await fetch(api(`/api/doctors/${upcoming.doctorId}/slots?date=${upcoming.date}`))).json()
    expect(slots.map((s) => s.time)).toEqual(scheduleFor(upcoming.date))
    expect(slots.find((s) => s.time === upcoming.time)?.available).toBe(false)
  })

  test('POST /api/bookings creates a booking, then answers 409 for the same slot', async () => {
    useFreshDb()
    const slot = await firstFreeSlot('d-001')
    const body: NewBooking = { doctorId: 'd-001', date: slot.date, time: slot.time, patientName: 'Camille Martin', phone: '06 12 34 56 78', reason: 'Check-up' }

    const created = await post('/api/bookings', body)
    expect(created.status).toBe(201)
    const booking: Booking = await created.json()
    expect(booking).toMatchObject({ id: 'BK-2061', status: 'confirmed', patientName: 'Camille Martin' })

    const again = await post('/api/bookings', { ...body, patientName: 'Someone Else' })
    expect(again.status).toBe(409)
  })

  test('POST /api/bookings rejects a missing patient name', async () => {
    useFreshDb()
    const res = await post('/api/bookings', { doctorId: 'd-001', date: addDays(TODAY, 3), time: '09:00', patientName: ' ', phone: '06' })
    expect(res.status).toBe(400)
  })

  test('POST /api/doctors creates a doctor with the next id, and the list includes it', async () => {
    useFreshDb()
    const res = await post('/api/doctors', { ...NEW_DOCTOR, name: '  Dr. Ines Morel  ' })
    expect(res.status).toBe(201)
    const doctor: Doctor = await res.json()
    expect(doctor).toEqual({ ...NEW_DOCTOR, id: 'd-025' })

    const all: Doctor[] = await (await fetch(api('/api/doctors'))).json()
    expect(all).toContainEqual(doctor)
  })

  test.each([
    ['a blank name', { name: '  ' }],
    ['an unknown specialty', { specialty: 'Surgeon' }],
    ['a missing clinic', { clinic: undefined }],
    ['a fee sent as a string', { fee: '60' }],
    ['a negative fee', { fee: -5 }],
    ['a fee with three decimals', { fee: 49.999 }],
  ])('POST /api/doctors rejects %s', async (_, override) => {
    useFreshDb()
    const res = await post('/api/doctors', { ...NEW_DOCTOR, ...override })
    expect(res.status).toBe(400)
    expect(await res.json()).toHaveProperty('message')
  })

  test('PUT /api/doctors/:id updates a doctor but keeps its id', async () => {
    useFreshDb()
    const res = await put('/api/doctors/d-001', { ...NEW_DOCTOR, id: 'd-999' })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ...NEW_DOCTOR, id: 'd-001' })
    expect(await (await fetch(api('/api/doctors/d-001'))).json()).toEqual({ ...NEW_DOCTOR, id: 'd-001' })
  })

  test('PUT /api/doctors/:id answers 404 for an unknown doctor and 400 for a bad body', async () => {
    useFreshDb()
    expect((await put('/api/doctors/nope', NEW_DOCTOR)).status).toBe(404)
    expect((await put('/api/doctors/d-001', { ...NEW_DOCTOR, fee: 0 })).status).toBe(400)
  })

  test('DELETE /api/doctors/:id removes a doctor without upcoming bookings', async () => {
    const db = useFreshDb()
    const busy = new Set(db.bookings.filter((b) => b.status === 'confirmed' && b.date >= TODAY).map((b) => b.doctorId))
    const free = db.doctors.find((d) => !busy.has(d.id))!

    const res = await del(`/api/doctors/${free.id}`)
    expect(res.status).toBe(204)
    expect((await fetch(api(`/api/doctors/${free.id}`))).status).toBe(404)
    expect((await del(`/api/doctors/${free.id}`)).status).toBe(404)
  })

  test('DELETE /api/doctors/:id answers 409 while the doctor has upcoming bookings', async () => {
    const db = useFreshDb()
    const upcoming = db.bookings.find((b) => b.status === 'confirmed' && b.date >= TODAY)!

    const res = await del(`/api/doctors/${upcoming.doctorId}`)
    expect(res.status).toBe(409)
    expect((await res.json()).message).toMatch(/upcoming booking/)
    expect((await fetch(api(`/api/doctors/${upcoming.doctorId}`))).status).toBe(200)
  })

  test('a new doctor gets a fresh id even after a delete', async () => {
    const db = useFreshDb()
    const busy = new Set(db.bookings.filter((b) => b.status === 'confirmed' && b.date >= TODAY).map((b) => b.doctorId))
    const created: Doctor = await (await post('/api/doctors', NEW_DOCTOR)).json()
    expect(busy.has(created.id)).toBe(false)
    await del(`/api/doctors/${created.id}`)

    const next: Doctor = await (await post('/api/doctors', NEW_DOCTOR)).json()
    expect(next.id).not.toBe(created.id)
  })

  test('GET /api/claims returns claims made from past bookings, in cents', async () => {
    const db = useFreshDb()
    const claims: Claim[] = await (await fetch(api('/api/claims'))).json()
    expect(claims.length).toBeGreaterThan(10)
    const bookingIds = new Set(db.bookings.map((b) => b.id))
    for (const claim of claims) {
      expect(bookingIds.has(claim.bookingId!)).toBe(true)
      expect(claim.careDate < TODAY).toBe(true)
      expect(Number.isInteger(claim.amountCents)).toBe(true)
    }
  })

  test('seeded data is the same on every run', () => {
    expect(createDb({ today: TODAY })).toEqual(createDb({ today: TODAY }))
  })

  test('returns a 500 when the error rate hits', async () => {
    server.use(...createHandlers({ delayMs: [0, 0], errorRate: 1 }))
    const res = await fetch(api('/api/doctors'))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ message: 'Random server error (mock)' })
  })
})
