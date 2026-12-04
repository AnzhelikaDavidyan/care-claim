import { setupServer } from 'msw/node'
import { createDb } from '../mocks/db'
import { createHandlers } from '../mocks/handlers'

/** No delay, no random errors: tests must be fast and repeatable. */
const freshHandlers = () => createHandlers({ db: createDb(), delayMs: [0, 0], errorRate: 0 })

/** Mock API for tests. Override per test with `server.use(...)`. */
export const server = setupServer(...freshHandlers())

/**
 * Drops per-test overrides and starts again from the seed data, so a doctor
 * added or deleted in one test is not there in the next. Called after each test.
 */
export function resetMockApi() {
  server.resetHandlers(...freshHandlers())
}
