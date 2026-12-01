import { useCallback, useEffect, useMemo, useState } from 'react'
import { mockApi } from './mockApi.js'
import { getOrderTransactions, getSubcontractorMetrics } from './logic.js'
import { AppIcon, DispatchForm, ErrorState, LoadingState, ReturnForm, StatusBadge } from './components.jsx'
import { DashboardPage } from './pages/DashboardPage.jsx'
import { CreateOrderPage, OrderDetailPage, OrdersPage } from './pages/OrdersPages.jsx'
import { CreateSubcontractorPage, SubcontractorDetailPage, SubcontractorsPage } from './pages/SubcontractorPages.jsx'
import { DispatchRegisterPage, ReturnRegisterPage } from './pages/RegisterPages.jsx'
import { ReportsPage, SettingsPage } from './pages/ReportsSettingsPages.jsx'
import './App.css'

const NAV_ITEMS = [
  { page: 'dashboard', label: 'Work Dashboard', icon: 'dashboard', group: 'WORKSPACE' },
  { page: 'orders', label: 'Job Work Orders', icon: 'orders' },
  { page: 'subcontractors', label: 'Subcontractors', icon: 'partners' },
  { page: 'dispatches', label: 'Dispatch Management', icon: 'dispatch', group: 'MOVEMENTS' },
  { page: 'returns', label: 'Return Management', icon: 'returns' },
  { page: 'reports', label: 'Reports & Analytics', icon: 'reports', group: 'INSIGHTS' },
  { page: 'settings', label: 'Settings', icon: 'settings' },
]

const PAGE_TITLES = {
  dashboard: 'Work Dashboard',
  orders: 'Job Work Orders',
  'create-order': 'Create Job Work Order',
  'create-subcontractor': 'Create Subcontractor',
  'order-detail': 'Order details',
  subcontractors: 'Subcontractors',
  'subcontractor-detail': 'Subcontractor details',
  dispatches: 'Dispatch Management',
  returns: 'Return Management',
  reports: 'Reports & Analytics',
  settings: 'Settings',
  dispatch: 'New dispatch',
  return: 'Record return',
}

function getSavedGraceDays() {
  const saved = localStorage.getItem('forgeflow-settings-v1')
  if (!saved) return 0
  const parsed = JSON.parse(saved)
  if (![0, 1, 3, 7].includes(parsed.overdueGraceDays)) {
    throw new Error('Saved overdue grace period is invalid.')
  }
  return parsed.overdueGraceDays
}

