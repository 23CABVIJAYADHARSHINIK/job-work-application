import { useMemo, useState } from 'react'
import { AppIcon, DataTable, EmptyState, FormField, StatusBadge, SummaryCard } from '../components.jsx'
import { PageIntro, PanelTitle } from './DashboardPage.jsx'
import { formatDate, getOrderStatus, getPendingQty, getReconciliation, getReturnedQty, isOrderOverdue } from '../logic.js'

const ORDER_STATES = ['Open', 'Partially Dispatched', 'In Process', 'Partially Returned', 'Closed']

export function OrdersPage({ orders, overdueGraceDays, onOpenOrder, onCreate, onDispatch, onReturn }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [subcontractor, setSubcontractor] = useState('')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [sort, setSort] = useState({ key: 'id', direction: 'asc' })
  const [pagination, setPagination] = useState({ filterKey: '', page: 1 })
  const pageSize = 5
  const partners = [...new Set(orders.map((order) => order.subcontractor))].sort()
  const filterKey = JSON.stringify([search, status, subcontractor, overdueOnly])

  const filteredOrders = useMemo(() => {
    let rows = [...orders]
    if (status) rows = rows.filter((order) => getOrderStatus(order) === status)
    if (subcontractor) rows = rows.filter((order) => order.subcontractor === subcontractor)
    if (overdueOnly) rows = rows.filter((order) => isOrderOverdue(order, overdueGraceDays))
    const query = search.trim().toLowerCase()
    if (query) rows = rows.filter((order) => order.id.toLowerCase().includes(query))
    rows.sort((a, b) => {
      const sortValue = sort.key === 'returnedQty' ? getReturnedQty : (order) => order[sort.key] ?? ''
      const left = sortValue(a)
      const right = sortValue(b)
      const comparison = typeof left === 'number' ? left - right : String(left).localeCompare(String(right))
      return comparison * (sort.direction === 'asc' ? 1 : -1)
    })
    return rows
  }, [orders, status, subcontractor, overdueOnly, search, overdueGraceDays, sort])
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize))
  const requestedPage = pagination.filterKey === filterKey ? pagination.page : 1
  const currentPage = Math.min(requestedPage, pageCount)
  const pageOrders = filteredOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const firstVisible = filteredOrders.length ? (currentPage - 1) * pageSize + 1 : 0
  const lastVisible = Math.min(currentPage * pageSize, filteredOrders.length)

  const setSortKey = (key) => setSort((current) => ({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }))
  const columns = [
    { key: 'id', label: 'Job work order ID', sortable: true, render: (order) => <button className="text-button id-link" onClick={() => onOpenOrder(order.id)}>{order.id}</button> },
    { key: 'subcontractor', label: 'Subcontractor', sortable: true },
    { key: 'item', label: 'Item / process', sortable: true, render: (order) => <><strong className="table-main">{order.item}</strong><small className="table-sub">{order.process}</small></> },
    { key: 'totalQty', label: 'Ordered', sortable: true, render: (order) => order.totalQty.toLocaleString() },
    { key: 'dispatchedQty', label: 'Dispatched', sortable: true, render: (order) => order.dispatchedQty.toLocaleString() },
    { key: 'returnedQty', label: 'Returned', sortable: true, render: (order) => getReturnedQty(order).toLocaleString() },
    { key: 'pendingQty', label: 'Pending', sortable: true, render: (order) => <strong className={getPendingQty(order) ? 'pending-number' : ''}>{getPendingQty(order).toLocaleString()}</strong> },
    { key: 'expectedReturnDate', label: 'Expected return', sortable: true, render: (order) => <span className={isOrderOverdue(order, overdueGraceDays) ? 'overdue-text' : ''}>{formatDate(order.expectedReturnDate)}</span> },
    { key: 'status', label: 'Status', sortable: true, render: (order) => <span className="badge-stack"><StatusBadge status={getOrderStatus(order)} />{isOrderOverdue(order, overdueGraceDays) && <StatusBadge status="Overdue" />}</span> },
    { key: 'actions', label: 'Actions', render: (order) => <div className="table-actions">
      {order.dispatchedQty < order.totalQty && <button className="icon-button" aria-label={`Dispatch ${order.id}`} onClick={() => onDispatch(order.id)}><AppIcon name="dispatch" size={15} /></button>}
      {getPendingQty(order) > 0 && <button className="icon-button" aria-label={`Record return for ${order.id}`} onClick={() => onReturn(order.id)}><AppIcon name="returns" size={15} /></button>}
      <button className="icon-button" aria-label={`View ${order.id}`} onClick={() => onOpenOrder(order.id)}><AppIcon name="arrow" size={15} /></button>
    </div> },
  ]

  return (
    <section className="page">
      <PageIntro eyebrow="ORDER CONTROL" title="Job Work Orders" description="Create, monitor, and reconcile every order sent for outsourced processing." action={<button className="button button-primary" onClick={onCreate}><span className="button-plus">＋</span> Create new job work order</button>} />
      <section className="panel orders-panel">
        <PanelTitle title="All job work orders" description={`${filteredOrders.length} of ${orders.length} orders match your filters`} action={<span className="data-total">{orders.length} total</span>} />
        <div className="filter-toolbar">
          <label className="search-field"><AppIcon name="orders" size={15} /><input aria-label="Search by job work order ID" placeholder="Search by order ID…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <label className="filter-select"><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{ORDER_STATES.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="filter-select"><span className="sr-only">Filter by subcontractor</span><select value={subcontractor} onChange={(event) => setSubcontractor(event.target.value)}><option value="">All subcontractors</option>{partners.map((partner) => <option key={partner}>{partner}</option>)}</select></label>
          <label className="overdue-filter"><input type="checkbox" checked={overdueOnly} onChange={(event) => setOverdueOnly(event.target.checked)} /><span>Overdue only</span></label>
        </div>
        <DataTable columns={columns} rows={pageOrders} sort={sort} onSort={setSortKey} emptyMessage="No orders match these filters. Try changing your search or filters." />
        <div className="table-footer"><span>Showing <strong>{firstVisible}–{lastVisible}</strong> of <strong>{filteredOrders.length}</strong> job work orders</span><div className="table-footer-actions"><button className="text-button" onClick={() => { setSearch(''); setStatus(''); setSubcontractor(''); setOverdueOnly(false) }}>Clear filters</button><button className="text-button" onClick={() => setPagination({ filterKey, page: Math.max(1, currentPage - 1) })} disabled={currentPage === 1} aria-label="Previous orders page">Previous</button><span>Page {currentPage} of {pageCount}</span><button className="text-button" onClick={() => setPagination({ filterKey, page: Math.min(pageCount, currentPage + 1) })} disabled={currentPage === pageCount} aria-label="Next orders page">Next</button></div></div>
      </section>
    </section>
  )
}

