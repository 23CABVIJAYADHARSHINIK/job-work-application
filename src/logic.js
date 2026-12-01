export const RETURN_TYPES = ['accepted', 'rejected', 'rework', 'scrap']

export function getPendingQty(order) {
  return Math.max(
    0,
    order.dispatchedQty -
      order.acceptedQty -
      order.rejectedQty -
      order.reworkQty -
      order.scrapQty,
  )
}

export function getReturnedQty(order) {
  return order.acceptedQty + order.rejectedQty + order.reworkQty + order.scrapQty
}

export function getOrderStatus(order) {
  if (order.dispatchedQty === 0) return 'Open'
  if (getPendingQty(order) === 0 && order.dispatchedQty === order.totalQty) return 'Closed'
  if (order.dispatchedQty < order.totalQty && getPendingQty(order) === 0) return 'Partially Dispatched'
  if (order.acceptedQty + order.rejectedQty + order.reworkQty + order.scrapQty > 0) {
    return 'Partially Returned'
  }
  return order.dispatchedQty === order.totalQty ? 'In Process' : 'Partially Dispatched'
}

export function isOrderOverdue(order, graceDays = 0, now = new Date()) {
  if (getPendingQty(order) <= 0) return false
  const due = new Date(`${order.expectedReturnDate}T00:00:00`)
  if (Number.isNaN(due.getTime())) return false
  due.setDate(due.getDate() + graceDays)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return due < today
}

export function getReconciliation(order) {
  return {
    sent: order.dispatchedQty,
    accepted: order.acceptedQty,
    rejected: order.rejectedQty,
    rework: order.reworkQty,
    scrap: order.scrapQty,
    pending: getPendingQty(order),
  }
}

export function getOrderMetrics(orders, graceDays = 0, now = new Date()) {
  return orders.reduce((metrics, order) => {
    const returnedQty = getReturnedQty(order)
    metrics.totalOrders += 1
    metrics.activeOrders += order.status === 'Closed' ? 0 : 1
    metrics.inProgress += order.status === 'In Process' ? 1 : 0
    metrics.overdueOrders += isOrderOverdue(order, graceDays, now) ? 1 : 0
    metrics.completedOrders += order.status === 'Closed' ? 1 : 0
    metrics.dispatchedQty += order.dispatchedQty
    metrics.returnedQty += returnedQty
    metrics.pendingQty += getPendingQty(order)
    return metrics
  }, {
    totalOrders: 0,
    activeOrders: 0,
    inProgress: 0,
    overdueOrders: 0,
    completedOrders: 0,
    dispatchedQty: 0,
    returnedQty: 0,
    pendingQty: 0,
  })
}

export function getOrderTransactions(orders) {
  const transactions = []
  for (const order of orders) {
    let pending = 0
    const history = [...(order.history || [])]
      .map((entry, index) => ({ entry, index }))
      .sort((a, b) => a.entry.date.localeCompare(b.entry.date) || a.index - b.index)
    const hasDispatchHistory = history.some(({ entry }) => entry.type === 'Dispatch')
    if (!hasDispatchHistory && order.dispatchedQty > 0) {
      pending = order.dispatchedQty
      transactions.push({
        transactionId: `${order.id}-dispatch-unrecorded`,
        orderId: order.id,
        subcontractor: order.subcontractor,
        item: order.item,
        date: null,
        type: 'Dispatch',
        challanNo: 'Not recorded',
        quantity: order.dispatchedQty,
        pendingAfter: pending,
        isHistoricalBalance: true,
      })
    }

    for (const { entry, index } of history) {
      if (entry.type === 'Dispatch') {
        pending += entry.quantities.dispatched || 0
        transactions.push({
          transactionId: `${order.id}-dispatch-${entry.date}-${index}`,
          orderId: order.id,
          subcontractor: order.subcontractor,
          item: order.item,
          date: entry.date,
          type: 'Dispatch',
          challanNo: entry.challanNo || 'Not recorded',
          quantity: entry.quantities.dispatched || 0,
          pendingAfter: pending,
        })
      } else if (entry.type === 'Return') {
        const quantity = RETURN_TYPES.reduce((sum, type) => sum + (entry.quantities[type] || 0), 0)
        pending = Math.max(0, pending - quantity)
        transactions.push({
          transactionId: `${order.id}-return-${entry.date}-${index}`,
          orderId: order.id,
          subcontractor: order.subcontractor,
          item: order.item,
          date: entry.date,
          type: 'Return',
          quantities: { ...entry.quantities },
          quantity,
          pendingAfter: pending,
        })
      }
    }
  }
  return transactions.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.transactionId.localeCompare(a.transactionId))
}

export function getSubcontractorMetrics(orders, savedSubcontractors = []) {
  const partners = new Map()
  for (const subcontractor of savedSubcontractors) {
    partners.set(subcontractor.name.trim().toLowerCase(), {
      ...subcontractor,
      name: subcontractor.name.trim(),
      orders: [],
      totalSent: 0,
      totalReturned: 0,
      pendingQty: 0,
    })
  }
  for (const order of orders) {
    const key = order.subcontractor.trim().toLowerCase()
    const current = partners.get(key) || {
      name: order.subcontractor,
      contactName: '',
      phone: '',
      email: '',
      orders: [],
      totalSent: 0,
      totalReturned: 0,
      pendingQty: 0,
    }
    current.orders.push(order)
    current.totalSent += order.dispatchedQty
    current.totalReturned += getReturnedQty(order)
    current.pendingQty += getPendingQty(order)
    partners.set(key, current)
  }
  return [...partners.values()].map((partner) => ({
    ...partner,
    activeOrders: partner.orders.filter((order) => order.status !== 'Closed').length,
    completedOrders: partner.orders.filter((order) => order.status === 'Closed').length,
    completionPercentage: partner.totalSent
      ? Math.round((partner.totalReturned / partner.totalSent) * 100)
      : 0,
  })).sort((a, b) => a.name.localeCompare(b.name))
}

export function getReturnTotal(values) {
  return RETURN_TYPES.reduce((total, type) => total + (Number(values[type]) || 0), 0)
}

export function getReturnErrors(values, pendingQty) {
  const errors = {}
  for (const type of RETURN_TYPES) {
    const value = values[type]
    if (value === '' || value === undefined || value === null) continue
    if (!Number.isInteger(Number(value)) || Number(value) < 0) {
      errors[type] = 'Enter a whole number of 0 or more.'
    }
  }

  if (getReturnTotal(values) > pendingQty) {
    errors.total = `The return total cannot exceed ${pendingQty.toLocaleString()} pieces currently at the subcontractor.`
  }
  if (getReturnTotal(values) === 0) {
    errors.total = 'Enter at least one piece to record a return.'
  }
  return errors
}

export function formatDate(date) {
  if (!date) return 'Date not recorded'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${date}T00:00:00`))
}
