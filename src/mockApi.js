import { getOrderStatus, getPendingQty } from './logic.js'

const STORAGE_KEY = 'forgeflow-job-work-orders-v1'
const today = new Date()
const offsetDate = (offset) => {
  const date = new Date(today)
  date.setDate(date.getDate() + offset)
  return date.toISOString().slice(0, 10)
}

const sampleOrders = [
  {
    id: 'JW-2408',
    subcontractor: 'Apex Heat Treaters',
    item: 'Drive shaft · DS-440',
    process: 'Induction hardening',
    totalQty: 1200,
    dispatchedQty: 1200,
    acceptedQty: 720,
    rejectedQty: 18,
    reworkQty: 32,
    scrapQty: 10,
    pendingQty: 420,
    ratePerPiece: 84,
    expectedReturnDate: offsetDate(-4),
    status: 'Partially Returned',
    history: [
      { type: 'Dispatch', date: offsetDate(-14), quantities: { dispatched: 800 }, challanNo: 'DC-1842' },
      { type: 'Dispatch', date: offsetDate(-10), quantities: { dispatched: 400 }, challanNo: 'DC-1851' },
      { type: 'Return', date: offsetDate(-6), quantities: { accepted: 500, rejected: 18, rework: 12, scrap: 10 } },
      { type: 'Return', date: offsetDate(-2), quantities: { accepted: 220, rework: 20 } },
    ],
  },
  {
    id: 'JW-2412',
    subcontractor: 'Precision Plating Co.',
    item: 'Mounting bracket · MB-210',
    process: 'Zinc-nickel plating',
    totalQty: 800,
    dispatchedQty: 800,
    acceptedQty: 0,
    rejectedQty: 0,
    reworkQty: 0,
    scrapQty: 0,
    pendingQty: 800,
    ratePerPiece: 42,
    expectedReturnDate: offsetDate(-2),
    status: 'In Process',
    history: [{ type: 'Dispatch', date: offsetDate(-11), quantities: { dispatched: 800 }, challanNo: 'DC-1874' }],
  },
  {
    id: 'JW-2416',
    subcontractor: 'Northstar Coatings',
    item: 'Pump housing · PH-330',
    process: 'Powder coating',
    totalQty: 600,
    dispatchedQty: 450,
    acceptedQty: 200,
    rejectedQty: 0,
    reworkQty: 0,
    scrapQty: 0,
    pendingQty: 250,
    ratePerPiece: 65,
    expectedReturnDate: offsetDate(5),
    status: 'Partially Returned',
    history: [
      { type: 'Dispatch', date: offsetDate(-7), quantities: { dispatched: 450 }, challanNo: 'DC-1889' },
      { type: 'Return', date: offsetDate(-1), quantities: { accepted: 200 } },
    ],
  },
  {
    id: 'JW-2420',
    subcontractor: 'Apex Heat Treaters',
    item: 'Spindle sleeve · SS-115',
    process: 'Case carburizing',
    totalQty: 950,
    dispatchedQty: 0,
    acceptedQty: 0,
    rejectedQty: 0,
    reworkQty: 0,
    scrapQty: 0,
    pendingQty: 0,
    ratePerPiece: 92,
    expectedReturnDate: offsetDate(12),
    status: 'Open',
    history: [],
  },
  {
    id: 'JW-2423',
    subcontractor: 'Meridian Tool Works',
    item: 'Valve seat · VS-088',
    process: 'CNC finish machining',
    totalQty: 400,
    dispatchedQty: 400,
    acceptedQty: 400,
    rejectedQty: 0,
    reworkQty: 0,
    scrapQty: 0,
    pendingQty: 0,
    ratePerPiece: 118,
    expectedReturnDate: offsetDate(-3),
    status: 'Closed',
    history: [
      { type: 'Dispatch', date: offsetDate(-18), quantities: { dispatched: 400 }, challanNo: 'DC-1820' },
      { type: 'Return', date: offsetDate(-8), quantities: { accepted: 400 } },
    ],
  },
  {
    id: 'JW-2427',
    subcontractor: 'Precision Plating Co.',
    item: 'Retaining ring · RR-504',
    process: 'Black oxide coating',
    totalQty: 1500,
    dispatchedQty: 650,
    acceptedQty: 0,
    rejectedQty: 0,
    reworkQty: 0,
    scrapQty: 0,
    pendingQty: 650,
    ratePerPiece: 18,
    expectedReturnDate: offsetDate(8),
    status: 'Partially Dispatched',
    history: [{ type: 'Dispatch', date: offsetDate(-3), quantities: { dispatched: 650 }, challanNo: 'DC-1902' }],
  },
]

function readOrders() {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (!stored) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleOrders))
    return structuredClone(sampleOrders)
  }
  try {
    return JSON.parse(stored)
  } catch {
    throw new Error('Saved job-work data could not be read. Clear this app’s stored data and retry.')
  }
}

function writeOrders(orders) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders))
}

function settle() {
  return new Promise((resolve) => window.setTimeout(resolve, 220))
}

function findOrder(orders, id) {
  const order = orders.find((item) => item.id === id)
  if (!order) throw new Error(`Order ${id} could not be found.`)
  return order
}

export const mockApi = {
  async listOrders({ status = '', subcontractor = '', overdue = false } = {}) {
    await settle()
    let orders = readOrders()
    if (status) orders = orders.filter((order) => order.status === status)
    if (subcontractor) orders = orders.filter((order) => order.subcontractor === subcontractor)
    if (overdue) {
      const todayString = new Date().toISOString().slice(0, 10)
      orders = orders.filter((order) => order.pendingQty > 0 && order.expectedReturnDate < todayString)
    }
    return orders
  },

  async getOrder(id) {
    await settle()
    return structuredClone(findOrder(readOrders(), id))
  },

  async dispatch(id, { challanNo, date, quantity }) {
    await settle()
    const orders = readOrders()
    const order = findOrder(orders, id)
    const remaining = order.totalQty - order.dispatchedQty
    if (!challanNo.trim()) throw new Error('Enter a challan number.')
    if (!date) throw new Error('Choose a dispatch date.')
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > remaining) {
      throw new Error(`Enter a whole number between 1 and ${remaining.toLocaleString()}.`)
    }
    order.dispatchedQty += quantity
    order.pendingQty = getPendingQty(order)
    order.history.push({ type: 'Dispatch', date, quantities: { dispatched: quantity }, challanNo: challanNo.trim() })
    order.status = getOrderStatus(order)
    writeOrders(orders)
    return structuredClone(order)
  },

  async recordReturn(id, quantities) {
    await settle()
    const orders = readOrders()
    const order = findOrder(orders, id)
    const total = Object.values(quantities).reduce((sum, value) => sum + value, 0)
    const pending = getPendingQty(order)
    if (!Number.isInteger(total) || total <= 0 || total > pending) {
      throw new Error(`Return quantities must total between 1 and ${pending.toLocaleString()} pieces.`)
    }
    for (const key of ['accepted', 'rejected', 'rework', 'scrap']) {
      const quantity = quantities[key]
      if (!Number.isInteger(quantity) || quantity < 0) throw new Error('Return quantities must be whole numbers of 0 or more.')
      order[`${key}Qty`] += quantity
    }
    order.pendingQty = getPendingQty(order)
    order.history.push({ type: 'Return', date: new Date().toISOString().slice(0, 10), quantities: { ...quantities } })
    order.status = getOrderStatus(order)
    writeOrders(orders)
    return structuredClone(order)
  },
}
