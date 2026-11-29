import type { CreditStatus, Prisma } from '@prisma/client'
import { prisma } from './prisma.js'
import { createOwnerAlert } from './alerts.js'

export const DEFAULT_CREDIT_DUE_DAYS = 7
export const CREDIT_DUE_SOON_DAYS = 3

type Tx = Prisma.TransactionClient

export function remainingOf(note: { amount: number; amountPaid: number }) {
  return Number(Math.max(0, note.amount - note.amountPaid).toFixed(2))
}

export function statusFromPaid(amount: number, amountPaid: number): CreditStatus {
  const paid = Number(amountPaid.toFixed(2))
  const total = Number(amount.toFixed(2))
  if (paid <= 0) return 'OPEN'
  if (paid + 0.001 >= total) return 'PAID'
  return 'PARTIAL'
}

export function parseDueAt(
  raw: string | Date | null | undefined,
  fallbackDays = DEFAULT_CREDIT_DUE_DAYS,
): Date {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw
  if (typeof raw === 'string' && raw.trim()) {
    const d = new Date(raw)
    if (!Number.isNaN(d.getTime())) return d
  }
  const due = new Date()
  due.setHours(23, 59, 59, 0)
  due.setDate(due.getDate() + fallbackDays)
  return due
}

/** Create a credit note for a completed credit sale (call inside sale tx). */
export async function createCreditNoteForSale(
  tx: Tx,
  opts: {
    businessId: string
    customerId: string
    saleId: string
    amount: number
    dueAt?: string | Date | null
    notes?: string | null
  },
) {
  const amount = Number(opts.amount.toFixed(2))
  if (amount <= 0) return null
  return tx.creditNote.create({
    data: {
      businessId: opts.businessId,
      customerId: opts.customerId,
      saleId: opts.saleId,
      amount,
      amountPaid: 0,
      dueAt: parseDueAt(opts.dueAt),
      notes: opts.notes?.trim() || null,
      status: 'OPEN',
    },
  })
}

/** FIFO allocate a customer credit payment across open notes. */
export async function allocateCreditPayment(
  tx: Tx,
  opts: { businessId: string; customerId: string; amount: number },
) {
  let left = Number(opts.amount.toFixed(2))
  if (left <= 0) return []

  const open = await tx.creditNote.findMany({
    where: {
      businessId: opts.businessId,
      customerId: opts.customerId,
      status: { in: ['OPEN', 'PARTIAL'] },
    },
    orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
  })

  const applied: Array<{ id: string; applied: number; status: CreditStatus }> =
    []

  for (const note of open) {
    if (left <= 0) break
    const remain = remainingOf(note)
    if (remain <= 0) continue
    const apply = Math.min(remain, left)
    const amountPaid = Number((note.amountPaid + apply).toFixed(2))
    const status = statusFromPaid(note.amount, amountPaid)
    await tx.creditNote.update({
      where: { id: note.id },
      data: { amountPaid, status },
    })
    applied.push({ id: note.id, applied: apply, status })
    left = Number((left - apply).toFixed(2))
  }

  return applied
}

/**
 * Legacy shops: customer.balance > 0 but no open CreditNotes.
 * Creates one note for the outstanding balance (idempotent).
 */
