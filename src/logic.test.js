import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getOrderMetrics,
  getOrderTransactions,
  getPendingQty,
  getReconciliation,
  getReturnErrors,
  getReturnTotal,
  getSubcontractorMetrics,
  isOrderOverdue,
} from './logic.js'

const order = {
  dispatchedQty: 100,
  acceptedQty: 55,
  rejectedQty: 5,
  reworkQty: 10,
  scrapQty: 2,
}

test('reconciliation balances all returned categories against dispatched pieces', () => {
  assert.deepEqual(getReconciliation(order), {
    sent: 100,
    accepted: 55,
    rejected: 5,
    rework: 10,
    scrap: 2,
    pending: 28,
  })
})

test('pending pieces never become negative if recorded return totals exceed sent pieces', () => {
  assert.equal(getPendingQty({ ...order, acceptedQty: 101 }), 0)
})

test('return validation rejects totals above pending and accepts a valid split', () => {
  assert.equal(getReturnErrors({ accepted: 20, rejected: 9, rework: 0, scrap: 0 }, 28).total,
    'The return total cannot exceed 28 pieces currently at the subcontractor.')
  const valid = { accepted: 20, rejected: 3, rework: 5, scrap: 0 }
  assert.deepEqual(getReturnErrors(valid, 28), {})
  assert.equal(getReturnTotal(valid), 28)
})

test('return validation requires at least one piece and rejects fractional quantities', () => {
  assert.equal(getReturnErrors({ accepted: '', rejected: '', rework: '', scrap: '' }, 28).total,
    'Enter at least one piece to record a return.')
  assert.equal(getReturnErrors({ accepted: 1.5, rejected: 0, rework: 0, scrap: 0 }, 28).accepted,
    'Enter a whole number of 0 or more.')
})

test('dashboard metrics are calculated from orders instead of fixed values', () => {
  const orders = [
    { ...order, id: 'JW-1', totalQty: 120, pendingQty: 28, status: 'Partially Returned', expectedReturnDate: '2026-11-28' },
    { ...order, id: 'JW-2', totalQty: 10, dispatchedQty: 10, acceptedQty: 10, rejectedQty: 0, reworkQty: 0, scrapQty: 0, pendingQty: 0, status: 'Closed', expectedReturnDate: '2026-11-20' },
  ]
  const metrics = getOrderMetrics(orders, 0, new Date('2026-12-01T12:00:00'))
  assert.equal(metrics.totalOrders, 2)
  assert.equal(metrics.activeOrders, 1)
  assert.equal(metrics.completedOrders, 1)
  assert.equal(metrics.dispatchedQty, 110)
  assert.equal(metrics.returnedQty, 82)
  assert.equal(metrics.pendingQty, 28)
  assert.equal(metrics.overdueOrders, 1)
})

test('overdue grace period excludes orders until the adjusted due date passes', () => {
  const lateOrder = { ...order, pendingQty: 28, expectedReturnDate: '2026-11-29' }
  const today = new Date('2026-12-01T12:00:00')
  assert.equal(isOrderOverdue(lateOrder, 2, today), false)
  assert.equal(isOrderOverdue(lateOrder, 1, today), true)
  assert.equal(isOrderOverdue({ ...lateOrder, dispatchedQty: 0 }, 0, today), false)
})

test('transaction history calculates the outstanding balance after each event', () => {
  const transactions = getOrderTransactions([{
    id: 'JW-1',
    subcontractor: 'Northstar',
    item: 'Pump housing',
    history: [
      { type: 'Dispatch', date: '2026-11-01', quantities: { dispatched: 100 }, challanNo: 'DC-1' },
      { type: 'Return', date: '2026-11-03', quantities: { accepted: 40, rejected: 10 } },
      { type: 'Dispatch', date: '2026-11-04', quantities: { dispatched: 20 }, challanNo: 'DC-2' },
    ],
  }])
  assert.deepEqual(transactions.map((entry) => [entry.type, entry.pendingAfter]), [
    ['Dispatch', 70],
    ['Return', 50],
    ['Dispatch', 100],
  ])
})

test('subcontractor summaries include unassigned partners and merge matching order partners', () => {
  const saved = [{ name: 'Acme Works', contactName: 'Mina', phone: '', email: 'mina@acme.test' }]
  const unassigned = getSubcontractorMetrics([], saved)
  assert.equal(unassigned.length, 1)
  assert.equal(unassigned[0].orders.length, 0)
  assert.equal(unassigned[0].contactName, 'Mina')
  assert.equal(unassigned[0].completionPercentage, 0)

  const assigned = getSubcontractorMetrics([{
    ...order,
    id: 'JW-1',
    subcontractor: 'acme works',
    totalQty: 120,
    status: 'Partially Returned',
  }], saved)
  assert.equal(assigned.length, 1)
  assert.equal(assigned[0].name, 'Acme Works')
  assert.equal(assigned[0].orders.length, 1)
  assert.equal(assigned[0].pendingQty, 28)
})
