import { fireEvent, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

/** Opens the doctors page and waits for the seed data (24 doctors). */
async function renderDoctors() {
  const user = userEvent.setup()
  renderApp('/doctors')
  await screen.findByText(/24 doctors/)
  return user
}

/** Types into every field of the open doctor form. */
async function fillDoctorForm(user: UserEvent, dialog: HTMLElement) {
  await user.type(within(dialog).getByLabelText('Name'), '  Dr. Ada Test  ')
  await user.selectOptions(within(dialog).getByLabelText('Specialty'), 'Dentist')
  await user.type(within(dialog).getByLabelText('Clinic'), 'Clinic Test')
  await user.type(within(dialog).getByLabelText('City'), 'Lyon')
  await user.type(within(dialog).getByLabelText('Fee (€)'), '45.5')
}

describe('DoctorsPage: add, edit and delete', () => {
  test('Add: an empty form shows every error and sends nothing', async () => {
    let posted = false
    server.use(
      http.post('/api/doctors', () => {
        posted = true
        return HttpResponse.json({}, { status: 201 })
      }),
    )
    const user = await renderDoctors()

    await user.click(screen.getByRole('button', { name: 'Add doctor' }))
    const dialog = screen.getByRole('dialog', { name: 'Add doctor' })
    expect(within(dialog).getByLabelText('Name')).toHaveFocus()

    await user.click(within(dialog).getByRole('button', { name: 'Add doctor' }))

    expect(within(dialog).getByText("Enter the doctor's name")).toBeInTheDocument()
    expect(within(dialog).getByText('Choose a specialty')).toBeInTheDocument()
    expect(within(dialog).getByText('Enter the clinic')).toBeInTheDocument()
    expect(within(dialog).getByText('Enter the city')).toBeInTheDocument()
    expect(within(dialog).getByText('Enter a fee')).toBeInTheDocument()
    // The error is linked to its field, so a screen reader reads it on focus.
    expect(within(dialog).getByLabelText('Name')).toHaveAccessibleDescription("Enter the doctor's name")
    expect(within(dialog).getByLabelText('Name')).toBeInvalid()
    expect(posted).toBe(false)
  })

  test('Add: saves a valid doctor, closes the modal and shows them in the list', async () => {
    const user = await renderDoctors()

    await user.click(screen.getByRole('button', { name: 'Add doctor' }))
    await fillDoctorForm(user, screen.getByRole('dialog'))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add doctor' }))

    expect(await screen.findByText(/25 doctors/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    // Saved trimmed: the schema's .trim() ran before the request.
    expect(screen.getByRole('heading', { name: 'Dr. Ada Test' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add doctor' })).toHaveFocus()
  })

  test('Add: a failed save keeps the modal open with the server message and the typed values', async () => {
    server.use(
      http.post('/api/doctors', () => HttpResponse.json({ message: 'Server is down' }, { status: 500 }), { once: true }),
    )
    const user = await renderDoctors()

    await user.click(screen.getByRole('button', { name: 'Add doctor' }))
    const dialog = screen.getByRole('dialog')
    await fillDoctorForm(user, dialog)
    await user.click(within(dialog).getByRole('button', { name: 'Add doctor' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Server is down')
    expect(within(dialog).getByLabelText('Name')).toHaveValue('  Dr. Ada Test  ')

    // A second try works: the error goes away and the doctor is added.
    await user.click(within(dialog).getByRole('button', { name: 'Add doctor' }))
    expect(await screen.findByText(/25 doctors/)).toBeInTheDocument()
  })

  test('Edit: opens with the doctor’s values, saves the change and gives focus back to Edit', async () => {
    const user = await renderDoctors()
    const editButton = screen.getByRole('button', { name: 'Edit Dr. Gabriel Martin' })

    await user.click(editButton)
    const dialog = screen.getByRole('dialog', { name: 'Edit doctor' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Dr. Gabriel Martin')

    const city = within(dialog).getByLabelText('City')
    await user.clear(city)
    await user.type(city, 'Nice')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    const card = (await screen.findByText(/· Nice/)).closest('article')!
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(card).getByRole('heading')).toHaveTextContent('Dr. Gabriel Martin')
    expect(screen.getByText(/24 doctors/)).toBeInTheDocument()
    // The same button, not a new one: the list refetch must not rebuild the cards.
    expect(editButton).toBeInTheDocument()
    expect(editButton).toHaveFocus()
  })

  test('Esc closes the modal without saving', async () => {
    const user = await renderDoctors()

    await user.click(screen.getByRole('button', { name: 'Edit Dr. Gabriel Martin' }))
    const dialog = screen.getByRole('dialog')
    await user.clear(within(dialog).getByLabelText('City'))
    await user.type(within(dialog).getByLabelText('City'), 'Nice')
    // A real browser fires `cancel` on Esc; jsdom does not, so we fire it.
    fireEvent(dialog, new Event('cancel', { cancelable: true }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText(/· Nice/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Dr. Gabriel Martin' })).toHaveFocus()
  })

  test('Delete: a doctor with upcoming bookings stays, with the server’s message', async () => {
    const user = await renderDoctors()
    const deleteButton = screen.getByRole('button', { name: 'Delete Dr. Louis Bernard' })

    await user.click(deleteButton)
    const dialog = screen.getByRole('dialog', { name: 'Delete doctor?' })
    expect(dialog).toHaveTextContent('Dr. Louis Bernard will be removed')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/upcoming booking.*Cancel or move them first/)

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Dr. Louis Bernard' })).toBeInTheDocument()
    expect(deleteButton).toHaveFocus()
  })

  test('Delete: removes the doctor and moves focus to the page heading', async () => {
    const user = await renderDoctors()

    await user.click(screen.getByRole('button', { name: 'Delete Dr. Gabriel Martin' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText(/23 doctors/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Dr. Gabriel Martin' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Doctors' })).toHaveFocus()
  })
})
