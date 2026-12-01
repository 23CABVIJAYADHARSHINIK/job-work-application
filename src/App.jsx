import { useCallback, useEffect, useMemo, useState } from 'react'
import { mockApi } from './mockApi.js'
import { formatDate, getPendingQty, getReconciliation } from './logic.js'
import {
  DispatchForm,
  EmptyState,
  ErrorState,
  LoadingState,
  OrderTable,
  ReturnForm,
  StatusBadge,
  SummaryCard,
} from './components.jsx'
import './App.css'

const PAGE_SIZE = 5

function App() {
  const [view, setView] = useState({ name: 'dashboard' })
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [filters, setFilters] = useState({ search: '', status: '', subcontractor: '', overdue: false })
  const [sort, setSort] = useState({ key: 'id', direction: 'asc' })
  const [page, setPage] = useState(1)
  const [actionBusy, setActionBusy] = useState(false)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await mockApi.listOrders()
      setOrders(result)
    } catch (loadError) {
      setError(loadError)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    mockApi.listOrders().then((result) => {
      if (active) setOrders(result)
    }).catch((loadError) => {
      if (active) setError(loadError)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  const filteredOrders = useMemo(() => {
    let rows = [...orders]
    if (filters.status) rows = rows.filter((order) => order.status === filters.status)
    if (filters.subcontractor) rows = rows.filter((order) => order.subcontractor === filters.subcontractor)
    if (filters.overdue) {
      const today = new Date().toISOString().slice(0, 10)
      rows = rows.filter((order) => order.pendingQty > 0 && order.expectedReturnDate < today)
    }
    const query = filters.search.trim().toLowerCase()
    if (query) rows = rows.filter((order) => `${order.id} ${order.item} ${order.process} ${order.subcontractor}`.toLowerCase().includes(query))
    rows.sort((a, b) => {
      const left = a[sort.key]
      const right = b[sort.key]
      const comparison = typeof left === 'number' ? left - right : String(left).localeCompare(String(right))
      return comparison * (sort.direction === 'asc' ? 1 : -1)
    })
    return rows
  }, [orders, filters, sort])

  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE))
  const visibleOrders = filteredOrders.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const subcontractors = useMemo(() => [...new Set(orders.map((order) => order.subcontractor))].sort(), [orders])
  const overdueCount = orders.filter((order) => order.pendingQty > 0 && order.expectedReturnDate < new Date().toISOString().slice(0, 10)).length
  const openCount = orders.filter((order) => order.status !== 'Closed').length
  const withSubcontractors = orders.reduce((sum, order) => sum + getPendingQty(order), 0)
  const partnerSummary = useMemo(() => subcontractors.map((name) => {
    const partnerOrders = orders.filter((order) => order.subcontractor === name)
    return {
      name,
      sent: partnerOrders.reduce((sum, order) => sum + order.dispatchedQty, 0),
      returned: partnerOrders.reduce((sum, order) => sum + order.acceptedQty + order.rejectedQty + order.reworkQty + order.scrapQty, 0),
      balance: partnerOrders.reduce((sum, order) => sum + getPendingQty(order), 0),
    }
  }), [orders, subcontractors])

  function navigate(nextView) {
    setNotice('')
    setView(nextView)
  }

  function openForm(kind, id) {
    navigate({ name: kind, id })
  }

  async function handleMutation(operation) {
    setActionBusy(true)
    setError(null)
    try {
      await operation()
      await loadOrders()
      setNotice(view.name === 'dispatch' ? 'Dispatch recorded successfully.' : 'Return recorded successfully.')
      setView({ name: 'detail', id: view.id })
    } catch (mutationError) {
      setError(mutationError)
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); navigate({ name: 'dashboard' }) }} aria-label="Forgeflow home">
          <span className="brand-mark">F</span><span>forgeflow<small>OPERATIONS</small></span>
        </a>
        <div className="sidebar-label">WORKSPACE</div>
        <button className={`nav-link ${view.name === 'dashboard' ? 'active' : ''}`} onClick={() => navigate({ name: 'dashboard' })}>
          <span className="nav-icon">▦</span>Job work<span className="nav-count">{orders.length}</span>
        </button>
        <div className="sidebar-bottom"><span className="avatar">OP</span><span>Operations team<small>Manufacturing</small></span><span className="more-mark">···</span></div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Operations</span><span className="breadcrumb-slash">/</span><strong>{view.name === 'dashboard' ? 'Job work' : view.name === 'detail' ? view.id : view.name === 'dispatch' ? 'New dispatch' : 'Record return'}</strong></div>
          <div className="topbar-right"><span className="sync-dot" /> All changes saved <span className="topbar-divider" /><span className="avatar small-avatar">OP</span></div>
        </header>

        {notice && <div className="success-banner" role="status"><span>✓</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
        {error && view.name !== 'dashboard' && <div className="inline-error" role="alert"><span>{error.message}</span><button onClick={() => setError(null)} aria-label="Dismiss error">×</button></div>}

        {view.name === 'dashboard' && <Dashboard
          orders={orders} loading={loading} error={error} retry={loadOrders}
          filters={filters} setFilters={setFilters} sort={sort} setSort={setSort}
          page={page} setPage={setPage} pageCount={pageCount} visibleOrders={visibleOrders}
          filteredOrders={filteredOrders} openOrder={(id) => navigate({ name: 'detail', id })}
          openForm={openForm} subcontractors={subcontractors} openCount={openCount}
          overdueCount={overdueCount} withSubcontractors={withSubcontractors}
          partnerSummary={partnerSummary}
        />}
        {view.name === 'detail' && <OrderDetail key={view.id} id={view.id} onBack={() => navigate({ name: 'dashboard' })} onDispatch={() => openForm('dispatch', view.id)} onReturn={() => openForm('return', view.id)} />}
        {['dispatch', 'return'].includes(view.name) && <WorkflowScreen
          key={`${view.name}-${view.id}`} kind={view.name} id={view.id}
          onBack={() => navigate({ name: 'detail', id: view.id })}
          onSubmit={(values) => handleMutation(() => view.name === 'dispatch' ? mockApi.dispatch(view.id, values) : mockApi.recordReturn(view.id, values))}
          busy={actionBusy}
        />}
      </main>
    </div>
  )
}

