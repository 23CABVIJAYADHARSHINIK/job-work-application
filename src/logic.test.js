import test from 'node:test'
import assert from 'node:assert/strict'
import { getPendingQty, getReconciliation, getReturnErrors, getReturnTotal } from './logic.js'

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
