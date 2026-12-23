'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { fmtDate, fmtMoneyCompact as fmtMoney } from '../../components/admin/format';

const statLabel = 'text-[11px] font-bold text-gray-400 uppercase tracking-wide';
const BILLING_URL = 'https://ads.google.com/aw/billing/summary';

function Stat({ label, value, sub }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 min-w-0">
      <p className={statLabel}>{label}</p>
      <p className="text-2xl font-extrabold text-gray-900 mt-1 truncate">{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-0.5 truncate">{sub}</p>}
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <section className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <h3 className="px-5 py-3.5 border-b border-gray-100 text-sm font-semibold text-gray-900">{title}</h3>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Detail({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="text-sm text-gray-900 text-right truncate">{value ?? '—'}</dd>
    </div>
  );
}

const capitalise = (s) => (s ? s[0].toUpperCase() + s.slice(1).replace(/_/g, ' ') : '—');

export default function AdminGoogleAdsBillingPage({ loadBilling }) {
  const { data, error } = useQuery({ queryKey: ['google-billing'], queryFn: loadBilling, retry: false, refetchOnWindowFocus: false });
  const currency = data?.currency;
  const limit = data?.budgets.find((b) => b.status === 'approved');

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Billing</h2>
          <p className="text-sm text-gray-500 mt-0.5">What Google charges this account.</p>
        </div>
        <a
          href={BILLING_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Payments in Google Ads
          <ArrowUpRight size={15} />
        </a>
      </div>

      {!data ? (
        <p className="py-16 text-center text-sm text-gray-500">{error ? error.message : 'Loading…'}</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Stat label="Spent this month" value={fmtMoney(data.spentThisMonth, currency)} />
            <Stat label="Spent last month" value={fmtMoney(data.spentLastMonth, currency)} />
            <Stat
              label="Account limit"
              value={limit ? (limit.limit == null ? 'No limit' : fmtMoney(limit.limit, currency)) : 'No limit'}
              sub={limit?.limit != null ? `${fmtMoney(Math.max(limit.limit - limit.served, 0), currency)} left` : null}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel title="Payment setup">
              {data.setup ? (
                <dl>
                  <Detail label="Status" value={capitalise(data.setup.status)} />
                  <Detail label="Payments account" value={data.setup.paymentsAccountName} />
                  <Detail label="Payments account ID" value={data.setup.paymentsAccountId} />
                  <Detail label="Payments profile" value={data.setup.paymentsProfileName} />
                  <Detail label="Since" value={data.setup.since ? fmtDate(data.setup.since) : null} />
                </dl>
              ) : (
                <p className="text-sm text-gray-500">No payment setup found. Add one in Google Ads.</p>
              )}
            </Panel>

            <Panel title="Account spending limits">
              {data.budgets.length ? (
                <ul className="divide-y divide-gray-100 -my-2">
                  {data.budgets.map((b) => (
                    <li key={b.id} className="py-2">
                      <div className="flex items-baseline justify-between gap-4">
                        <p className="text-sm font-medium text-gray-900 truncate">{b.name || 'Account budget'}</p>
                        <p className="text-xs text-gray-500 shrink-0">{capitalise(b.status)}</p>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {fmtMoney(b.served, currency)} spent of {b.limit == null ? 'no limit' : fmtMoney(b.limit, currency)}
                        {b.start ? `, from ${fmtDate(b.start)}` : ''}
                        {b.end ? ` to ${fmtDate(b.end)}` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">No spending limit set on the account.</p>
              )}
            </Panel>
          </div>

          <Panel title="Invoices">
            {data.invoices.length ? (
              <ul className="divide-y divide-gray-100 -my-2">
                {data.invoices.map((inv) => (
                  <li key={inv.id} className="py-2 flex items-baseline justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{inv.id}</p>
                      <p className="text-xs text-gray-500">
                        Issued {inv.issueDate ? fmtDate(inv.issueDate) : '—'}
                        {inv.dueDate ? `, due ${fmtDate(inv.dueDate)}` : ''}
                      </p>
                    </div>
                    <p className="text-sm text-gray-900 shrink-0">{fmtMoney(inv.total, inv.currency)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">
                {data.invoicesNote ?? 'No invoices in the last three months.'} Receipts for card payments are in Google Ads.
              </p>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
