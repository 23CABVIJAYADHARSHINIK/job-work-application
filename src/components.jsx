import { useState } from 'react'
import { RETURN_TYPES, getPendingQty, getReturnErrors, getReturnTotal } from './logic.js'

export function StatusBadge({ status }) {
  const tone = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`status-badge status-${tone}`}>{status}</span>
}

const iconPaths = {
  dashboard: 'M3 3h8v8H3z M13 3h8v5h-8z M13 10h8v11h-8z M3 13h8v8H3z',
  orders: 'M7 3h10l4 4v14H7z M17 3v5h4 M10 13h8 M10 17h8 M3 7v14h12',
  partners: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M23 11h-6',
  dispatch: 'M4 5h10a3 3 0 0 1 3 3v12 M14 16l3 4 3-4 M7 9h6 M7 13h4',
  returns: 'M20 5H10a3 3 0 0 0-3 3v12 M10 16l-3 4-3-4 M17 9h-5 M17 13h-3',
  reports: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.6 2.8-.2-.1a1.7 1.7 0 0 0-1.8.2l-.2.1h-3.2l-.1-.2a1.7 1.7 0 0 0-1.5-1l-.2-.1-2.8-1.6.1-.2a1.7 1.7 0 0 0-.2-1.8l-.1-.2v-3.2l.2-.1a1.7 1.7 0 0 0 1-1.5l.1-.2 1.6-2.8.2.1a1.7 1.7 0 0 0 1.8-.2l.2-.1h3.2l.1.2a1.7 1.7 0 0 0 1.5 1l.2.1 2.8 1.6-.1.2a1.7 1.7 0 0 0 .2 1.8l.1.2v3.2z',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
}

export function AppIcon({ name, size = 18, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={iconPaths[name] || iconPaths.dashboard} />
    </svg>
  )
}

export function SummaryCard({ label, value, detail, icon, tone = '' }) {
  return (
    <article className={`summary-card ${tone}`}>
      <div className="summary-card-top">
        <span className="summary-icon" aria-hidden="true">{icon}</span>
        <span className="summary-label">{label}</span>
      </div>
      <strong>{value}</strong>
      <span className="summary-detail">{detail}</span>
    </article>
  )
}

export function DataTable({ columns, rows, rowKey = 'id', sort, onSort, onRowClick, emptyMessage = 'No records found.' }) {
  if (!rows.length) return <div className="table-empty">{emptyMessage}</div>
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead><tr>{columns.map((column) => <th key={column.key} scope="col">
          {column.sortable && onSort
            ? <button className="sort-button" onClick={() => onSort(column.key)}>{column.label}<span aria-hidden="true">{sort?.key === column.key ? (sort.direction === 'asc' ? ' ↑' : ' ↓') : ' ↕'}</span></button>
            : column.label}
        </th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row[rowKey]} className={onRowClick ? 'clickable-row' : ''} onClick={onRowClick ? () => onRowClick(row) : undefined}>
          {columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : row[column.key]}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
  )
}

