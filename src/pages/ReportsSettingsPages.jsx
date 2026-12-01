import { AppIcon, DataTable, SummaryCard } from '../components.jsx'
import { getOrderMetrics, getReturnedQty } from '../logic.js'
import { PageIntro, PanelTitle } from './DashboardPage.jsx'

export function ReportsPage({ orders, transactions, subcontractors, overdueGraceDays }) {
  const metrics = getOrderMetrics(orders, overdueGraceDays)
  const categoryTotals = [
    { key: 'accepted', label: 'Accepted', value: orders.reduce((sum, order) => sum + order.acceptedQty, 0), color: 'bar-green' },
    { key: 'rejected', label: 'Rejected', value: orders.reduce((sum, order) => sum + order.rejectedQty, 0), color: 'bar-red' },
    { key: 'rework', label: 'Rework', value: orders.reduce((sum, order) => sum + order.reworkQty, 0), color: 'bar-purple' },
    { key: 'scrap', label: 'Scrap', value: orders.reduce((sum, order) => sum + order.scrapQty, 0), color: 'bar-slate' },
    { key: 'pending', label: 'Pending', value: metrics.pendingQty, color: 'bar-amber' },
  ]
  const maxQty = Math.max(...categoryTotals.map((item) => item.value), 1)
  const columns = [
    { key: 'name', label: 'Subcontractor' },
    { key: 'orders', label: 'Orders', render: (partner) => partner.orders.length },
    { key: 'totalSent', label: 'Pieces sent', render: (partner) => partner.totalSent.toLocaleString() },
    { key: 'totalReturned', label: 'Pieces returned', render: (partner) => partner.totalReturned.toLocaleString() },
    { key: 'pendingQty', label: 'Pending', render: (partner) => partner.pendingQty.toLocaleString() },
    { key: 'completionPercentage', label: 'Completion', render: (partner) => <div className="report-completion"><span>{partner.completionPercentage}%</span><i><b style={{ width: `${partner.completionPercentage}%` }} /></i></div> },
  ]

  function exportReport() {
    const header = ['Order ID', 'Subcontractor', 'Item', 'Process', 'Ordered', 'Dispatched', 'Accepted', 'Rejected', 'Rework', 'Scrap', 'Pending', 'Status', 'Expected Return']
    const csvRows = orders.map((order) => [
      order.id, order.subcontractor, order.item, order.process, order.totalQty, order.dispatchedQty,
      order.acceptedQty, order.rejectedQty, order.reworkQty, order.scrapQty, order.pendingQty,
      order.status, order.expectedReturnDate,
    ])
    const csv = [header, ...csvRows].map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'job-work-report.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return <section className="page">
    <PageIntro eyebrow="OPERATIONAL INSIGHTS" title="Reports & Analytics" description="Review piece movement, partner completion, and order status at a glance." action={<button className="button button-primary" onClick={exportReport}><AppIcon name="reports" size={16} /> Export orders CSV</button>} />
    <div className="detail-kpis report-kpis">
      <SummaryCard label="Total orders" value={metrics.totalOrders} detail="In the current workspace" icon={<AppIcon name="orders" />} tone="kpi-blue" />
      <SummaryCard label="Total dispatched" value={metrics.dispatchedQty.toLocaleString()} detail="Pieces sent out" icon={<AppIcon name="dispatch" />} tone="kpi-teal" />
      <SummaryCard label="Total returned" value={metrics.returnedQty.toLocaleString()} detail="Accepted, rejected, rework & scrap" icon={<AppIcon name="returns" />} tone="kpi-green" />
      <SummaryCard label="Pending quantity" value={metrics.pendingQty.toLocaleString()} detail="Still with subcontractors" icon={<AppIcon name="partners" />} tone="kpi-amber" />
      <SummaryCard label="Transactions" value={transactions.length} detail="Dispatch and return records" icon={<AppIcon name="reports" />} tone="kpi-purple" />
    </div>
    <div className="dashboard-grid dashboard-grid-main">
      <section className="panel chart-panel report-chart">
        <PanelTitle title="Return Reconciliation" description="Current total quantity by outcome" />
        <div className="work-chart" role="img" aria-label="Return reconciliation totals by category">
          {categoryTotals.map((item) => <div className="work-chart-row" key={item.key}>
            <div className="work-chart-label"><span>{item.label}</span><strong>{item.value.toLocaleString()} pcs</strong></div>
            <div className="work-chart-track"><span className={item.color} style={{ width: `${item.value ? Math.max((item.value / maxQty) * 100, 1.5) : 0}%` }} /></div>
          </div>)}
        </div>
        <p className="chart-footnote">Returned total: {orders.reduce((sum, order) => sum + getReturnedQty(order), 0).toLocaleString()} pieces</p>
      </section>
      <section className="panel status-report-panel">
        <PanelTitle title="Order Status Mix" description="Distribution of order lifecycle stages" />
        <div className="status-report-list">{['Open', 'Partially Dispatched', 'In Process', 'Partially Returned', 'Closed'].map((status) => {
          const count = orders.filter((order) => order.status === status).length
          const percent = metrics.totalOrders ? (count / metrics.totalOrders) * 100 : 0
          return <div className="status-report-row" key={status}><div><span>{status}</span><strong>{count}</strong></div><i><b className={`status-fill-${status.toLowerCase().replaceAll(' ', '-')}`} style={{ width: `${percent}%` }} /></i></div>
        })}</div>
      </section>
    </div>
    <section className="panel orders-panel">
      <PanelTitle title="Subcontractor Performance" description="Partner-level piece throughput and outstanding balance" />
      <DataTable columns={columns} rows={subcontractors} rowKey="name" emptyMessage="No subcontractor data is available yet." />
    </section>
  </section>
}

export function SettingsPage({ overdueGraceDays, onOverdueGraceDaysChange }) {
  return <section className="page settings-page">
    <PageIntro eyebrow="WORKSPACE PREFERENCES" title="Settings" description="Configure how this local workspace highlights and tracks job work." />
    <div className="settings-layout">
      <section className="panel settings-panel"><PanelTitle title="Overdue tracking" description="Choose when an outstanding order should be flagged as overdue." />
        <div className="setting-row"><div className="setting-icon setting-icon-amber"><AppIcon name="returns" size={18} /></div><div className="setting-copy"><strong>Expected return grace period</strong><span>Apply a buffer after the expected return date before marking an order overdue.</span></div><label className="setting-control"><span className="sr-only">Grace period in days</span><select value={overdueGraceDays} onChange={(event) => onOverdueGraceDaysChange(Number(event.target.value))}><option value="0">No grace period</option><option value="1">1 day</option><option value="3">3 days</option><option value="7">7 days</option></select></label></div>
        <div className="settings-info"><span>i</span><p>This setting updates overdue counts and filters across the dashboard, order list, subcontractor profiles, and reports. It is saved in this browser.</p></div>
      </section>
      <section className="panel settings-panel"><PanelTitle title="Data storage" description="How this application keeps the current workspace available." />
        <div className="setting-row"><div className="setting-icon setting-icon-blue"><AppIcon name="orders" size={18} /></div><div className="setting-copy"><strong>Browser local storage</strong><span>Orders, dispatches, returns, and settings are stored in this browser. No server connection is used.</span></div><span className="storage-badge"><i /> Enabled</span></div>
        <div className="settings-info"><span>!</span><p>Use your browser’s site data controls to reset sample data. Clearing storage removes orders created or changed in this browser.</p></div>
      </section>
    </div>
  </section>
}
