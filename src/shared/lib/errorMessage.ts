import type { SerializedError } from '@reduxjs/toolkit'
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query'

/** Turns an RTK Query error into a message to show the user. */
export function errorMessage(error: FetchBaseQueryError | SerializedError | undefined): string {
  if (!error) return ''
  // SerializedError: our own code threw (no HTTP status).
  if (!('status' in error)) return error.message ?? 'Something went wrong'
  // The server answered with a body like { message }. `data` is unknown, so check before reading it.
  const data: unknown = error.data
  if (typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string') {
    return data.message
  }
  // FETCH_ERROR, PARSING_ERROR, TIMEOUT_ERROR, CUSTOM_ERROR carry an `error` string.
  if ('error' in error) return error.error
  return `Request failed with status ${error.status}`
}
