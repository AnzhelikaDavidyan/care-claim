# T3 — Book an appointment

**Timebox:** 90 min for the first working pass, then polish. Talk out loud.
**Branch:** `t3-booking-flow`
**Screen:** `/doctors/:id/book`, reached from **Book** on a doctor card.

## Goal

A member picks a day, a free 30-minute slot, enters the patient's details, checks a summary and
confirms. Product reason: every step that confuses people loses a booking. Metrics to quote:
% of flows started that end in a booking, and how often people hit "slot just taken".

## Already done

| File | What it is |
| --- | --- |
| `features/bookings/pages/BookAppointmentPage.tsx` | Placeholder page on the route |
| `features/bookings/types.ts` | `Booking`, `NewBooking` |
| `features/doctors/types.ts` | `Doctor`, `Slot` |
| `features/doctors/doctorsApi.ts` | RTK Query for doctors; add `getDoctor` here |
| `shared/ui/StatePanel.tsx`, `shared/ui/Modal.tsx` | Error/empty panels, modal |
| `mocks/db.ts` | Opening hours and how slots are made (read `scheduleFor` and `slotsFor`) |

## You write

| File | What |
| --- | --- |
| `doctorsApi.ts` | `getDoctor(id)` |
| `features/bookings/bookingsApi.ts` | `getSlots({ doctorId, date })`, `createBooking(NewBooking)` |
| `features/bookings/bookingSchema.ts` | Zod schema for the patient details |
| `BookAppointmentPage.tsx` + small components | The flow below |
| Tests | Below |

## API

| Request | Answer |
| --- | --- |
| `GET /api/doctors/:id` | `200 Doctor`, `404 { message }` if unknown |
| `GET /api/doctors/:id/slots?date=YYYY-MM-DD` | `200 Slot[]` (`available: false` when taken), `[]` on Sundays and past days, `400` for a bad date |
| `POST /api/bookings` with `NewBooking` | `201 Booking`, `400` if a field is missing, `404` unknown doctor, **`409 { message: "This slot was just taken" }`** |

Opening hours: Mon–Fri 09:00–12:00 and 14:00–17:30, Saturday 09:00–12:00, closed on Sunday.
Dates and times are the **clinic's local time** (`Europe/Paris`), as plain strings. Never turn them into a `Date`
in the browser's time zone. In the browser the mock is slow and fails ~10% of requests.

## The flow

1. **Day:** the next 14 days, starting today (clinic time). Sundays show as closed and can't be picked.
2. **Slot:** that day's slots. Taken ones are shown but disabled. No free slot → say so.
3. **Patient:** name and phone required, reason optional (max 200 characters).
4. **Review:** doctor, day, time, patient. **Confirm** sends the booking; **Back** edits the details.
5. **Done:** booking id and a link to Bookings.

## Acceptance criteria

- [ ] The doctor's name and specialty are at the top. Unknown id → "Doctor not found" with a link back.
- [ ] The chosen day and time are in the URL (`?date=2026-12-07&time=09:30`): reload and Back keep them.
- [ ] Changing the day clears the chosen time.
- [ ] Slots load per day, with their own loading and error (Retry) states; the rest of the page stays.
- [ ] Patient details are kept when the user goes Back from Review.
- [ ] Confirm is disabled while sending, so one click makes one booking.
- [ ] **409:** show "This slot was just taken", reload that day's slots, clear the time, send the user back
      to pick another slot. Their patient details are kept.
- [ ] Other errors on Confirm: show the message, keep everything, let them try again.
- [ ] Keyboard only: every step works with Tab, Enter and Space, and focus moves to the new step's heading.
- [ ] No `any`, no `react-hooks` warnings.

## Tests (at least these)

1. Happy path: day → slot → details → confirm → booking id shown, and the slot is now taken.
2. Taken slots are disabled; Sunday can't be picked.
3. Patient details: empty name/phone shows errors and sends nothing.
4. 409: override `POST /api/bookings` once → message, slots reloaded, details kept.
5. Unknown doctor id shows "Doctor not found".

## Be ready to explain

- Where each piece of state lives (URL, form, server cache) and why.
- Why the server checks the slot again, and why the client can't prevent a 409, only handle it.
- Why the slots cache must be refreshed after a 409 **and** after a success.
- Dates as `YYYY-MM-DD` strings vs `Date` objects, and the time zone bug you avoided.

## After the task: 3 lines

1. What was hard:
2. What I'd say in the interview:
3. Product reason (user + metric):
