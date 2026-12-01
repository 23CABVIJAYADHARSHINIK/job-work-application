import { AppIcon, EmptyState, LoadingState, StatusBadge, SummaryCard } from '../components.jsx'
import { formatDate, getOrderMetrics, getOrderStatus, isOrderOverdue } from '../logic.js'

const ORDER_STATES = ['Open', 'Partially Dispatched', 'In Process', 'Partially Returned', 'Closed']

export function DashboardPage({ orders, transactions, subcontractors, overdueGraceDays, loading, onRetry, onOpenOrder, onOpenSubcontractor }) {
  if (loading && orders.length === 0) return <section className="page"><LoadingState /></section>

  const metrics = getOrderMetrics(orders, overdueGraceDays)
  const stateCounts = Object.fromEntries(ORDER_STATES.map((state) => [state, orders.filter((order) => getOrderStatus(order) === state).length]))
  const totals = {
    accepted: orders.reduce((sum, order) => sum + order.acceptedQty, 0),
    rejected: orders.reduce((sum, order) => sum + order.rejectedQty, 0),
    rework: orders.reduce((sum, order) => sum + order.reworkQty, 0),
    scrap: orders.reduce((sum, order) => sum + order.scrapQty, 0),
    pending: metrics.pendingQty,
  }
  const workBreakdown = [
    { key: 'dispatched', label: 'Dispatched', value: metrics.dispatchedQty, color: 'bar-blue' },
    { key: 'accepted', label: 'Accepted', value: totals.accepted, color: 'bar-green' },
    { key: 'rejected', label: 'Rejected', value: totals.rejected, color: 'bar-red' },
    { key: 'rework', label: 'Rework', value: totals.rework, color: 'bar-purple' },
    { key: 'scrap', label: 'Scrap', value: totals.scrap, color: 'bar-slate' },
    { key: 'pending', label: 'Pending', value: totals.pending, color: 'bar-amber' },
  ]
  const maxQty = Math.max(...workBreakdown.map((row) => row.value), 1)
  const overdueOrders = orders.filter((order) => isOrderOverdue(order, overdueGraceDays)).sort((a, b) => a.expectedReturnDate.localeCompare(b.expectedReturnDate)).slice(0, 5)
  const recentActivities = transactions.slice(0, 7)
  const topPartners = [...subcontractors].sort((a, b) => b.pendingQty - a.pendingQty).slice(0, 5)

  return (
    <section className="page dashboard-page">
      <PageIntro eyebrow="OPERATIONS OVERVIEW" title="Work Dashboard" description="A live view of outsourced work, stock movement, and supplier follow-up." action={<button className="button button-secondary" onClick={onRetry}>↻ Refresh data</button>} />

      {orders.length === 0
        ? <EmptyState title="No job-work orders yet">Create an order to see work progress, subcontractor performance, and recent activity.</EmptyState>
        : <>
          <div className="kpi-grid">
            <SummaryCard label="Total job work orders" value={metrics.totalOrders} detail="All recorded orders" icon={<AppIcon name="orders" />} tone="kpi-blue" />
            <SummaryCard label="Active orders" value={metrics.activeOrders} detail="Not yet completed" icon={<AppIcon name="dashboard" />} tone="kpi-purple" />
            <SummaryCard label="Orders in progress" value={metrics.inProgress} detail="At a subcontractor" icon={<AppIcon name="dispatch" />} tone="kpi-orange" />
            <SummaryCard label="Overdue orders" value={metrics.overdueOrders} detail={`${overdueGraceDays} grace days applied`} icon={<AppIcon name="returns" />} tone="kpi-red" />
            <SummaryCard label="Total dispatched" value={metrics.dispatchedQty.toLocaleString()} detail="Pieces sent out" icon={<AppIcon name="dispatch" />} tone="kpi-teal" />
            <SummaryCard label="Total returned" value={metrics.returnedQty.toLocaleString()} detail="Accepted, rejected, rework & scrap" icon={<AppIcon name="returns" />} tone="kpi-green" />
            <SummaryCard label="Pending with subcontractors" value={metrics.pendingQty.toLocaleString()} detail="Pieces still outside" icon={<AppIcon name="partners" />} tone="kpi-amber" />
            <SummaryCard label="Completed orders" value={metrics.completedOrders} detail="Fully reconciled" icon={<AppIcon name="reports" />} tone="kpi-indigo" />
          </div>

          <div className="dashboard-grid dashboard-grid-main">
            <section className="panel overview-panel">
              <PanelTitle title="Job Work Overview" description="Orders by their current processing stage" />
              <div className="overview-total"><strong>{metrics.totalOrders}</strong><span>Total orders</span></div>
              <div className="status-breakdown">{ORDER_STATES.map((state) => (
                <div className="status-breakdown-row" key={state}><span className={`status-dot dot-${state.toLowerCase().replaceAll(' ', '-')}`} /><span>{state}</span><strong>{stateCounts[state]}</strong></div>
              ))}</div>
              <div className="overview-footer"><span>Open + active</span><strong>{metrics.activeOrders} orders</strong></div>
            </section>

            <section className="panel chart-panel">
              <PanelTitle title="Work Progress" description="Piece-by-piece movement across all orders" />
              <div className="work-chart" role="img" aria-label="Work quantities by dispatch and return category">
                {workBreakdown.map((row) => <div className="work-chart-row" key={row.key}>
                  <div className="work-chart-label"><span>{row.label}</span><strong>{row.value.toLocaleString()}</strong></div>
                  <div className="work-chart-track"><span className={row.color} style={{ width: `${Math.max(row.value ? (row.value / maxQty) * 100 : 0, row.value ? 1.5 : 0)}%` }} /></div>
                </div>)}
              </div>
              <div className="chart-footnote">All quantities shown in pieces</div>
            </section>
          </div>

          <div className="dashboard-grid dashboard-grid-lower">
            <section className="panel overdue-panel">
              <PanelTitle title="Overdue Orders" description="Orders past their expected return date" action={<span className="panel-count danger-count">{overdueOrders.length}</span>} />
              {overdueOrders.length === 0
                ? <EmptyState title="All caught up">No outstanding orders are overdue.</EmptyState>
                : <div className="mini-list">{overdueOrders.map((order) => <button className="mini-list-row" key={order.id} onClick={() => onOpenOrder(order.id)}>
                  <span className="mini-list-icon mini-icon-red"><AppIcon name="orders" size={16} /></span>
                  <span className="mini-list-main"><strong>{order.id} · {order.item}</strong><small>{order.subcontractor} · {order.pendingQty.toLocaleString()} pcs pending</small></span>
                  <span className="mini-list-trailing"><StatusBadge status="Overdue" /><small>Due {formatDate(order.expectedReturnDate)}</small></span>
                </button>)}</div>}
            </section>

            <section className="panel activity-panel">
              <PanelTitle title="Recent Activities" description="Latest dispatch and return transactions" />
              {recentActivities.length === 0
                ? <EmptyState title="No activity yet">Dispatch and return records will appear here.</EmptyState>
                : <ol className="activity-feed">{recentActivities.map((activity) => <li className="activity-feed-row" key={activity.transactionId}>
                  <span className={`activity-feed-icon ${activity.type === 'Dispatch' ? 'activity-dispatch' : 'activity-return'}`}><AppIcon name={activity.type === 'Dispatch' ? 'dispatch' : 'returns'} size={15} /></span>
                  <span className="activity-description"><strong>{activity.type} · {activity.orderId}</strong><small>{activity.type === 'Dispatch' ? `${activity.quantity.toLocaleString()} pieces · Challan ${activity.challanNo}` : `${activity.quantity.toLocaleString()} pieces returned`}</small></span>
                  <time>{formatDate(activity.date)}</time>
                </li>)}</ol>}
            </section>

            <section className="panel performance-panel">
              <PanelTitle title="Subcontractor Performance" description="Pending quantity by external partner" />
              {topPartners.length === 0
                ? <EmptyState title="No subcontractors yet">Subcontractor summaries appear when orders are added.</EmptyState>
                : <div className="performance-list">{topPartners.map((partner, index) => <button className="performance-row" key={partner.name} onClick={() => onOpenSubcontractor(partner.name)}>
                  <span className={`partner-avatar partner-avatar-${index % 4}`}>{partner.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}</span>
                  <span className="performance-name"><strong>{partner.name}</strong><span className="performance-track"><i style={{ width: `${metrics.pendingQty ? (partner.pendingQty / metrics.pendingQty) * 100 : 0}%` }} /></span></span>
                  <span className="performance-balance"><strong>{partner.pendingQty.toLocaleString()}</strong><small>pcs pending</small></span>
                </button>)}</div>}
            </section>
          </div>
        </>}
    </section>
  )
}

export function PageIntro({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="page-description">{description}</p></div>{action}</div>
}

export function PanelTitle({ title, description, action }) {
  return <div className="panel-heading"><div><h2>{title}</h2><p>{description}</p></div>{action}</div>
}
