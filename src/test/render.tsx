import { render } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '../app/routes'
import { makeStore } from '../app/store'

/** Renders the whole app at a given URL, with a fresh store and an in-memory router. */
export function renderApp(url = '/') {
  const store = makeStore()
  const router = createMemoryRouter(routes, { initialEntries: [url] })
  return {
    store,
    router,
    ...render(
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>,
    ),
  }
}