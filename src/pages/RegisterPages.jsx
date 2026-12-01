import { useMemo, useState } from 'react'
import { DataTable, EmptyState, StatusBadge, SummaryCard } from '../components.jsx'
import { formatDate } from '../logic.js'
import { PageIntro, PanelTitle } from './DashboardPage.jsx'

function useRegisterFilters(transactions) {
  const [search, setSearch] = useState('')
  const [subcontractor, setSubcontractor] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const filtered = useMemo(() => transactions.filter((entry) => {
    const query = search.trim().toLowerCase()
    if (query && !`${entry.orderId} ${entry.subcontractor} ${entry.item} ${entry.challanNo || ''}`.toLowerCase().includes(query)) return false
    if (subcontractor && entry.subcontractor !== subcontractor) return false
    if (fromDate && (!entry.date || entry.date < fromDate)) return false
    if (toDate && (!entry.date || entry.date > toDate)) return false
    return true
  }), [transactions, search, subcontractor, fromDate, toDate])
  return { search, setSearch, subcontractor, setSubcontractor, fromDate, setFromDate, toDate, setToDate, filtered }
}

function RegisterFilters({ filter, subcontractors, searchLabel, placeholder }) {
  return <div className="filter-toolbar register-filters">
    <label className="search-field"><span className="search-glyph">⌕</span><input aria-label={searchLabel} placeholder={placeholder} value={filter.search} onChange={(event) => filter.setSearch(event.target.value)} /></label>
    <label className="filter-select"><span className="sr-only">Filter by subcontractor</span><select value={filter.subcontractor} onChange={(event) => filter.setSubcontractor(event.target.value)}><option value="">All subcontractors</option>{subcontractors.map((name) => <option key={name}>{name}</option>)}</select></label>
    <label className="date-filter">From <input type="date" aria-label="Start date" value={filter.fromDate} onChange={(event) => filter.setFromDate(event.target.value)} /></label>
    <label className="date-filter">To <input type="date" aria-label="End date" value={filter.toDate} onChange={(event) => filter.setToDate(event.target.value)} /></label>
  </div>
}