export function OrderDetailPage({ order, transactions, overdueGraceDays = 0, onBack, onDispatch, onReturn }) {
  const reconciliation = getReconciliation(order)
  const dispatchProgress = order.totalQty ? Math.min((order.dispatchedQty / order.totalQty) * 100, 100) : 0
  const returnProgress = order.dispatchedQty ? Math.min((getReturnedQty(order) / order.dispatchedQty) * 100, 100) : 0
  const dispatches = transactions.filter((entry) => entry.type === 'Dispatch').sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  const history = [...transactions].sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.transactionId.localeCompare(b.transactionId))
  const remainingToDispatch = Math.max(0, order.totalQty - order.dispatchedQty)
  const isOverdue = isOrderOverdue(order, overdueGraceDays)

  return (
    <section className="page detail-page">
      <button className="text-button back-link" onClick={onBack}>← Back to Job Work Orders</button>
      <div className="page-heading detail-page-heading">
        <div><div className="eyebrow">JOB WORK ORDER <span className="eyebrow-divider">/</span> {order.id}</div><h1>{order.item}</h1><p className="page-description">{order.process} <span className="dot-separator">·</span> {order.subcontractor}</p></div>
        <div className="detail-actions">{remainingToDispatch > 0 && <button className="button button-secondary" onClick={onDispatch}><AppIcon name="dispatch" size={16} /> Dispatch more</button>}{reconciliation.pending > 0 && <button className="button button-primary" onClick={onReturn}><AppIcon name="returns" size={16} /> Record return</button>}</div>
      </div>

      <section className="panel information-panel">
        <PanelTitle title="Order Information" description="The job, supplier, and expected completion details" action={<span className="badge-stack"><StatusBadge status={getOrderStatus(order)} />{isOverdue && <StatusBadge status="Overdue" />}</span>} />
        <div className="information-grid">
          <InfoCell label="Job work order ID" value={order.id} />
          <InfoCell label="Subcontractor" value={order.subcontractor} />
          <InfoCell label="Item name" value={order.item} />
          <InfoCell label="Process name" value={order.process} />
          <InfoCell label="Order quantity" value={`${order.totalQty.toLocaleString()} pcs`} />
          <InfoCell label="Rate per piece" value={`₹${Number(order.ratePerPiece).toLocaleString('en-IN')}`} />
          <InfoCell label="Expected return date" value={formatDate(order.expectedReturnDate)} />
          <InfoCell label="Remaining to dispatch" value={`${remainingToDispatch.toLocaleString()} pcs`} />
        </div>
      </section>

      <div className="detail-kpis">
        <SummaryCard label="Accepted quantity" value={reconciliation.accepted.toLocaleString()} detail="Quality approved" icon={<span>✓</span>} tone="kpi-green" />
        <SummaryCard label="Rejected quantity" value={reconciliation.rejected.toLocaleString()} detail="Returned as rejected" icon={<span>!</span>} tone="kpi-red" />
        <SummaryCard label="Rework quantity" value={reconciliation.rework.toLocaleString()} detail="Needs further work" icon={<span>↻</span>} tone="kpi-purple" />
        <SummaryCard label="Scrap quantity" value={reconciliation.scrap.toLocaleString()} detail="Not recoverable" icon={<span>×</span>} tone="kpi-slate" />
        <SummaryCard label="Pending quantity" value={reconciliation.pending.toLocaleString()} detail="Still with subcontractor" icon={<span>◷</span>} tone="kpi-amber" />
      </div>

      <div className="dashboard-grid dashboard-grid-main">
        <section className="panel progress-panel detail-progress">
          <PanelTitle title="Progress Tracking" description={`${order.dispatchedQty.toLocaleString()} of ${order.totalQty.toLocaleString()} pieces dispatched`} action={<strong className="progress-percent">{Math.round(dispatchProgress)}%</strong>} />
          <div className="progress-track"><span className="progress-dispatched" style={{ width: `${dispatchProgress}%` }} /></div>
          <div className="progress-labels"><span>Dispatched <strong>{order.dispatchedQty.toLocaleString()}</strong></span><span>Order quantity <strong>{order.totalQty.toLocaleString()}</strong></span></div>
          <div className="secondary-progress-label"><span>Returned / reconciled</span><strong>{Math.round(returnProgress)}% · {getReturnedQty(order).toLocaleString()} pcs</strong></div>
          <div className="progress-track progress-track-small"><span className="progress-returned" style={{ width: `${returnProgress}%` }} /></div>
        </section>
        <section className="panel dispatch-info-panel">
          <PanelTitle title="Dispatch Information" description="Challans and quantities sent" />
          {dispatches.length === 0 ? <EmptyState title="Nothing dispatched yet">Use “Dispatch more” when pieces are ready to send.</EmptyState> : <div className="dispatch-record-list">{dispatches.map((entry) => <div className="dispatch-record" key={entry.transactionId}>
            <span className="record-icon record-blue"><AppIcon name="dispatch" size={16} /></span><span className="record-main"><strong>{entry.challanNo}</strong><small>{formatDate(entry.date)}</small></span><strong className="record-quantity">{entry.quantity.toLocaleString()} pcs</strong>
          </div>)}</div>}
        </section>
      </div>

      <section className="panel history-panel" id="order-history">
        <PanelTitle title="Order History" description="Chronological, read-only record of dispatches and returns" action={<span className="locked-label">READ ONLY</span>} />
        {history.length === 0 ? <EmptyState title="No activity recorded">The timeline will appear after the first dispatch.</EmptyState> : <ol className="timeline">{history.map((entry) => <li className="timeline-item" key={entry.transactionId}>
          <span className={`timeline-marker ${entry.type === 'Dispatch' ? 'dispatch' : 'return'}`}><AppIcon name={entry.type === 'Dispatch' ? 'dispatch' : 'returns'} size={14} /></span>
          <div className="timeline-content"><div className="timeline-event-heading"><strong>{entry.isHistoricalBalance ? 'Historical dispatch balance' : entry.type === 'Dispatch' ? 'Dispatched to subcontractor' : 'Return received'}</strong><time>{formatDate(entry.date)}</time></div>
            <p>{entry.type === 'Dispatch'
              ? <>{entry.quantity.toLocaleString()} pieces{entry.isHistoricalBalance ? ' known to be dispatched; date and challan unavailable' : <> · Challan <strong>{entry.challanNo}</strong></>}</>
              : <>{['accepted', 'rejected', 'rework', 'scrap'].filter((key) => entry.quantities[key]).map((key) => `${entry.quantities[key].toLocaleString()} ${key}`).join(' · ')} · {entry.pendingAfter.toLocaleString()} pending after return</>}
            </p>
          </div>
        </li>)}</ol>}
      </section>
    </section>
  )
}

