# Forgeflow · Job Work Management

A responsive ERP-style interface for tracking manufacturing components sent to subcontractors, reconciling returns, and following up overdue work.

## Run locally

```sh
npm install
npm run dev
```

Vite prints the local URL when the development server is ready. Run `npm run build` for a production build, `npm run lint` for ESLint, and `npm test` for the logic and mock API tests.

## Modules

- **Work Dashboard:** live order, dispatch, return, pending, overdue, and completion KPIs; progress breakdown; recent activity; and partner balances.
- **Job Work Orders:** create orders, search by ID, filter by status/subcontractor/overdue state, sort columns, and page through results.
- **Order details:** order and dispatch information, reconciliation cards, progress bars, and a read-only event timeline.
- **Subcontractors:** create independent partner records with optional contact details, then review partner summaries, completion metrics, order filters, and individual activity.
- **Dispatch Management / Return Management:** searchable registers with subcontractor and date filters.
- **Reports & Analytics:** current throughput and status summaries with CSV export.
- **Settings:** configurable overdue grace period, persisted in this browser.

## Product and implementation decisions

- Pages are separate views with a fixed navigation sidebar; shared React state keeps KPIs, registers, order details, and subcontractor summaries in sync after mutations.
- `src/mockApi.js` is an asynchronous local API stub for list, detail, create, dispatch, and return operations. It seeds five unique sample orders and stores changes in browser `localStorage`; no backend is required. Use the browser's site-data controls to reset the workspace.
- Previously saved duplicate order IDs are migrated to a unique list. A legacy order with dispatched pieces but no transaction history is represented in dispatch totals and labeled as a historical balance; its unknown date and challan are explicitly not invented.
- Subcontractors created from the Subcontractors page are stored separately from orders, so they appear immediately and remain available for future orders even before any work is assigned.
- Order statuses and balances are normalized from the piece counts. Pending quantity is dispatched minus accepted, rejected, rework, and scrap quantities.
- Dispatch quantities cannot exceed the remaining order quantity. Return quantities must be whole, non-negative pieces, cannot exceed the outstanding balance, and require a confirmation step.
- Reusable components include summary cards, status badges, form fields, data tables, and loading/error/empty states. Inputs are labeled, errors are announced, and keyboard focus is visible.

## Mock API contract

The local API module exposes equivalents of:

- `GET /orders?status=&subcontractor=&overdue=`
- `GET /orders/:id`
- `POST /orders/:id/dispatch` with `{ challanNo, date, quantity }`
- `POST /orders/:id/return` with `{ accepted, rejected, rework, scrap }`

This is a front-end stub rather than an HTTP server. The API boundary is isolated in one module and can be replaced with `fetch` calls or MSW without coupling page components to storage.

## With more time

- Connect the isolated API boundary to a versioned backend with shared request/response types and server-side validation.
- Add role-based access, audit metadata (actor and timestamp), and explicit correction workflows rather than editing history.
- Add API-level integration tests for concurrent updates and browser-driven accessibility tests at tablet and desktop breakpoints.
- Add real subcontractor contact records, saved filters, and more detailed report periods.