export function FormField({ label, error, hint, children, className = '' }) {
  const field = Array.isArray(children) ? children.find((child) => child?.props?.id) : children
  const id = field?.props?.id
  const errorId = error ? `${id}-error` : undefined
  return (
    <div className={`form-field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error" id={errorId} role="alert">{error}</span>}
    </div>
  )
}

function StatePanel({ title, children, action }) {
  return (
    <div className="state-panel" role="status">
      <span className="state-mark" aria-hidden="true">!</span>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  )
}

export function LoadingState({ label = 'Loading job-work data…' }) {
  return <div className="loading-state" role="status"><span className="spinner" />{label}</div>
}

export function ErrorState({ error, onRetry }) {
  return (
    <StatePanel title="We couldn’t load this view" action={<button className="button button-secondary" onClick={onRetry}>Try again</button>}>
      {error?.message || 'Something went wrong. Please try again.'}
    </StatePanel>
  )
}

export function EmptyState({ title = 'Nothing here yet', children }) {
  return <StatePanel title={title}>{children}</StatePanel>
}

export function DispatchForm({ order, onSubmit, onCancel, busy }) {
  const remaining = order.totalQty - order.dispatchedQty
  const [values, setValues] = useState({ challanNo: '', date: new Date().toISOString().slice(0, 10), quantity: '' })
  const [errors, setErrors] = useState({})
  const validate = (candidate) => {
    const next = {}
    if (!candidate.challanNo.trim()) next.challanNo = 'Enter the delivery challan number.'
    if (!candidate.date) next.date = 'Choose the dispatch date.'
    if (!candidate.quantity || !Number.isInteger(Number(candidate.quantity)) || Number(candidate.quantity) <= 0) {
      next.quantity = 'Enter a whole number greater than 0.'
    } else if (Number(candidate.quantity) > remaining) {
      next.quantity = `Only ${remaining.toLocaleString()} pieces remain to be dispatched.`
    }
    return next
  }
  const set = (key, value) => {
    const nextValues = { ...values, [key]: value }
    setValues(nextValues)
    setErrors((current) => Object.keys(current).length ? validate(nextValues) : current)
  }

  async function submit(event) {
    event.preventDefault()
    const next = validate(values)
    setErrors(next)
    if (Object.keys(next).length) return
    await onSubmit({ challanNo: values.challanNo, date: values.date, quantity: Number(values.quantity) })
  }

  return (
    <form className="workflow-form" onSubmit={submit} noValidate>
      <div className="form-context"><span className="eyebrow">Dispatch against {order.id}</span><p><strong>{order.item}</strong> · {order.subcontractor}</p><p>{remaining.toLocaleString()} pieces still available to dispatch</p></div>
      <div className="form-grid">
        <FormField label="Delivery challan number" error={errors.challanNo}><input id="challanNo" value={values.challanNo} onChange={(event) => set('challanNo', event.target.value)} placeholder="e.g. DC-1942" autoComplete="off" aria-invalid={Boolean(errors.challanNo)} aria-describedby={errors.challanNo ? 'challanNo-error' : undefined} required /></FormField>
        <FormField label="Dispatch date" error={errors.date}><input id="dispatchDate" type="date" value={values.date} onChange={(event) => set('date', event.target.value)} aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'dispatchDate-error' : undefined} required /></FormField>
        <FormField label="Quantity to dispatch" error={errors.quantity} hint={`Maximum ${remaining.toLocaleString()} pieces`} className="full-field"><input id="dispatchQuantity" type="number" min="1" max={remaining} step="1" value={values.quantity} onChange={(event) => set('quantity', event.target.value)} aria-invalid={Boolean(errors.quantity)} aria-describedby={errors.quantity ? 'dispatchQuantity-error' : undefined} required /></FormField>
      </div>
      <div className="form-footer"><button type="button" className="button button-secondary" onClick={onCancel}>Cancel</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Record dispatch'}</button></div>
    </form>
  )
}

export function ReturnForm({ order, onSubmit, onCancel, busy }) {
  const pending = getPendingQty(order)
  const [values, setValues] = useState({ accepted: '', rejected: '', rework: '', scrap: '' })
  const [errors, setErrors] = useState({})
  const [review, setReview] = useState(false)
  const set = (key, value) => {
    const nextValues = { ...values, [key]: value }
    setValues(nextValues)
    setErrors((current) => Object.keys(current).length ? getReturnErrors(nextValues, pending) : current)
    setReview(false)
  }
  const total = getReturnTotal(values)
  const left = pending - total
  const labels = { accepted: 'Accepted', rejected: 'Rejected', rework: 'Rework', scrap: 'Scrap' }

  function reviewReturn(event) {
    event.preventDefault()
    const next = getReturnErrors(values, pending)
    setErrors(next)
    if (!Object.keys(next).length) setReview(true)
  }

  async function confirmReturn() {
    await onSubmit(Object.fromEntries(RETURN_TYPES.map((type) => [type, Number(values[type]) || 0])))
  }

  return (
    <form className="workflow-form" onSubmit={reviewReturn} noValidate>
      <div className="form-context"><span className="eyebrow">Return against {order.id}</span><p><strong>{order.item}</strong> · {order.subcontractor}</p><p>There are <strong>{pending.toLocaleString()} pieces</strong> currently at the subcontractor.</p></div>
      <div className="return-input-grid">
        {RETURN_TYPES.map((type) => (
          <FormField key={type} label={labels[type]} error={errors[type]}>
            <input id={`return-${type}`} type="number" min="0" step="1" value={values[type]} onChange={(event) => set(type, event.target.value)} aria-invalid={Boolean(errors[type])} aria-describedby={errors[type] ? `return-${type}-error` : undefined} placeholder="0" />
          </FormField>
        ))}
      </div>
      {errors.total && <p className="field-error total-error" role="alert">{errors.total}</p>}
      <div className={`live-balance ${left < 0 ? 'balance-negative' : ''}`} aria-live="polite">
        <span>{left >= 0 ? 'Remaining after this return' : 'Over the pending quantity'}</span>
        <strong>{Math.abs(left).toLocaleString()} <small>pieces</small></strong>
        <span className="balance-equation">{total.toLocaleString()} returned of {pending.toLocaleString()}</span>
      </div>
      {review && <section className="confirmation-panel" aria-live="polite">
        <span className="eyebrow">Confirm this return</span>
        <p>Record <strong>{total.toLocaleString()} pieces</strong> for <strong>{order.id}</strong>?</p>
        <ul>{RETURN_TYPES.filter((type) => Number(values[type]) > 0).map((type) => <li key={type}>{labels[type]} <strong>{Number(values[type]).toLocaleString()}</strong></li>)}</ul>
        <div className="confirmation-actions"><button type="button" className="button button-secondary" onClick={() => setReview(false)}>Edit quantities</button><button type="button" className="button button-primary" onClick={confirmReturn} disabled={busy}>{busy ? 'Saving…' : 'Confirm return'}</button></div>
      </section>}
      <div className="form-footer"><button type="button" className="button button-secondary" onClick={onCancel}>Cancel</button>{!review && <button type="submit" className="button button-primary">Review return</button>}</div>
    </form>
  )
}