function App() {
  const [view, setView] = useState({ page: 'dashboard' })
  const [orders, setOrders] = useState([])
  const [savedSubcontractors, setSavedSubcontractors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [overdueGraceDays, setOverdueGraceDays] = useState(() => {
    try {
      return getSavedGraceDays()
    } catch (settingsError) {
      console.error('Could not read saved workspace settings.', settingsError)
      return 0
    }
  })

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [orderResult, subcontractorResult] = await Promise.all([
        mockApi.listOrders(),
        mockApi.listSubcontractors(),
      ])
      setOrders(orderResult)
      setSavedSubcontractors(subcontractorResult)
    } catch (loadError) {
      setError(loadError)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([mockApi.listOrders(), mockApi.listSubcontractors()]).then(([orderResult, subcontractorResult]) => {
      if (active) {
        setOrders(orderResult)
        setSavedSubcontractors(subcontractorResult)
      }
    }).catch((loadError) => {
      if (active) setError(loadError)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  const transactions = useMemo(() => getOrderTransactions(orders), [orders])
  const subcontractors = useMemo(() => getSubcontractorMetrics(orders, savedSubcontractors), [orders, savedSubcontractors])
  const currentOrder = orders.find((order) => order.id === view.id)
  const currentSubcontractor = subcontractors.find((partner) => partner.name === view.name)

  function navigate(page) {
    setNotice('')
    setError(null)
    setView({ page })
  }

  function openOrder(orderId, backPage = 'orders', backName = null) {
    setNotice('')
    setView({ page: 'order-detail', id: orderId, backPage, backName })
  }

  function openSubcontractor(name) {
    setNotice('')
    setView({ page: 'subcontractor-detail', name })
  }

  function startWorkflow(page, orderId, fromPage = view.page, fromName = null, backPage = null, backName = null) {
    setNotice('')
    setError(null)
    setView({ page, id: orderId, fromPage, fromName, backPage, backName })
  }

  async function saveOrder(values) {
    setActionBusy(true)
    setError(null)
    try {
      const created = await mockApi.createOrder(values)
      const updatedOrders = await mockApi.listOrders()
      setOrders(updatedOrders)
      setNotice(`${created.id} created successfully.`)
      setView({ page: 'order-detail', id: created.id, backPage: 'orders' })
    } catch (saveError) {
      setError(saveError)
    } finally {
      setActionBusy(false)
    }
  }

  async function saveSubcontractor(values) {
    setActionBusy(true)
    setError(null)
    try {
      const created = await mockApi.createSubcontractor(values)
      const updatedSubcontractors = await mockApi.listSubcontractors()
      setSavedSubcontractors(updatedSubcontractors)
      setNotice(`${created.name} added to subcontractors.`)
      setView({ page: 'subcontractors' })
    } catch (saveError) {
      setError(saveError)
    } finally {
      setActionBusy(false)
    }
  }

  async function saveWorkflow(values) {
    setActionBusy(true)
    setError(null)
    try {
      if (view.page === 'dispatch') await mockApi.dispatch(view.id, values)
      else await mockApi.recordReturn(view.id, values)
      const updatedOrders = await mockApi.listOrders()
      setOrders(updatedOrders)
      setNotice(view.page === 'dispatch' ? 'Dispatch recorded successfully.' : 'Return recorded successfully.')
      const backPage = view.fromPage === 'order-detail'
        ? (view.backPage || 'orders')
        : view.fromPage || 'orders'
      const backName = view.fromPage === 'subcontractor-detail'
        ? view.fromName
        : view.backName
      setView({
        page: 'order-detail',
        id: view.id,
        backPage,
        backName,
      })
    } catch (saveError) {
      setError(saveError)
    } finally {
      setActionBusy(false)
    }
  }

  function updateOverdueGraceDays(value) {
    setOverdueGraceDays(value)
    try {
      localStorage.setItem('forgeflow-settings-v1', JSON.stringify({ overdueGraceDays: value }))
    } catch (storageError) {
      setError(new Error(`Could not save this setting: ${storageError.message}`))
    }
  }

  const pageTitle = PAGE_TITLES[view.page] || 'Job Work'
  const activePage = view.page === 'order-detail'
    ? (view.backPage === 'subcontractor-detail' ? 'subcontractors' : view.backPage)
    : view.page === 'subcontractor-detail'
      ? 'subcontractors'
      : view.page === 'create-order'
        ? 'orders'
        : view.page === 'create-subcontractor'
          ? 'subcontractors'
            : view.page === 'dispatch'
              ? 'dispatches'
              : view.page === 'return'
                ? 'returns'
                : view.page

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate('dashboard')} aria-label="Forgeflow home">
          <span className="brand-mark"><span>F</span></span>
          <span className="brand-copy">forgeflow<small>OPERATIONS SUITE</small></span>
        </button>
        <div className="sidebar-label">NAVIGATION</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => <div key={item.page}>
            {item.group && <div className="nav-group-label">{item.group}</div>}
            <button className={`nav-link ${activePage === item.page ? 'active' : ''}`} onClick={() => navigate(item.page)} aria-current={activePage === item.page ? 'page' : undefined}>
              <AppIcon name={item.icon} size={18} />
              <span>{item.label}</span>
              {item.page === 'orders' && <span className="nav-count">{orders.length}</span>}
            </button>
          </div>)}
        </nav>
        <div className="sidebar-bottom">
          <span className="avatar">OP</span>
          <span className="sidebar-user">Operations team<small>Manufacturing</small></span>
          <span className="online-indicator" title="Local workspace ready" />
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Operations</span><span className="breadcrumb-slash">/</span><strong>{pageTitle}</strong></div>
          <div className="topbar-right"><span className="sync-dot" /> Local workspace <span className="topbar-divider" /><span className="avatar small-avatar">OP</span></div>
        </header>

        {notice && <div className="success-banner" role="status"><span>✓</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
        {error && orders.length > 0 && <div className="inline-error" role="alert"><span>{error.message}</span><button className="text-button" onClick={loadOrders}>Retry</button><button onClick={() => setError(null)} aria-label="Dismiss error">×</button></div>}

        {loading && orders.length === 0
          ? <section className="page"><LoadingState /></section>
          : error && orders.length === 0
            ? <section className="page"><ErrorState error={error} onRetry={loadOrders} /></section>
            : <PageContent
              view={view}
              orders={orders}
              transactions={transactions}
              subcontractors={subcontractors}
              currentOrder={currentOrder}
              currentSubcontractor={currentSubcontractor}
              loading={loading}
              onRetry={loadOrders}
              onNavigate={navigate}
              onOpenOrder={openOrder}
              onOpenSubcontractor={openSubcontractor}
              onStartWorkflow={startWorkflow}
              onSaveOrder={saveOrder}
              onSaveSubcontractor={saveSubcontractor}
              onSaveWorkflow={saveWorkflow}
              actionBusy={actionBusy}
              overdueGraceDays={overdueGraceDays}
              onOverdueGraceDaysChange={updateOverdueGraceDays}
            />}
      </main>
    </div>
  )
}

