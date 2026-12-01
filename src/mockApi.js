import { getOrderStatus, getPendingQty } from './logic.js'

const STORAGE_KEY = 'forgeflow-job-work-orders-v1'
const SUBCONTRACTOR_STORAGE_KEY = 'forgeflow-subcontractors-v1'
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
    id: 'DC-9864',
    subcontractor: 'Precision Co.',
    item: 'Mounting bracket · MB-210',
    process: 'Zinc-nickel plating',
    totalQty: 650,
    dispatchedQty: 650,
    acceptedQty: 0,
    rejectedQty: 0,
    reworkQty: 0,
    scrapQty: 0,
    pendingQty: 650,
    ratePerPiece: 42,
    expectedReturnDate: offsetDate(-2),
    status: 'open',
    history: [],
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
    const seedOrders = [...new Map(sampleOrders.map((order) => [order.id, order])).values()]
    const normalized = normalizeOrders(structuredClone(seedOrders))
    writeOrders(normalized)
    return normalized
  }
  try {
    const parsed = JSON.parse(stored)
    if (!Array.isArray(parsed)) throw new Error('Stored job-work data must be an order list.')
    const uniqueOrders = new Map()
    for (const order of parsed) {
      if (!order || typeof order.id !== 'string') {
        throw new Error('A saved job-work order is missing its ID.')
      }
      uniqueOrders.set(order.id, order)
    }
    const normalized = normalizeOrders([...uniqueOrders.values()])
    if (normalized.length !== parsed.length || JSON.stringify(normalized) !== JSON.stringify(parsed)) {
      writeOrders(normalized)
    }
    return normalized
  } catch {
    throw new Error('Saved job-work data could not be read. Clear this app’s stored data and retry.')
  }
}

function normalizeOrders(orders) {
  return orders.map((order) => {
    const normalized = { ...order, history: Array.isArray(order.history) ? order.history : [] }
    normalized.pendingQty = getPendingQty(normalized)
    normalized.status = getOrderStatus(normalized)
    return normalized
  })
}

function writeOrders(orders) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders))
}

function readSubcontractors() {
  const stored = localStorage.getItem(SUBCONTRACTOR_STORAGE_KEY)
  if (!stored) return []
  try {
    const parsed = JSON.parse(stored)
    if (!Array.isArray(parsed)) throw new Error('Stored subcontractors must be a list.')
    const unique = new Map()
    for (const subcontractor of parsed) {
      if (!subcontractor || typeof subcontractor.name !== 'string' || !subcontractor.name.trim()) {
        throw new Error('A saved subcontractor is missing its name.')
      }
      const normalized = {
        name: subcontractor.name.trim(),
        contactName: typeof subcontractor.contactName === 'string' ? subcontractor.contactName.trim() : '',
        phone: typeof subcontractor.phone === 'string' ? subcontractor.phone.trim() : '',
        email: typeof subcontractor.email === 'string' ? subcontractor.email.trim() : '',
      }
      unique.set(normalized.name.toLowerCase(), normalized)
    }
    const normalized = [...unique.values()]
    if (JSON.stringify(normalized) !== JSON.stringify(parsed)) writeSubcontractors(normalized)
    return normalized
  } catch {
    throw new Error('Saved subcontractor data could not be read. Clear this app’s stored subcontractors and retry.')
  }
}

function writeSubcontractors(subcontractors) {
  localStorage.setItem(SUBCONTRACTOR_STORAGE_KEY, JSON.stringify(subcontractors))
}

function createOrderId(orders) {
  const maxId = orders.reduce((max, order) => {
    const match = /^JW-(\d+)$/.exec(order.id)
    return match ? Math.max(max, Number(match[1])) : max
  }, 0)
  let next = maxId + 1
  while (orders.some((order) => order.id === `JW-${next}`)) next += 1
  return `JW-${next}`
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
  async listSubcontractors() {
    await settle()
    return structuredClone(readSubcontractors())
  },

  async createSubcontractor({ name, contactName = '', phone = '', email = '' }) {
    await settle()
    if (typeof name !== 'string' || !name.trim()) {
      throw new Error('Enter a subcontractor name.')
    }
    for (const [field, value] of Object.entries({ contactName, phone, email })) {
      if (typeof value !== 'string') throw new Error(`${field} must be text.`)
    }
    const normalizedName = name.trim()
    const key = normalizedName.toLowerCase()
    const existing = readSubcontractors()
    if (existing.some((item) => item.name.toLowerCase() === key)) {
      throw new Error('A subcontractor with this name already exists.')
    }
    if (readOrders().some((order) => order.subcontractor.trim().toLowerCase() === key)) {
      throw new Error('A subcontractor with this name already exists.')
    }
    const normalizedEmail = email.trim()
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Enter a valid email address.')
    }
    const created = {
      name: normalizedName,
      contactName: contactName.trim(),
      phone: phone.trim(),
      email: normalizedEmail,
    }
    existing.push(created)
    writeSubcontractors(existing)
    return structuredClone(created)
  },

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

  async createOrder({ subcontractor, item, process, totalQty, ratePerPiece, expectedReturnDate }) {
    await settle()
    const values = { subcontractor, item, process }
    for (const [field, value] of Object.entries(values)) {
      if (typeof value !== 'string' || !value.trim()) {
        throw new Error(`Enter a value for ${field}.`)
      }
    }
    if (!Number.isInteger(totalQty) || totalQty <= 0) {
      throw new Error('Order quantity must be a whole number greater than 0.')
    }
    if (!Number.isFinite(ratePerPiece) || ratePerPiece < 0) {
      throw new Error('Rate per piece must be 0 or greater.')
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expectedReturnDate) || Number.isNaN(new Date(`${expectedReturnDate}T00:00:00`).getTime())) {
      throw new Error('Choose a valid expected return date.')
    }
    const orders = readOrders()
    const order = {
      id: createOrderId(orders),
      subcontractor: subcontractor.trim(),
      item: item.trim(),
      process: process.trim(),
      totalQty,
      dispatchedQty: 0,
      acceptedQty: 0,
      rejectedQty: 0,
      reworkQty: 0,
      scrapQty: 0,
      pendingQty: 0,
      ratePerPiece,
      expectedReturnDate,
      status: 'Open',
      history: [],
    }
    orders.push(order)
    writeOrders(orders)
    return structuredClone(order)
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
