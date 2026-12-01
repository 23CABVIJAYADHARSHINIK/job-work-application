import { useState } from 'react'
import { RETURN_TYPES, formatDate, getPendingQty, getReturnErrors, getReturnTotal } from './logic.js'

export function StatusBadge({ status }) {
  const tone = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`status-badge status-${tone}`}>{status}</span>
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

export function FormField({ label, error, hint, children, className = '' }) {
  const id = children.props.id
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

export function OrderTable({ orders, sort, onSort, onOpen, onDispatch, onReturn }) {
  const columns = [
    ['id', 'Job order'],
    ['subcontractor', 'Subcontractor'],
    ['item', 'Item / process'],
    ['totalQty', 'Ordered'],
    ['dispatchedQty', 'Sent'],
    ['pendingQty', 'At subcontractor'],
    ['expectedReturnDate', 'Due date'],
    ['status', 'Status'],
  ]
  return (
    <div className="table-scroll">
      <table className="orders-table">
        <thead>
          <tr>{columns.map(([key, title]) => (
            <th key={key} scope="col">
              <button className="sort-button" onClick={() => onSort(key)} aria-label={`Sort by ${title}`}>
                {title}<span aria-hidden="true">{sort.key === key ? (sort.direction === 'asc' ? ' ↑' : ' ↓') : ' ↕'}</span>
              </button>
            </th>
          ))}<th scope="col">Actions</th></tr>
        </thead>
        <tbody>
          {orders.map((order) => {
            const isOverdue = order.pendingQty > 0 && order.expectedReturnDate < new Date().toISOString().slice(0, 10)
            return (
              <tr key={order.id} className={isOverdue ? 'overdue-row' : ''}>
                <td><button className="text-button order-link" onClick={() => onOpen(order.id)}>{order.id}</button>{isOverdue && <span className="overdue-flag">Overdue</span>}</td>
                <td>{order.subcontractor}</td>
                <td><strong className="table-item">{order.item}</strong><span className="table-subtext">{order.process}</span></td>
                <td>{order.totalQty.toLocaleString()}</td>
                <td>{order.dispatchedQty.toLocaleString()}</td>
                <td><strong>{order.pendingQty.toLocaleString()}</strong></td>
                <td><span className={isOverdue ? 'due-date overdue-text' : ''}>{formatDate(order.expectedReturnDate)}</span></td>
                <td><StatusBadge status={order.status} /></td>
                <td><div className="table-actions">
                  <button className="icon-button" aria-label={`View ${order.id}`} title="View order" onClick={() => onOpen(order.id)}>↗</button>
                  {order.totalQty > order.dispatchedQty && <button className="icon-button" aria-label={`Dispatch ${order.id}`} title="Dispatch" onClick={() => onDispatch(order.id)}>＋</button>}
                  {order.pendingQty > 0 && <button className="icon-button" aria-label={`Record return for ${order.id}`} title="Record return" onClick={() => onReturn(order.id)}>↩</button>}
                </div></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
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