function PageContent(props) {
  const {
    view, orders, transactions, subcontractors, currentOrder, currentSubcontractor,
    loading, onRetry, onNavigate, onOpenOrder, onOpenSubcontractor, onStartWorkflow,
    onSaveOrder, onSaveSubcontractor, onSaveWorkflow, actionBusy, overdueGraceDays, onOverdueGraceDaysChange,
  } = props

  if (['dispatch', 'return'].includes(view.page)) {
    return currentOrder
      ? <WorkflowPage view={view} order={currentOrder} onBack={() => {
        if (view.fromPage === 'order-detail') {
          onOpenOrder(view.id, view.backPage || 'orders', view.backName)
        } else if (view.fromPage === 'subcontractor-detail') {
          onOpenSubcontractor(view.fromName || currentOrder.subcontractor)
        } else {
          onNavigate(view.fromPage || 'orders')
        }
      }} onSubmit={onSaveWorkflow} busy={actionBusy} />
      : <section className="page"><ErrorState error={new Error(`Order ${view.id} could not be found.`)} onRetry={onRetry} /></section>
  }

  switch (view.page) {
    case 'dashboard':
      return <DashboardPage orders={orders} transactions={transactions} subcontractors={subcontractors} overdueGraceDays={overdueGraceDays} loading={loading} onRetry={onRetry} onOpenOrder={(id) => onOpenOrder(id, 'dashboard')} onOpenSubcontractor={onOpenSubcontractor} />
    case 'orders':
      return <OrdersPage orders={orders} overdueGraceDays={overdueGraceDays} onOpenOrder={(id) => onOpenOrder(id, 'orders')} onCreate={() => onNavigate('create-order')} onDispatch={(id) => onStartWorkflow('dispatch', id, 'orders')} onReturn={(id) => onStartWorkflow('return', id, 'orders')} />
    case 'create-order':
      return <CreateOrderPage existingSubcontractors={subcontractors.map((partner) => partner.name)} onCancel={() => onNavigate('orders')} onSubmit={onSaveOrder} busy={actionBusy} />
    case 'create-subcontractor':
      return <CreateSubcontractorPage existingNames={subcontractors.map((partner) => partner.name)} onCancel={() => onNavigate('subcontractors')} onSubmit={onSaveSubcontractor} busy={actionBusy} />
    case 'order-detail':
      return currentOrder
        ? <OrderDetailPage
          order={currentOrder}
          transactions={transactions.filter((entry) => entry.orderId === currentOrder.id)}
          overdueGraceDays={overdueGraceDays}
          onBack={() => view.backPage === 'subcontractor-detail'
            ? onOpenSubcontractor(view.backName || currentOrder.subcontractor)
            : onNavigate(view.backPage || 'orders')}
          onDispatch={() => onStartWorkflow('dispatch', currentOrder.id, 'order-detail', null, view.backPage, view.backName)}
          onReturn={() => onStartWorkflow('return', currentOrder.id, 'order-detail', null, view.backPage, view.backName)}
        />
        : <section className="page"><ErrorState error={new Error(`Order ${view.id} could not be found.`)} onRetry={onRetry} /></section>
    case 'subcontractors':
      return <SubcontractorsPage subcontractors={subcontractors} onOpen={onOpenSubcontractor} onCreate={() => onNavigate('create-subcontractor')} />
    case 'subcontractor-detail':
      return currentSubcontractor
        ? <SubcontractorDetailPage
          partner={currentSubcontractor}
          transactions={transactions.filter((entry) => entry.subcontractor.toLowerCase() === currentSubcontractor.name.toLowerCase())}
          overdueGraceDays={overdueGraceDays}
          onBack={() => onNavigate('subcontractors')}
          onOpenOrder={(id) => onOpenOrder(id, 'subcontractor-detail', currentSubcontractor.name)}
          onDispatch={(id) => onStartWorkflow('dispatch', id, 'subcontractor-detail', currentSubcontractor.name)}
          onReturn={(id) => onStartWorkflow('return', id, 'subcontractor-detail', currentSubcontractor.name)}
        />
        : <section className="page"><ErrorState error={new Error('Subcontractor could not be found.')} onRetry={onRetry} /></section>
    case 'dispatches':
      return <DispatchRegisterPage transactions={transactions.filter((entry) => entry.type === 'Dispatch')} onOpenOrder={(id) => onOpenOrder(id, 'dispatches')} subcontractors={subcontractors.map((partner) => partner.name)} />
    case 'returns':
      return <ReturnRegisterPage transactions={transactions.filter((entry) => entry.type === 'Return')} onOpenOrder={(id) => onOpenOrder(id, 'returns')} subcontractors={subcontractors.map((partner) => partner.name)} />
    case 'reports':
      return <ReportsPage orders={orders} transactions={transactions} subcontractors={subcontractors} overdueGraceDays={overdueGraceDays} />
    case 'settings':
      return <SettingsPage overdueGraceDays={overdueGraceDays} onOverdueGraceDaysChange={onOverdueGraceDaysChange} />
    default:
      return <DashboardPage orders={orders} transactions={transactions} subcontractors={subcontractors} overdueGraceDays={overdueGraceDays} loading={loading} onRetry={onRetry} onOpenOrder={(id) => onOpenOrder(id, 'dashboard')} onOpenSubcontractor={onOpenSubcontractor} />
  }
}

