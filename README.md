# Forgeflow · Job work

A responsive job-work management interface for tracking manufacturing components sent to external subcontractors, reconciling returns, and following up overdue work.

## Run locally

```sh
npm install
npm run dev
```

Vite prints the local URL when the development server is ready. `npm run build` creates the production bundle, `npm run lint` checks the source, and `npm test` runs the reconciliation and return-validation tests.

## Product and implementation decisions

- The dashboard is the home screen and provides status, partner, text-search, overdue filters, sortable columns, pagination, and partner-level sent/returned/balance totals.
- Orders open a detail view with a dispatch progress indicator, a piece-by-piece reconciliation, and an append-only activity timeline. Dispatch and return records are never editable or deletable from the interface.
- Dispatch quantities are capped by the un-dispatched order quantity. Return quantities are validated as non-negative whole numbers, capped by the outstanding quantity, and reviewed in a confirmation summary before recording.
- The UI uses a small set of reusable primitives for summary cards, status badges, form fields, order tables, and loading/error/empty states. Forms use labels, inline validation, keyboard-accessible controls, and visible focus rings.
- `src/mockApi.js` is a local, asynchronous API stub implementing list, detail, dispatch, and return operations. It introduces a short delay so loading states can be seen, seeds six realistic example orders, and persists updates in browser `localStorage` so refreshes do not discard work. Use the browser's site-data controls to reset the sample data.
- Summary values and order statuses are derived from piece counts; the outstanding quantity is dispatched minus accepted, rejected, rework, and scrap quantities. The timeline is the record of each dispatch and return.

## Mock API contract

The local API module exposes equivalents of:

- `GET /orders?status=&subcontractor=&overdue=`
- `GET /orders/:id`
- `POST /orders/:id/dispatch` with `{ challanNo, date, quantity }`
- `POST /orders/:id/return` with `{ accepted, rejected, rework, scrap }`

It is a front-end stub rather than an HTTP server. The API boundary is isolated in one module, so it can be replaced with `fetch` calls to a real service or a tool such as MSW without coupling the views to storage.

## With more time

- Connect the isolated API boundary to a versioned backend and define shared request/response types and server-side validation.
- Add role-based access, audit metadata (actor and timestamp), and explicit correction workflows rather than allowing historical events to be changed.
- Add server-side filtering/sorting/pagination, richer API error codes, and integration tests for concurrent dispatch/return updates.
- Add export, saved filters, and a broader test suite covering accessible browser workflows at tablet and desktop breakpoints.
