import { useMemo, useState } from 'react'
import { AppIcon, DataTable, EmptyState, FormField, StatusBadge, SummaryCard } from '../components.jsx'
import { PageIntro, PanelTitle } from './DashboardPage.jsx'
import { formatDate, getOrderStatus, getPendingQty, getReturnedQty, isOrderOverdue } from '../logic.js'

export function SubcontractorsPage({ subcontractors, onOpen, onCreate }) {
  const totalOrders = subcontractors.reduce((sum, partner) => sum + partner.orders.length, 0)
  const totalPending = subcontractors.reduce((sum, partner) => sum + partner.pendingQty, 0)
  const totalSent = subcontractors.reduce((sum, partner) => sum + partner.totalSent, 0)

  return (
    <section className="page">
      <PageIntro eyebrow="SUPPLIER NETWORK" title="Subcontractors" description="Review partner workloads, piece balances, and completion performance." action={<button className="button button-primary" onClick={onCreate}><span className="button-plus">＋</span> Create Subcontractor</button>} />
      {subcontractors.length === 0
        ? <EmptyState title="No subcontractors found">Create a subcontractor or add one while creating a job work order.</EmptyState>
        : <>
          <div className="detail-kpis partner-kpis">
            <SummaryCard label="Subcontractor partners" value={subcontractors.length} detail="With assigned work" icon={<AppIcon name="partners" />} tone="kpi-blue" />
            <SummaryCard label="Assigned orders" value={totalOrders} detail="Across all partners" icon={<AppIcon name="orders" />} tone="kpi-purple" />
            <SummaryCard label="Total sent" value={totalSent.toLocaleString()} detail="Pieces dispatched" icon={<AppIcon name="dispatch" />} tone="kpi-teal" />
            <SummaryCard label="Pending outside" value={totalPending.toLocaleString()} detail="Pieces with partners" icon={<AppIcon name="returns" />} tone="kpi-amber" />
          </div>
          <div className="subcontractor-card-grid">{subcontractors.map((partner, index) => <button className="subcontractor-card panel" key={partner.name} onClick={() => onOpen(partner.name)}>
            <div className="subcontractor-card-head"><span className={`partner-avatar partner-avatar-${index % 4}`}>{partner.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}</span><span className="subcontractor-heading"><strong>{partner.name}</strong><small>{[partner.contactName, partner.phone, partner.email].filter(Boolean).join(' · ') || 'Contact information not provided'}</small></span><AppIcon name="arrow" size={17} className="card-arrow" /></div>
            <div className="partner-stat-grid"><div><span>Assigned orders</span><strong>{partner.orders.length}</strong></div><div><span>Active</span><strong>{partner.activeOrders}</strong></div><div><span>Total sent</span><strong>{partner.totalSent.toLocaleString()}</strong></div><div><span>Total returned</span><strong>{partner.totalReturned.toLocaleString()}</strong></div><div><span>Pending</span><strong className={partner.pendingQty ? 'pending-number' : ''}>{partner.pendingQty.toLocaleString()}</strong></div><div><span>Completion</span><strong>{partner.completionPercentage}%</strong></div></div>
            <div className="partner-progress"><span style={{ width: `${partner.completionPercentage}%` }} /></div>
            <span className="card-link">View partner detail <AppIcon name="arrow" size={14} /></span>
          </button>)}</div>
        </>}
    </section>
  )
}

