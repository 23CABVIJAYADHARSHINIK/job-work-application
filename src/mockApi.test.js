import test from 'node:test'
import assert from 'node:assert/strict'
import { mockApi } from './mockApi.js'
import { getOrderTransactions } from './logic.js'

const storage = new Map()
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
}
globalThis.window = { setTimeout }

test('mock API migrates duplicate IDs once and persists order workflow updates', async () => {
  const initial = await mockApi.listOrders()
  assert.equal(initial.length, 5)
  assert.equal(new Set(initial.map((order) => order.id)).size, initial.length)
  const initialDispatches = getOrderTransactions(initial).filter((entry) => entry.type === 'Dispatch')
  assert.equal(initialDispatches.reduce((sum, entry) => sum + entry.quantity, 0), initial.reduce((sum, order) => sum + order.dispatchedQty, 0))
  const unrecorded = initialDispatches.find((entry) => entry.isHistoricalBalance)
  assert.equal(unrecorded.date, null)
  assert.equal(unrecorded.challanNo, 'Not recorded')

  storage.set('forgeflow-job-work-orders-v1', JSON.stringify([...initial, initial[0]]))
  const migrated = await mockApi.listOrders()
  const persisted = JSON.parse(storage.get('forgeflow-job-work-orders-v1'))
  assert.equal(migrated.length, 5)
  assert.equal(persisted.length, 5)

  await mockApi.dispatch('JW-2427', { challanNo: 'DC-TEST', date: '2026-12-01', quantity: 20 })
  await mockApi.recordReturn('JW-2427', { accepted: 10, rejected: 0, rework: 0, scrap: 10 })
  const refreshed = await mockApi.getOrder('JW-2427')
  assert.equal(refreshed.dispatchedQty, 670)
  assert.equal(refreshed.pendingQty, 650)
  assert.equal(refreshed.history.length, 3)

  const created = await mockApi.createOrder({
    subcontractor: 'Northstar',
    item: 'Test component',
    process: 'Coating',
    totalQty: 75,
    ratePerPiece: 14,
    expectedReturnDate: '2026-12-20',
  })
  const afterCreate = await mockApi.listOrders()
  assert.equal(afterCreate.length, 6)
  assert.equal(afterCreate.filter((order) => order.id === created.id).length, 1)

  const subcontractor = await mockApi.createSubcontractor({
    name: '  Acme Components ',
    contactName: 'Mina',
    phone: '+1 555 0100',
    email: 'mina@acme.test',
  })
  assert.equal(subcontractor.name, 'Acme Components')
  assert.equal(subcontractor.contactName, 'Mina')
  const subcontractors = await mockApi.listSubcontractors()
  assert.equal(subcontractors.length, 1)
  assert.equal((await mockApi.listSubcontractors()).length, 1)
  await assert.rejects(
    mockApi.createSubcontractor({ name: 'ACME COMPONENTS' }),
    /already exists/,
  )
  await assert.rejects(
    mockApi.createSubcontractor({ name: 'northstar coatings' }),
    /already exists/,
  )
})
