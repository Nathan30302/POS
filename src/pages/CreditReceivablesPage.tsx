import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, HandCoins } from 'lucide-react'
import { EmptyState, LoadingBlock } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { FormBanner } from '@/components/ui/FormBanner'
import { Input } from '@/components/ui/Input'
import { api } from '@/lib/api'
import { formatZMW } from '@/lib/money'

type CreditNoteRow = {
  id: string
  amount: number
  amountPaid: number
  remaining: number
  dueAt: string
  notes: string | null
  status: string
  createdAt: string
  overdue: boolean
  dueSoon: boolean
  customer: {
    id: string
    fullName: string
    phone: string | null
    balance: number
    creditLimit: number
  }
  sale: {
    id: string
    receiptNo: string | null
    total: number
    createdAt: string
  } | null
}

type FollowUp = {
  summary: {
    openCount: number
    overdueCount: number
    dueSoonCount: number
    upcomingCount: number
    overdueAmount: number
    dueSoonAmount: number
    totalOutstanding: number
    dueSoonDays: number
    defaultDueDays: number
  }
  overdue: CreditNoteRow[]
  dueSoon: CreditNoteRow[]
  upcoming: CreditNoteRow[]
}

function fmtDue(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function CreditReceivablesPage() {
  const [data, setData] = useState<FollowUp | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)
  const [payFor, setPayFor] = useState<CreditNoteRow | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [editDue, setEditDue] = useState<CreditNoteRow | null>(null)
  const [dueValue, setDueValue] = useState('')

  const load = useCallback(async () => {
    const next = await api<FollowUp>('/customers/credit-followup')
    setData(next)
  }, [])

  useEffect(() => {
    setLoading(true)
    void load()
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load credit'),
      )
      .finally(() => setLoading(false))
  }, [load])

  async function remind() {
    setBusy(true)
    setError('')
    setOk('')
    try {
      const result = await api<{
        alerted: boolean
        overdueCount: number
      }>('/customers/credit-remind', { method: 'POST', body: '{}' })
      setOk(
        result.alerted
          ? `Alert sent · ${result.overdueCount} overdue`
          : 'Nothing overdue to remind about',
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Remind failed')
    } finally {
      setBusy(false)
    }
  }

  async function recordPayment() {
    if (!payFor) return
    const amount = Number(payAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a payment amount')
      return
    }
    setBusy(true)
    setError('')
    setOk('')
    try {
      await api(`/customers/${payFor.customer.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({ amount, method: 'CASH' }),
      })
      setOk(`Payment recorded · ${payFor.customer.fullName}`)
      setPayFor(null)
      setPayAmount('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed')
    } finally {
      setBusy(false)
    }
  }

  async function saveDue() {
    if (!editDue) return
    setBusy(true)
    setError('')
    try {
      await api(`/customers/credit-notes/${editDue.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ dueAt: dueValue }),
      })
      setOk('Follow-up date updated')
      setEditDue(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed')
    } finally {
      setBusy(false)
    }
  }

  function NoteList({
    title,
    rows,
    tone,
  }: {
    title: string
    rows: CreditNoteRow[]
    tone: 'danger' | 'warn' | 'neutral'
  }) {
    const tonePill =
      tone === 'danger'
        ? 'bg-red-500/10 text-red-700 dark:text-red-300'
        : tone === 'warn'
          ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
          : 'bg-brand-soft text-royal'
    const bg =
      tone === 'danger'
        ? 'bg-red-50 dark:bg-red-950/30'
        : tone === 'warn'
          ? 'bg-amber-50 dark:bg-amber-950/30'
          : 'bg-surface'
    if (!rows.length) return null
    return (
      <section className="nx-card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h3 className="font-semibold text-ink">{title}</h3>
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${tonePill}`}
          >
            {rows.length} note{rows.length === 1 ? '' : 's'}
          </span>
        </div>
        <ul className="divide-y divide-line">
          {rows.map((n) => (
            <li
              key={n.id}
              className={`flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between ${bg}`}
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  {n.customer.fullName}
                  {n.customer.phone ? (
                    <span className="text-xs font-normal text-ink-soft">
                      {n.customer.phone}
                    </span>
                  ) : null}
                  {n.overdue ? (
                    <span className="inline-flex rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-700 dark:text-red-300">
                      Overdue
                    </span>
                  ) : n.dueSoon ? (
                    <span className="inline-flex rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                      Due soon
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Due {fmtDue(n.dueAt)} · {n.status}
                  {n.sale?.receiptNo ? ` · ${n.sale.receiptNo}` : ''}
                  {n.notes ? ` · ${n.notes}` : ''}
                </p>
                <p className="mt-1 text-sm">
                  Remaining{' '}
                  <strong className="tabular-nums">
                    {formatZMW(n.remaining)}
                  </strong>
                  <span className="text-ink-soft">
                    {' '}
                    of {formatZMW(n.amount)}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-9 px-3 py-1.5 text-xs"
                  onClick={() => {
                    setEditDue(n)
                    setDueValue(n.dueAt.slice(0, 10))
                  }}
                >
                  Set due
                </Button>
                <Button
                  type="button"
                  className="min-h-9 px-3 py-1.5 text-xs"
                  onClick={() => {
                    setPayFor(n)
                    setPayAmount(String(n.remaining))
                  }}
                >
                  Collect
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5">
      <PageHero
        eyebrow="Cash · Receivables"
        title="Credit follow-ups"
        subtitle="Track who took goods on credit, what’s overdue, and what’s due soon."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void remind()}
            >
              <Bell className="h-4 w-4" />
              Alert inbox
            </Button>
            <Link to="/app/customers">
              <Button type="button" variant="secondary">
                Customers
              </Button>
            </Link>
            <Link to="/app/checkout">
              <Button type="button">Open Sell</Button>
            </Link>
          </div>
        }
      />

      {error ? <FormBanner tone="error">{error}</FormBanner> : null}
      {ok ? <FormBanner tone="ok">{ok}</FormBanner> : null}

      {loading || !data ? (
        <LoadingBlock label="Loading credit queue…" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="nx-card p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Outstanding
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-ink">
                {formatZMW(data.summary.totalOutstanding)}
              </p>
              <p className="text-xs text-ink-soft">
                {data.summary.openCount} open notes
              </p>
            </div>
            <div className="nx-card border-red-500/15 p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Overdue
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-danger">
                {formatZMW(data.summary.overdueAmount)}
              </p>
              <p className="text-xs text-ink-soft">
                {data.summary.overdueCount} to chase
              </p>
            </div>
            <div className="nx-card border-amber-500/20 p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Due ≤{data.summary.dueSoonDays}d
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-warn">
                {formatZMW(data.summary.dueSoonAmount)}
              </p>
              <p className="text-xs text-ink-soft">
                {data.summary.dueSoonCount} upcoming
              </p>
            </div>
            <div className="nx-card flex flex-col justify-between p-4 text-xs text-ink-soft shadow-sm">
              <p className="font-semibold uppercase tracking-[0.18em] text-ink-soft">
                Workflow
              </p>
              <p className="mt-2 leading-relaxed">
                Credit sales on Sell create a follow-up note automatically
                using a default {data.summary.defaultDueDays}-day window.
                Collect here or under Customers.
              </p>
            </div>
          </div>

          {payFor ? (
            <div className="nx-card space-y-3 p-4">
              <h3 className="font-semibold text-ink">
                Collect · {payFor.customer.fullName}
              </h3>
              <p className="text-xs text-ink-soft">
                Note remaining {formatZMW(payFor.remaining)} · account balance{' '}
                {formatZMW(payFor.customer.balance)}
              </p>
              <Input
                label="Amount (ZMW)"
                type="number"
                min="0.01"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  disabled={busy || !payAmount}
                  onClick={() => void recordPayment()}
                >
                  Save payment
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setPayFor(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}

          {editDue ? (
            <div className="nx-card space-y-3 p-4">
              <h3 className="font-semibold text-ink">
                Follow-up date · {editDue.customer.fullName}
              </h3>
              <Input
                label="Due date"
                type="date"
                value={dueValue}
                onChange={(e) => setDueValue(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  disabled={busy || !dueValue}
                  onClick={() => void saveDue()}
                >
                  Save date
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditDue(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}

          {!data.summary.openCount ? (
            <div className="nx-card">
              <EmptyState
                icon={HandCoins}
                title="No open credit"
                body="When a sale is paid on Credit, it appears here with a due date for follow-up."
                action={
                  <Link to="/app/checkout">
                    <Button type="button">Go to Sell</Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="space-y-4">
              <NoteList
                title="Overdue — call today"
                rows={data.overdue}
                tone="danger"
              />
              <NoteList
                title="Due soon"
                rows={data.dueSoon}
                tone="warn"
              />
              <NoteList
                title="Upcoming"
                rows={data.upcoming}
                tone="neutral"
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