export function CreateSubcontractorPage({ existingNames, onCancel, onSubmit, busy }) {
  const [values, setValues] = useState({ name: '', contactName: '', phone: '', email: '' })
  const [errors, setErrors] = useState({})
  const set = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: '' }))
  }

  function submit(event) {
    event.preventDefault()
    const next = {}
    if (!values.name.trim()) next.name = 'Enter a subcontractor name.'
    else if (existingNames.some((name) => name.trim().toLowerCase() === values.name.trim().toLowerCase())) {
      next.name = 'A subcontractor with this name already exists.'
    }
    const email = values.email.trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = 'Enter a valid email address.'
    }
    setErrors(next)
    if (Object.keys(next).length) return
    onSubmit(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()])))
  }

  return (
    <section className="page">
      <button className="text-button back-link" onClick={onCancel}>← Back to Subcontractors</button>
      <PageIntro eyebrow="SUPPLIER NETWORK" title="Create Subcontractor" description="Add a processing partner to your network. You can assign job work orders later." />
      <div className="create-order-layout">
        <section className="panel create-order-panel"><PanelTitle title="Subcontractor details" description="Enter a unique name. Contact details are optional." />
          <form className="workflow-form create-order-form" onSubmit={submit} noValidate>
            <div className="create-form-grid">
              <FormField label="Subcontractor name *" error={errors.name}><input id="subcontractor-name" value={values.name} onChange={(event) => set('name', event.target.value)} placeholder="e.g. Northstar Coatings" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'subcontractor-name-error' : undefined} required /></FormField>
              <FormField label="Contact person"><input id="subcontractor-contact" value={values.contactName} onChange={(event) => set('contactName', event.target.value)} placeholder="Optional" /></FormField>
              <FormField label="Phone number"><input id="subcontractor-phone" type="tel" value={values.phone} onChange={(event) => set('phone', event.target.value)} placeholder="Optional" /></FormField>
              <FormField label="Email address" error={errors.email}><input id="subcontractor-email" type="email" value={values.email} onChange={(event) => set('email', event.target.value)} placeholder="Optional" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'subcontractor-email-error' : undefined} /></FormField>
            </div>
            <div className="form-footer"><button type="button" className="button button-secondary" onClick={onCancel}>Cancel</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Create Subcontractor'}</button></div>
          </form>
        </section>
        <aside className="panel create-order-aside"><span className="aside-icon"><AppIcon name="partners" size={20} /></span><h2>Ready for future work</h2><p>The subcontractor will be available immediately when creating a job work order.</p><div className="aside-rule" /><div className="aside-note"><strong>Good to know</strong><span>Partner details are saved in this browser and will remain available after refresh.</span></div></aside>
      </div>
    </section>
  )
}