function Dashboard({ orders, loading, error, retry, filters, setFilters, sort, setSort, page, setPage, pageCount, visibleOrders, filteredOrders, openOrder, openForm, subcontractors, openCount, overdueCount, withSubcontractors, partnerSummary }) {
  const [dispatchPickerOpen, setDispatchPickerOpen] = useState(false)

  function changeFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(1)
  }

  function changeSort(key) {
    setSort((current) => ({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }))
  }

  return (
    <section className="page dashboard-page">
      <div className="page-heading">
        <div><div className="eyebrow">SUPPLY CHAIN · OUTSOURCED OPERATIONS</div><h1>Job work</h1><p className="page-description">Track every piece sent out and every piece that comes back.</p></div>
        <button className="button button-primary" onClick={() => setDispatchPickerOpen((open) => !open)} aria-expanded={dispatchPickerOpen} aria-controls="dispatch-order-picker" disabled={!orders.some((item) => item.totalQty > item.dispatchedQty)}><span className="button-plus">＋</span> New dispatch</button>
      </div>

      {dispatchPickerOpen && <section className="dispatch-picker panel" id="dispatch-order-picker" aria-label="Choose an order to dispatch">
        <div className="dispatch-picker-heading"><div><h2>Choose an order</h2><p>Select the job order receiving this dispatch.</p></div><button className="text-button" onClick={() => setDispatchPickerOpen(false)}>Close</button></div>
        <div className="dispatch-picker-list">{orders.filter((order) => order.totalQty > order.dispatchedQty).map((order) => <button key={order.id} className="dispatch-picker-option" onClick={() => openForm('dispatch', order.id)}>
          <span><strong>{order.id}</strong><small>{order.item} · {order.subcontractor}</small></span><span className="picker-remaining">{(order.totalQty - order.dispatchedQty).toLocaleString()} pcs left <span aria-hidden="true">→</span></span>
        </button>)}</div>
      </section>}

      {loading ? <LoadingState /> : error ? <ErrorState error={error} onRetry={retry} /> : orders.length === 0 ? <EmptyState title="No job-work orders yet">Create a dispatch to start tracking work with your subcontractors.</EmptyState> : <>
        <div className="summary-grid">
          <SummaryCard label="Open orders" value={openCount} detail="Awaiting completion" icon="◷" />
          <SummaryCard label="Overdue orders" value={overdueCount} detail={overdueCount ? 'Needs follow-up today' : 'All dates on track'} icon="!" tone={overdueCount ? 'summary-warning' : ''} />
          <SummaryCard label="Pieces with subcontractors" value={withSubcontractors.toLocaleString()} detail="Across all active job work" icon="⇢" />
          <div className="summary-note"><span className="summary-note-icon">↗</span><div><strong>Keep work moving</strong><p>Log dispatches and returns to keep your stock reconciliation up to date.</p></div></div>
        </div>

        <section className="panel orders-panel">
          <div className="panel-heading">
            <div><h2>Job-work orders <span className="count-pill">{filteredOrders.length}</span></h2><p>Search and manage outsourced processing</p></div>
            <button className="button button-secondary button-small" onClick={retry} aria-label="Refresh orders">↻ <span>Refresh</span></button>
          </div>
          <div className="filter-toolbar">
            <label className="search-field"><span aria-hidden="true">⌕</span><input aria-label="Search orders" placeholder="Search order, item or partner…" value={filters.search} onChange={(event) => changeFilter('search', event.target.value)} /></label>
            <label className="filter-select"><span className="sr-only">Filter by status</span><select value={filters.status} onChange={(event) => changeFilter('status', event.target.value)}><option value="">All statuses</option>{['Open', 'Partially Dispatched', 'In Process', 'Partially Returned', 'Closed'].map((status) => <option key={status}>{status}</option>)}</select></label>
            <label className="filter-select"><span className="sr-only">Filter by subcontractor</span><select value={filters.subcontractor} onChange={(event) => changeFilter('subcontractor', event.target.value)}><option value="">All subcontractors</option>{subcontractors.map((partner) => <option key={partner}>{partner}</option>)}</select></label>
            <label className="overdue-filter"><input type="checkbox" checked={filters.overdue} onChange={(event) => changeFilter('overdue', event.target.checked)} /><span>Overdue only</span></label>
          </div>
          {filteredOrders.length === 0 ? <EmptyState title="No matching orders">Try changing the search or filters to find what you’re looking for.</EmptyState> : <OrderTable orders={visibleOrders} sort={sort} onSort={changeSort} onOpen={openOrder} onDispatch={(id) => openForm('dispatch', id)} onReturn={(id) => openForm('return', id)} />}
          <div className="table-footer"><span>Showing <strong>{filteredOrders.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filteredOrders.length)}</strong> of <strong>{filteredOrders.length}</strong> orders</span><div className="pagination"><button className="pagination-button" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page">‹</button><span>Page <strong>{page}</strong> of <strong>{pageCount}</strong></span><button className="pagination-button" disabled={page >= pageCount} onClick={() => setPage(page + 1)} aria-label="Next page">›</button></div></div>
        </section>

        <section className="panel partner-panel">
          <div className="panel-heading compact-heading"><div><h2>Subcontractor balance</h2><p>Sent, reconciled and still outside your facility</p></div><span className="eyebrow">BY PARTNER</span></div>
          <div className="partner-grid">{partnerSummary.map((partner, index) => <article className="partner-card" key={partner.name}>
            <div className="partner-title"><span className={`partner-avatar partner-avatar-${index % 4}`}>{partner.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}</span><strong>{partner.name}</strong></div>
            <div className="partner-metrics"><span>Sent <strong>{partner.sent.toLocaleString()}</strong></span><span>Returned <strong>{partner.returned.toLocaleString()}</strong></span><span>Balance <strong className={partner.balance ? 'balance-amount' : ''}>{partner.balance.toLocaleString()}</strong></span></div>
            <div className="partner-progress" aria-label={`${partner.returned} of ${partner.sent} pieces returned`}><span style={{ width: `${partner.sent ? Math.min((partner.returned / partner.sent) * 100, 100) : 0}%` }} /></div>
          </article>)}</div>
        </section>
      </>}
    </section>
  )
}