export function CreateOrderPage({ existingSubcontractors, onCancel, onSubmit, busy }) {
  const [values, setValues] = useState({ subcontractor: '', item: '', process: '', totalQty: '', ratePerPiece: '', expectedReturnDate: '' })
  const [errors, setErrors] = useState({})
  const set = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: '' }))
  }

  function submit(event) {
    event.preventDefault()
    const next = {}
    if (!values.subcontractor.trim()) next.subcontractor = 'Enter a subcontractor name.'
    if (!values.item.trim()) next.item = 'Enter an item name or part number.'
    if (!values.process.trim()) next.process = 'Enter the process to be performed.'
    if (!Number.isInteger(Number(values.totalQty)) || Number(values.totalQty) <= 0) next.totalQty = 'Enter a whole number greater than 0.'
    if (values.ratePerPiece === '' || !Number.isFinite(Number(values.ratePerPiece)) || Number(values.ratePerPiece) < 0) next.ratePerPiece = 'Enter a rate of 0 or greater.'
    if (!values.expectedReturnDate) next.expectedReturnDate = 'Choose an expected return date.'
    setErrors(next)
    if (Object.keys(next).length) return
    onSubmit({ ...values, totalQty: Number(values.totalQty), ratePerPiece: Number(values.ratePerPiece) })
  }

  return (
    <section className="page">
      <button className="text-button back-link" onClick={onCancel}>← Back to Job Work Orders</button>
      <PageIntro eyebrow="ORDER SETUP" title="Create Job Work Order" description="Set up a new order before sending components out for processing." />
      <div className="create-order-layout">
        <section className="panel create-order-panel"><PanelTitle title="Order details" description="Fields marked with * are required." />
          <form className="workflow-form create-order-form" onSubmit={submit} noValidate>
            <div className="create-form-grid">
              <FormField label="Subcontractor *" error={errors.subcontractor}><input id="new-subcontractor" list="subcontractor-options" value={values.subcontractor} onChange={(event) => set('subcontractor', event.target.value)} placeholder="Choose or enter a subcontractor" aria-invalid={Boolean(errors.subcontractor)} /><datalist id="subcontractor-options">{existingSubcontractors.map((name) => <option key={name} value={name} />)}</datalist></FormField>
              <FormField label="Item name / part number *" error={errors.item}><input id="new-item" value={values.item} onChange={(event) => set('item', event.target.value)} placeholder="e.g. Drive shaft · DS-440" aria-invalid={Boolean(errors.item)} /></FormField>
              <FormField label="Process name *" error={errors.process}><input id="new-process" value={values.process} onChange={(event) => set('process', event.target.value)} placeholder="e.g. Induction hardening" aria-invalid={Boolean(errors.process)} /></FormField>
              <FormField label="Ordered quantity *" error={errors.totalQty}><input id="new-quantity" type="number" min="1" step="1" value={values.totalQty} onChange={(event) => set('totalQty', event.target.value)} placeholder="0" aria-invalid={Boolean(errors.totalQty)} /></FormField>
              <FormField label="Rate per piece (₹) *" error={errors.ratePerPiece}><input id="new-rate" type="number" min="0" step="0.01" value={values.ratePerPiece} onChange={(event) => set('ratePerPiece', event.target.value)} placeholder="0.00" aria-invalid={Boolean(errors.ratePerPiece)} /></FormField>
              <FormField label="Expected return date *" error={errors.expectedReturnDate}><input id="new-due-date" type="date" value={values.expectedReturnDate} onChange={(event) => set('expectedReturnDate', event.target.value)} aria-invalid={Boolean(errors.expectedReturnDate)} /></FormField>
            </div>
            <div className="form-footer"><button type="button" className="button button-secondary" onClick={onCancel}>Cancel</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Creating…' : 'Create job work order'}</button></div>
          </form>
        </section>
        <aside className="panel create-order-aside"><span className="aside-icon"><AppIcon name="orders" size={20} /></span><h2>Start with a clear order</h2><p>Once created, the order will appear in your work queue. Dispatch and return records will track piece movement against this quantity.</p><div className="aside-rule" /><div className="aside-note"><strong>Good to know</strong><span>Order IDs are generated automatically. A new order starts in Open status with no pieces dispatched.</span></div></aside>
      </div>
    </section>
  )
}

function InfoCell({ label, value }) {
  return <div className="info-cell"><span>{label}</span><strong>{value}</strong></div>
}
