'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueries } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import AdsDateRangeMenu, { presetRange } from '../../components/admin/AdsDateRangeMenu';
import { costPerSale } from '../../components/admin/adsMetrics';
import { fmtInt, fmtMoneyCompact as fmtMoney } from '../../components/admin/format';

const statLabel = 'text-[11px] font-bold text-gray-400 uppercase tracking-wide';

function Stat({ label, value }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4">
      <p className={statLabel}>{label}</p>
      <p className="text-2xl font-extrabold text-gray-900 mt-1">{value}</p>
    </div>
  );
}

function fmtCostPerSale(spend, sales, currency) {
  const value = costPerSale(spend, sales);
  return value != null ? fmtMoney(value, currency) : '—';
}

export default function AdminAllAdsPage({ sources, ownSalesNote = 'Our sales come from our own records.' }) {
  const [range, setRange] = useState(() => presetRange('30'));
  const results = useQueries({
    queries: sources.map((source) => ({
      queryKey: ['all-ads', source.key, range.from, range.to],
      queryFn: () => source.load({ from: range.from, to: range.to }),
      retry: false,
    })),
  });

  const rows = sources.map((source, i) => ({ source, ...results[i] }));
  const loaded = rows.filter((r) => r.data);
  const currencies = new Set(loaded.map((r) => r.data.currency).filter(Boolean));
  const currency = currencies.size === 1 ? [...currencies][0] : null;
  const mixed = currencies.size > 1;
  const sum = (key) => loaded.reduce((acc, r) => acc + (r.data[key] ?? 0), 0);
  const totals = { spend: sum('spend'), platformSales: sum('platformSales'), ownSales: sum('ownSales') };
  const columns = ['Platform', 'Spent', 'Share of spend', 'Platform says', 'Our sales', 'Cost / sale', ''];

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">All ads</h2>
          <p className="text-sm text-gray-500 mt-0.5">{range.label}</p>
        </div>
        <AdsDateRangeMenu range={range} onChange={setRange} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Stat label="Spent" value={mixed ? '—' : fmtMoney(totals.spend, currency ?? undefined)} />
        <Stat label="Our sales" value={fmtInt(totals.ownSales)} />
        <Stat label="Cost per sale" value={mixed ? '—' : fmtCostPerSale(totals.spend, totals.ownSales, currency ?? undefined)} />
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60">
                {columns.map((h) => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-4 py-3 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {rows.map(({ source, data, error, isLoading }) => {
                const Icon = source.icon;
                const share = data && totals.spend && !mixed ? Math.round((data.spend / totals.spend) * 100) : null;
                return (
                  <tr key={source.key} className="group hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link href={source.href} className="inline-flex items-center gap-2.5 font-medium text-gray-900">
                        <Icon size={16} className="text-gray-500" />
                        {source.name}
                      </Link>
                    </td>
                    {!data ? (
                      <td colSpan={5} className="px-4 py-3 text-gray-400">
                        {isLoading ? 'Loading…' : error?.message || 'Could not load'}
                      </td>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-gray-900 whitespace-nowrap">{fmtMoney(data.spend, data.currency)}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {share == null ? (
                            <span className="text-gray-400">—</span>
                          ) : (
                            <span className="inline-flex items-center gap-2 text-gray-600">
                              <span className="w-16 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                                <span className="block h-full bg-primary-600 rounded-full" style={{ width: `${share}%` }} />
                              </span>
                              {share}%
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtInt(data.platformSales)}</td>
                        <td className="px-4 py-3 text-gray-900 whitespace-nowrap">{fmtInt(data.ownSales)}</td>
                        <td className="px-4 py-3 text-gray-900 whitespace-nowrap">
                          {data.ownSales == null ? '—' : fmtCostPerSale(data.spend, data.ownSales, data.currency)}
                        </td>
                      </>
                    )}
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={source.href}
                        aria-label={`Open ${source.name}`}
                        className="inline-flex text-gray-300 opacity-0 group-hover:opacity-100 hover:text-gray-700 transition"
                      >
                        <ArrowUpRight size={16} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-gray-100 bg-gray-50/60 text-gray-700">
                <td className="px-4 py-3">Total</td>
                <td className="px-4 py-3 whitespace-nowrap">{mixed ? '—' : fmtMoney(totals.spend, currency ?? undefined)}</td>
                <td className="px-4 py-3" />
                <td className="px-4 py-3 whitespace-nowrap">{fmtInt(totals.platformSales)}</td>
                <td className="px-4 py-3 whitespace-nowrap">{fmtInt(totals.ownSales)}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {mixed ? '—' : fmtCostPerSale(totals.spend, totals.ownSales, currency ?? undefined)}
                </td>
                <td className="px-4 py-3" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <p className="text-xs text-gray-500">
        Platform says is what each platform credits to its own ads. {ownSalesNote} Cost per sale uses our sales.
        {mixed && ' The platforms bill in different currencies, so totals are not added up.'}
      </p>
    </div>
  );
}