function OrderDetail({ id, onBack, onDispatch, onReturn }) {
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const load = useCallback(async () => {
    setError(null)
    try { setOrder(await mockApi.getOrder(id)) } catch (loadError) { setError(loadError) } finally { setLoading(false) }
  }, [id])
  useEffect(() => {
    let active = true
    mockApi.getOrder(id).then((result) => {
      if (active) setOrder(result)
    }).catch((loadError) => {
      if (active) setError(loadError)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [id])

  if (loading) return <section className="page"><LoadingState label="Loading order details…" /></section>
  if (error) return <section className="page"><button className="text-button back-link" onClick={onBack}>← All orders</button><ErrorState error={error} onRetry={() => { setLoading(true); load() }} /></section>
  if (!order) return <section className="page"><EmptyState title="Order not found">This order may have been removed.</EmptyState></section>

  const progress = order.totalQty ? Math.round((order.dispatchedQty / order.totalQty) * 100) : 0
  const reconciliation = getReconciliation(order)
  const canDispatch = order.dispatchedQty < order.totalQty
  return (
    <section className="page detail-page">
      <button className="text-button back-link" onClick={onBack}>← All orders</button>
      <div className="detail-heading">
        <div><div className="eyebrow">{order.id} <span className="eyebrow-divider">/</span> JOB WORK ORDER</div><h1>{order.item}</h1><p className="page-description">{order.process} <span className="dot-separator">·</span> {order.subcontractor}</p></div>
        <div className="detail-actions">{canDispatch && <button className="button button-secondary" onClick={onDispatch}>＋ Dispatch more</button>}{order.pendingQty > 0 && <button className="button button-primary" onClick={onReturn}>↩ Record return</button>}</div>
      </div>
      <div className="detail-meta panel"><div><span>Order quantity</span><strong>{order.totalQty.toLocaleString()} pcs</strong></div><div><span>Rate per piece</span><strong>₹{order.ratePerPiece.toLocaleString('en-IN')}</strong></div><div><span>Expected return</span><strong className={order.pendingQty > 0 && order.expectedReturnDate < new Date().toISOString().slice(0, 10) ? 'overdue-text' : ''}>{formatDate(order.expectedReturnDate)}{order.pendingQty > 0 && order.expectedReturnDate < new Date().toISOString().slice(0, 10) ? ' · Overdue' : ''}</strong></div><div><span>Current status</span><StatusBadge status={order.status} /></div></div>
      <section className="panel progress-panel"><div className="progress-heading"><div><h2>Dispatch progress</h2><p>{order.dispatchedQty.toLocaleString()} of {order.totalQty.toLocaleString()} pieces sent to the subcontractor</p></div><strong>{progress}%</strong></div><div className="large-progress"><span style={{ width: `${progress}%` }} /></div><div className="progress-labels"><span>0 pieces</span><span>{order.totalQty.toLocaleString()} pieces ordered</span></div></section>
      <div className="detail-columns">
        <section className="panel reconciliation-panel"><div className="panel-heading"><div><h2>Quantity reconciliation</h2><p>Every piece accounted for, from dispatch through return</p></div></div>
          <div className="reconciliation-list">
            <ReconciliationRow label="Sent to subcontractor" value={reconciliation.sent} kind="sent" />
            <div className="recon-divider" />
            <ReconciliationRow label="Accepted" value={reconciliation.accepted} kind="accepted" />
            <ReconciliationRow label="Rejected" value={reconciliation.rejected} kind="rejected" />
            <ReconciliationRow label="Rework" value={reconciliation.rework} kind="rework" />
            <ReconciliationRow label="Scrap" value={reconciliation.scrap} kind="scrap" />
            <div className="recon-divider" />
            <ReconciliationRow label="Still at subcontractor" value={reconciliation.pending} kind="pending" emphasis />
          </div>
          <p className="recon-equation">{reconciliation.accepted.toLocaleString()} accepted + {reconciliation.rejected.toLocaleString()} rejected + {reconciliation.rework.toLocaleString()} rework + {reconciliation.scrap.toLocaleString()} scrap + {reconciliation.pending.toLocaleString()} pending = {reconciliation.sent.toLocaleString()} sent</p>
        </section>
        <section className="panel timeline-panel"><div className="panel-heading"><div><h2>Activity timeline</h2><p>Dispatch and return records are read-only</p></div><span className="locked-label">◉ LOCKED</span></div>
          {order.history.length === 0 ? <EmptyState title="No activity recorded">This order has not been dispatched yet.</EmptyState> : <ol className="timeline">{[...order.history].reverse().map((entry, index) => <li className="timeline-item" key={`${entry.date}-${index}`}>
            <span className={`timeline-marker ${entry.type.toLowerCase()}`}>{entry.type === 'Dispatch' ? '↗' : '↙'}</span><div className="timeline-content"><div className="timeline-event-heading"><strong>{entry.type === 'Dispatch' ? 'Sent to subcontractor' : 'Return received'}</strong><time>{formatDate(entry.date)}</time></div>
              {entry.type === 'Dispatch' ? <p>{entry.quantities.dispatched.toLocaleString()} pieces dispatched{entry.challanNo ? <> · Challan <strong>{entry.challanNo}</strong></> : null}</p> : <p>{['accepted', 'rejected', 'rework', 'scrap'].filter((key) => entry.quantities[key]).map((key) => `${entry.quantities[key].toLocaleString()} ${key}`).join(' · ')}</p>}
            </div></li>)}</ol>}
        </section>
      </div>
    </section>
  )
}

function ReconciliationRow({ label, value, kind, emphasis = false }) {
  return <div className={`recon-row ${emphasis ? 'recon-emphasis' : ''}`}><span><i className={`recon-dot dot-${kind}`} />{label}</span><strong>{value.toLocaleString()} <small>pcs</small></strong></div>
}

function WorkflowScreen({ kind, id, onBack, onSubmit, busy }) {
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const load = useCallback(async () => {
    setError(null)
    try { setOrder(await mockApi.getOrder(id)) } catch (loadError) { setError(loadError) } finally { setLoading(false) }
  }, [id])
  useEffect(() => {
    let active = true
    mockApi.getOrder(id).then((result) => {
      if (active) setOrder(result)
    }).catch((loadError) => {
      if (active) setError(loadError)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [id])

  if (loading) return <section className="page"><LoadingState label="Preparing order form…" /></section>
  if (error) return <section className="page"><button className="text-button back-link" onClick={onBack}>← Back to order</button><ErrorState error={error} onRetry={() => { setLoading(true); load() }} /></section>
  if (!order) return <section className="page"><EmptyState title="Order not found">This order may have been removed.</EmptyState></section>
  const dispatch = kind === 'dispatch'
  return (
    <section className="page workflow-page">
      <button className="text-button back-link" onClick={onBack}>← Back to order</button>
      <div className="page-heading workflow-heading"><div><div className="eyebrow">{order.id} <span className="eyebrow-divider">/</span> JOB WORK</div><h1>{dispatch ? 'Record a dispatch' : 'Record a return'}</h1><p className="page-description">{dispatch ? 'Log pieces sent to your subcontractor.' : 'Reconcile pieces received back from your subcontractor.'}</p></div><StatusBadge status={order.status} /></div>
      <div className="workflow-layout">
        <section className="panel workflow-panel"><div className="panel-heading"><div><h2>{dispatch ? 'Dispatch details' : 'Return quantities'}</h2><p>{dispatch ? 'A challan and date make each dispatch traceable.' : 'Classify every returned piece before confirming.'}</p></div></div>
          {dispatch ? <DispatchForm order={order} onSubmit={onSubmit} onCancel={onBack} busy={busy} /> : <ReturnForm order={order} onSubmit={onSubmit} onCancel={onBack} busy={busy} />}
        </section>
        <aside className="workflow-aside">
          <div className="panel order-summary-panel"><span className="eyebrow">ORDER SUMMARY</span><h2>{order.item}</h2><p>{order.process}</p><div className="summary-partner"><span className="partner-avatar"> {order.subcontractor.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}</span><strong>{order.subcontractor}</strong></div><div className="aside-divider" /><div className="aside-stat"><span>Order quantity</span><strong>{order.totalQty.toLocaleString()} pcs</strong></div><div className="aside-stat"><span>Sent so far</span><strong>{order.dispatchedQty.toLocaleString()} pcs</strong></div><div className="aside-stat"><span>Accepted so far</span><strong>{order.acceptedQty.toLocaleString()} pcs</strong></div><div className="aside-stat"><span>At subcontractor</span><strong className="balance-amount">{getPendingQty(order).toLocaleString()} pcs</strong></div></div>
          <div className="help-note"><span>i</span><p>{dispatch ? 'Keep the delivery challan number handy. It will be saved in the order timeline.' : 'Return quantities are added to the order’s reconciliation and cannot be edited later.'}</p></div>
        </aside>
      </div>
    </section>
  )
}

export default App