function WorkflowPage({ view, order, onBack, onSubmit, busy }) {
  const dispatch = view.page === 'dispatch'
  return (
    <section className="page workflow-page">
      <button className="text-button back-link" onClick={onBack}>← Back</button>
      <div className="page-heading workflow-heading">
        <div><div className="eyebrow">{order.id} <span className="eyebrow-divider">/</span> JOB WORK</div><h1>{dispatch ? 'Record a dispatch' : 'Record a return'}</h1><p className="page-description">{dispatch ? 'Log pieces sent to your subcontractor.' : 'Reconcile pieces received back from your subcontractor.'}</p></div>
        <StatusBadge status={order.status} />
      </div>
      <div className="workflow-layout">
        <section className="panel workflow-panel"><div className="panel-heading"><div><h2>{dispatch ? 'Dispatch details' : 'Return quantities'}</h2><p>{dispatch ? 'A challan and date make each dispatch traceable.' : 'Classify every returned piece before confirming.'}</p></div></div>
          {dispatch
            ? <DispatchForm order={order} onSubmit={onSubmit} onCancel={onBack} busy={busy} />
            : <ReturnForm order={order} onSubmit={onSubmit} onCancel={onBack} busy={busy} />}
        </section>
        <aside className="workflow-aside">
          <div className="panel order-summary-panel"><span className="eyebrow">ORDER SUMMARY</span><h2>{order.item}</h2><p>{order.process}</p><div className="summary-partner"><span className="partner-avatar">{order.subcontractor.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}</span><strong>{order.subcontractor}</strong></div><div className="aside-divider" /><div className="aside-stat"><span>Order quantity</span><strong>{order.totalQty.toLocaleString()} pcs</strong></div><div className="aside-stat"><span>Sent so far</span><strong>{order.dispatchedQty.toLocaleString()} pcs</strong></div><div className="aside-stat"><span>Accepted so far</span><strong>{order.acceptedQty.toLocaleString()} pcs</strong></div><div className="aside-stat"><span>At subcontractor</span><strong className="balance-amount">{order.pendingQty.toLocaleString()} pcs</strong></div></div>
          <div className="help-note"><span>i</span><p>{dispatch ? 'Keep the delivery challan number handy. It will be saved in the order timeline.' : 'Return quantities are added to the order’s reconciliation and cannot be edited later.'}</p></div>
        </aside>
      </div>
    </section>
  )
}

export default App
