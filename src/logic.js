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

export function getOrderStatus(order) {
  if (order.dispatchedQty === 0) return 'Open'
  if (getPendingQty(order) === 0 && order.dispatchedQty === order.totalQty) return 'Closed'
  if (order.dispatchedQty < order.totalQty && getPendingQty(order) === 0) return 'Partially Dispatched'
  if (order.acceptedQty + order.rejectedQty + order.reworkQty + order.scrapQty > 0) {
    return 'Partially Returned'
  }
  return order.dispatchedQty === order.totalQty ? 'In Process' : 'Partially Dispatched'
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
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${date}T00:00:00`))
}