export function DispatchRegisterPage({ transactions, onOpenOrder, subcontractors }) {
  const filter = useRegisterFilters(transactions)
  const columns = [
    { key: 'transactionId', label: 'Dispatch ID', render: (entry) => <span className="mono-id">{entry.isHistoricalBalance ? `LEGACY-${entry.orderId}` : entry.transactionId.replace(`${entry.orderId}-dispatch-`, 'DSP-')}</span> },
    { key: 'orderId', label: 'Job work order', render: (entry) => <button className="text-button id-link" onClick={() => onOpenOrder(entry.orderId)}>{entry.orderId}</button> },
    { key: 'subcontractor', label: 'Subcontractor' },
    { key: 'item', label: 'Item', render: (entry) => <strong className="table-main">{entry.item}</strong> },
    { key: 'challanNo', label: 'Challan number', render: (entry) => <span className={entry.challanNo === 'Not recorded' ? 'muted-text' : ''}>{entry.challanNo}</span> },
    { key: 'date', label: 'Dispatch date', render: (entry) => <span className={entry.isHistoricalBalance ? 'muted-text' : ''}>{formatDate(entry.date)}</span> },
    { key: 'quantity', label: 'Dispatched quantity', render: (entry) => <strong className="quantity-blue">{entry.quantity.toLocaleString()} pcs</strong> },
  ]

  return <section className="page">
    <PageIntro eyebrow="STOCK MOVEMENT" title="Dispatch Management" description="A searchable register of every delivery challan and quantity sent out." />
    <div className="detail-kpis register-kpis">
      <SummaryCard label="Total dispatch transactions" value={transactions.length} detail="Recorded dispatch events" icon={<span>↗</span>} tone="kpi-blue" />
      <SummaryCard label="Pieces dispatched" value={transactions.reduce((sum, entry) => sum + entry.quantity, 0).toLocaleString()} detail="Across all job work orders" icon={<span>⇢</span>} tone="kpi-teal" />
      <SummaryCard label="Unique challans" value={new Set(transactions.map((entry) => entry.challanNo).filter((value) => value !== 'Not recorded')).size} detail="Traceable delivery records" icon={<span>#</span>} tone="kpi-purple" />
    </div>
    <section className="panel orders-panel">
      <PanelTitle title="Dispatch Register" description={`${filter.filtered.length} dispatch records`} />
      <RegisterFilters filter={filter} subcontractors={subcontractors} searchLabel="Search dispatch register" placeholder="Search order, partner, item or challan…" />
      {filter.filtered.length
        ? <DataTable columns={columns} rows={filter.filtered} rowKey="transactionId" />
        : <EmptyState title="No dispatches match">Adjust the date range or filters to find dispatch records.</EmptyState>}
    </section>
  </section>
}

export function ReturnRegisterPage({ transactions, onOpenOrder, subcontractors }) {
  const filter = useRegisterFilters(transactions)
  const columns = [
    { key: 'transactionId', label: 'Return transaction', render: (entry) => <span className="mono-id">{entry.transactionId.replace(`${entry.orderId}-return-`, 'RET-')}</span> },
    { key: 'orderId', label: 'Job work order', render: (entry) => <button className="text-button id-link" onClick={() => onOpenOrder(entry.orderId)}>{entry.orderId}</button> },
    { key: 'subcontractor', label: 'Subcontractor' },
    { key: 'date', label: 'Return date', render: (entry) => formatDate(entry.date) },
    { key: 'accepted', label: 'Accepted', render: (entry) => <QuantityPill tone="green" value={entry.quantities.accepted || 0} /> },
    { key: 'rejected', label: 'Rejected', render: (entry) => <QuantityPill tone="red" value={entry.quantities.rejected || 0} /> },
    { key: 'rework', label: 'Rework', render: (entry) => <QuantityPill tone="purple" value={entry.quantities.rework || 0} /> },
    { key: 'scrap', label: 'Scrap', render: (entry) => <QuantityPill tone="slate" value={entry.quantities.scrap || 0} /> },
    { key: 'pendingAfter', label: 'Remaining pending', render: (entry) => <strong className="pending-number">{entry.pendingAfter.toLocaleString()} pcs</strong> },
    { key: 'status', label: 'Balance status', render: (entry) => <StatusBadge status={entry.pendingAfter === 0 ? 'Reconciled' : 'Pending'} /> },
  ]

  return <section className="page">
    <PageIntro eyebrow="QUALITY & RECONCILIATION" title="Return Management" description="Review returned pieces by outcome and see the balance after each receipt." />
    <div className="detail-kpis register-kpis">
      <SummaryCard label="Return transactions" value={transactions.length} detail="Recorded return events" icon={<span>↙</span>} tone="kpi-green" />
      <SummaryCard label="Pieces returned" value={transactions.reduce((sum, entry) => sum + entry.quantity, 0).toLocaleString()} detail="Across all outcome categories" icon={<span>⇣</span>} tone="kpi-teal" />
      <SummaryCard label="Accepted pieces" value={transactions.reduce((sum, entry) => sum + (entry.quantities.accepted || 0), 0).toLocaleString()} detail="Quality-approved return quantity" icon={<span>✓</span>} tone="kpi-amber" />
    </div>
    <section className="panel orders-panel">
      <PanelTitle title="Return Register" description={`${filter.filtered.length} return records`} />
      <RegisterFilters filter={filter} subcontractors={subcontractors} searchLabel="Search return register" placeholder="Search order, partner or item…" />
      {filter.filtered.length
        ? <DataTable columns={columns} rows={filter.filtered} rowKey="transactionId" />
        : <EmptyState title="No returns match">Adjust the date range or filters to find return records.</EmptyState>}
    </section>
  </section>
}

function QuantityPill({ tone, value }) {
  return <span className={`quantity-pill quantity-${tone}`}>{value.toLocaleString()}</span>
}