export async function backfillLegacyCreditNotes(businessId: string) {
  const withBalance = await prisma.customer.findMany({
    where: { businessId, active: true, balance: { gt: 0 } },
    select: { id: true, balance: true, fullName: true },
  })
  if (!withBalance.length) return 0

  const openNotes = await prisma.creditNote.findMany({
    where: {
      businessId,
      customerId: { in: withBalance.map((c) => c.id) },
      status: { in: ['OPEN', 'PARTIAL'] },
    },
    select: { customerId: true },
  })
  const hasOpen = new Set(openNotes.map((n) => n.customerId))
  const need = withBalance.filter((c) => !hasOpen.has(c.id))
  if (!need.length) return 0

  const oldestSales = await prisma.sale.findMany({
    where: {
      businessId,
      paymentMethod: 'CREDIT',
      status: 'COMPLETED',
      customerId: { in: need.map((c) => c.id) },
    },
    orderBy: { createdAt: 'asc' },
    select: { customerId: true, createdAt: true },
  })
  const oldestByCustomer = new Map<string, Date>()
  for (const s of oldestSales) {
    if (!s.customerId || oldestByCustomer.has(s.customerId)) continue
    oldestByCustomer.set(s.customerId, s.createdAt)
  }

  let created = 0
  for (const c of need) {
    const oldest = oldestByCustomer.get(c.id)
    const dueAt = oldest
      ? new Date(oldest.getTime() + DEFAULT_CREDIT_DUE_DAYS * 86_400_000)
      : parseDueAt(null, DEFAULT_CREDIT_DUE_DAYS)
    await prisma.creditNote.create({
      data: {
        businessId,
        customerId: c.id,
        amount: Number(c.balance.toFixed(2)),
        amountPaid: 0,
        dueAt,
        notes: 'Backfilled from outstanding balance',
        status: 'OPEN',
      },
    })
    created += 1
  }
  return created
}

export async function creditFollowUpQueue(businessId: string) {
  await backfillLegacyCreditNotes(businessId)

  const now = new Date()
  const soon = new Date(now.getTime() + CREDIT_DUE_SOON_DAYS * 86_400_000)

  const notes = await prisma.creditNote.findMany({
    where: {
      businessId,
      status: { in: ['OPEN', 'PARTIAL'] },
    },
    orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
    take: 200,
    include: {
      customer: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          balance: true,
          creditLimit: true,
        },
      },
      sale: { select: { id: true, receiptNo: true, total: true, createdAt: true } },
    },
  })

  const mapped = notes.map((n) => {
    const remaining = remainingOf(n)
    const overdue = n.dueAt < now
    const dueSoon = !overdue && n.dueAt <= soon
    return {
      id: n.id,
      amount: n.amount,
      amountPaid: n.amountPaid,
      remaining,
      dueAt: n.dueAt,
      notes: n.notes,
      status: n.status,
      createdAt: n.createdAt,
      overdue,
      dueSoon,
      customer: n.customer,
      sale: n.sale,
    }
  })

  const overdue = mapped.filter((n) => n.overdue)
  const dueSoon = mapped.filter((n) => n.dueSoon)
  const upcoming = mapped.filter((n) => !n.overdue && !n.dueSoon)

  return {
    summary: {
      openCount: mapped.length,
      overdueCount: overdue.length,
      dueSoonCount: dueSoon.length,
      upcomingCount: upcoming.length,
      overdueAmount: Number(
        overdue.reduce((s, n) => s + n.remaining, 0).toFixed(2),
      ),
      dueSoonAmount: Number(
        dueSoon.reduce((s, n) => s + n.remaining, 0).toFixed(2),
      ),
      totalOutstanding: Number(
        mapped.reduce((s, n) => s + n.remaining, 0).toFixed(2),
      ),
      dueSoonDays: CREDIT_DUE_SOON_DAYS,
      defaultDueDays: DEFAULT_CREDIT_DUE_DAYS,
    },
    overdue,
    dueSoon,
    upcoming,
    all: mapped,
  }
}

/** Push owner alerts for overdue credit (deduped by createOwnerAlert). */
export async function remindOverdueCredit(businessId: string) {
  const queue = await creditFollowUpQueue(businessId)
  if (queue.summary.overdueCount <= 0) {
    return { alerted: false, ...queue.summary }
  }
  await createOwnerAlert({
    businessId,
    type: 'CREDIT',
    title: `${queue.summary.overdueCount} overdue credit account${
      queue.summary.overdueCount === 1 ? '' : 's'
    }`,
    body: `ZMW ${queue.summary.overdueAmount.toFixed(2)} past due — follow up on Credit / Receivables.`,
    meta: {
      overdueCount: queue.summary.overdueCount,
      overdueAmount: queue.summary.overdueAmount,
      href: '/app/credit',
    },
  })
  return { alerted: true, ...queue.summary }
}
