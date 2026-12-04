import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { resetMockApi, server } from './server'

// jsdom has <dialog> but not its methods. This stand-in only toggles `open`, which is enough for
// roles and visibility. It does not trap focus, and Esc does not fire `cancel`: tests fire that event themselves.
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  resetMockApi()
})
afterAll(() => server.close())