export function SubcontractorDetailPage({ partner, transactions, overdueGraceDays, onBack, onOpenOrder, onDispatch, onReturn }) {
  const [filter, setFilter] = useState('all')
  const orders = useMemo(() => partner.orders.filter((order) => {
    if (filter === 'active') return order.status !== 'Closed'
    if (filter === 'completed') return order.status === 'Closed'
    if (filter === 'overdue') return isOrderOverdue(order, overdueGraceDays)
    return true
  }), [partner.orders, filter, overdueGraceDays])
  const orderColumns = [
    { key: 'id', label: 'Job work order', render: (order) => <button className="text-button id-link" onClick={() => onOpenOrder(order.id)}>{order.id}</button> },
    { key: 'item', label: 'Item / process', render: (order) => <><strong className="table-main">{order.item}</strong><small className="table-sub">{order.process}</small></> },
    { key: 'totalQty', label: 'Ordered', render: (order) => order.totalQty.toLocaleString() },
    { key: 'dispatchedQty', label: 'Sent', render: (order) => order.dispatchedQty.toLocaleString() },
    { key: 'returnedQty', label: 'Returned', render: (order) => getReturnedQty(order).toLocaleString() },
    { key: 'pendingQty', label: 'Pending', render: (order) => <strong className={getPendingQty(order) ? 'pending-number' : ''}>{getPendingQty(order).toLocaleString()}</strong> },
    { key: 'expectedReturnDate', label: 'Due date', render: (order) => formatDate(order.expectedReturnDate) },
    { key: 'status', label: 'Status', render: (order) => <span className="badge-stack"><StatusBadge status={getOrderStatus(order)} />{isOrderOverdue(order, overdueGraceDays) && <StatusBadge status="Overdue" />}</span> },
    { key: 'actions', label: 'Actions', render: (order) => <div className="table-actions">{order.dispatchedQty < order.totalQty && <button className="icon-button" aria-label={`Dispatch ${order.id}`} onClick={() => onDispatch(order.id)}><AppIcon name="dispatch" size={15} /></button>}{getPendingQty(order) > 0 && <button className="icon-button" aria-label={`Record return for ${order.id}`} onClick={() => onReturn(order.id)}><AppIcon name="returns" size={15} /></button>}</div> },
  ]

  return (
    <section className="page detail-page">
      <button className="text-button back-link" onClick={onBack}>← Back to Subcontractors</button>
      <PageIntro eyebrow="SUBCONTRACTOR PROFILE" title={partner.name} description="Partner overview, assigned processing work, and reconciliation history." />
      <section className="panel partner-profile">
        <div className="partner-profile-mark">{partner.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}</div>
        <div className="partner-profile-copy"><span className="eyebrow">EXTERNAL PROCESSING PARTNER</span><h2>{partner.name}</h2><p>{[partner.contactName, partner.phone, partner.email].filter(Boolean).join(' · ') || 'Contact information is not available in the current order data.'}</p></div>
        <span className="contact-status"><span /> Active partner</span>
      </section>
      <div className="detail-kpis">
        <SummaryCard label="Dispatched quantity" value={partner.totalSent.toLocaleString()} detail="Pieces sent to partner" icon={<AppIcon name="dispatch" />} tone="kpi-teal" />
        <SummaryCard label="Accepted quantity" value={partner.orders.reduce((sum, order) => sum + order.acceptedQty, 0).toLocaleString()} detail="Quality approved" icon={<span>✓</span>} tone="kpi-green" />
        <SummaryCard label="Rejected quantity" value={partner.orders.reduce((sum, order) => sum + order.rejectedQty, 0).toLocaleString()} detail="Returned as rejected" icon={<span>!</span>} tone="kpi-red" />
        <SummaryCard label="Rework quantity" value={partner.orders.reduce((sum, order) => sum + order.reworkQty, 0).toLocaleString()} detail="Needs further work" icon={<span>↻</span>} tone="kpi-purple" />
        <SummaryCard label="Scrap quantity" value={partner.orders.reduce((sum, order) => sum + order.scrapQty, 0).toLocaleString()} detail="Not recoverable" icon={<span>×</span>} tone="kpi-slate" />
        <SummaryCard label="Pending quantity" value={partner.pendingQty.toLocaleString()} detail="Still at subcontractor" icon={<AppIcon name="returns" />} tone="kpi-amber" />
      </div>
      <section className="panel orders-panel">
        <PanelTitle title="Assigned Job Work Orders" description={`${orders.length} orders shown · Items currently being processed by this partner`} action={<select className="compact-select" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter partner orders"><option value="all">All orders</option><option value="active">Active</option><option value="completed">Completed</option><option value="overdue">Overdue</option></select>} />
        <DataTable columns={orderColumns} rows={orders} emptyMessage="No orders match this partner filter." />
      </section>
      <section className="panel history-panel">
        <PanelTitle title="Partner Order History" description="Dispatch and return activity across assigned orders" />
        {transactions.length === 0 ? <EmptyState title="No transactions recorded">Partner activity will appear here after dispatches and returns.</EmptyState> : <ol className="timeline">{[...transactions].sort((a, b) => (a.date || '').localeCompare(b.date || '')).map((entry) => <li className="timeline-item" key={entry.transactionId}>
          <span className={`timeline-marker ${entry.type === 'Dispatch' ? 'dispatch' : 'return'}`}><AppIcon name={entry.type === 'Dispatch' ? 'dispatch' : 'returns'} size={14} /></span>
          <div className="timeline-content"><div className="timeline-event-heading"><strong>{entry.isHistoricalBalance ? `Historical dispatch balance · ${entry.orderId}` : `${entry.type} · ${entry.orderId}`}</strong><time>{formatDate(entry.date)}</time></div><p>{entry.isHistoricalBalance ? `${entry.quantity.toLocaleString()} pieces known to be dispatched; date and challan unavailable` : entry.type === 'Dispatch' ? `${entry.quantity.toLocaleString()} pieces · Challan ${entry.challanNo}` : `${entry.quantity.toLocaleString()} pieces returned`}</p></div>
        </li>)}</ol>}
      </section>
    </section>
  )
}
