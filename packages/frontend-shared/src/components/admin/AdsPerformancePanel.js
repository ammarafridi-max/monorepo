'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import AdsDateRangeMenu from './AdsDateRangeMenu';
import { AdsDailyCharts } from './AdsStatsMenu';
import { costPerSale } from './adsMetrics';
import { fmtInt, fmtMoneyCompact as fmtMoney } from './format';

const statLabel = 'text-[11px] font-bold text-gray-400 uppercase tracking-wide';
const EMPTY_TOTALS = { spent: 0, results: 0, clicks: 0, impressions: 0, ownSales: 0 };

function Stat({ label, value, sub }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 min-w-0">
      <p className={statLabel}>{label}</p>
      <p className="text-2xl font-extrabold text-gray-900 mt-1 truncate">{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-0.5 truncate">{sub}</p>}
    </div>
  );
}

const count = (value) => fmtInt(Math.round(value));
const costPer = (spent, n, currency) => {
  const cost = costPerSale(spent, n);
  return cost == null ? '—' : fmtMoney(cost, currency);
};
const clickRate = (t) => (t.impressions ? `${((t.clicks / t.impressions) * 100).toFixed(2)}%` : '—');

export default function AdsPerformancePanel({
  queryKey,
  loadPerformance,
  range,
  onRangeChange,
  title,
  itemId,
  level,
  rows,
  rowLabel,
  onSelectRow,
}) {
  const { data, error, isFetching } = useQuery({
    queryKey: [...queryKey, range.from, range.to],
    queryFn: () => loadPerformance({ from: range.from, to: range.to }),
    placeholderData: keepPreviousData,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-gray-900 truncate">{title}</h3>
        <p className="text-xs text-gray-500 mt-0.5">{range.label}</p>
      </div>
      <AdsDateRangeMenu range={range} onChange={onRangeChange} />
    </div>
  );

  if (!itemId && level !== 'campaign') {
    return (
      <>
        {header}
        <p className="text-sm text-gray-500">No numbers yet. Save it first and they will show here once it runs.</p>
      </>
    );
  }

  if (!data) {
    return (
      <>
        {header}
        <p className="py-10 text-center text-sm text-gray-500">{error ? error.message : 'Loading…'}</p>
      </>
    );
  }

  const { currency, resultLabel } = data;
  const lookup = (id) => (level === 'campaign' ? data.campaign : level === 'group' ? data.groups[id] : data.ads[id]) ?? EMPTY_TOTALS;
  const totals = lookup(itemId);
  const childTotals = (row) => (level === 'campaign' ? data.groups[row.id] : data.ads[row.id]) ?? EMPTY_TOTALS;

  return (
    <div className={`flex flex-col gap-5 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
      {header}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Stat label="Spent" value={fmtMoney(totals.spent, currency)} sub={`${fmtInt(totals.clicks)} clicks, ${clickRate(totals)} click rate`} />
        <Stat label={resultLabel} value={count(totals.results)} sub={`${costPer(totals.spent, totals.results, currency)} each`} />
        <Stat
          label="Our sales"
          value={totals.ownSales == null ? '—' : count(totals.ownSales)}
          sub={totals.ownSales == null ? 'Counted on the campaign only' : `${costPer(totals.spent, totals.ownSales, currency)} each`}
        />
        <Stat label="Shown" value={fmtInt(totals.impressions)} sub="Times the ads appeared" />
      </div>

      {totals.daily?.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 md:p-5 space-y-5">
          <AdsDailyCharts
            daily={totals.daily}
            currency={currency}
            platformLabel={resultLabel}
            ownLabel="Our sales"
            salesTitle={`${resultLabel} per day`}
          />
        </div>
      )}

      {rows?.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60">
                  {[rowLabel, 'Spent', resultLabel, `Cost / ${resultLabel.toLowerCase().replace(/s$/, '')}`, 'Clicks', 'Our sales'].map((h) => (
                    <th key={h} className="text-left text-xs font-medium text-gray-500 px-4 py-3 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {rows.map((row) => {
                  const t = childTotals(row);
                  return (
                    <tr key={row.key} className="hover:bg-gray-50/60 transition-colors">
                      <td className="px-4 py-3 max-w-[260px]">
                        <button type="button" onClick={() => onSelectRow(row)} className="font-medium text-gray-900 hover:text-primary-700 truncate max-w-full text-left">
                          {row.name}
                        </button>
                      </td>
                      {row.id ? (
                        <>
                          <td className="px-4 py-3 text-gray-900 whitespace-nowrap">{fmtMoney(t.spent, currency)}</td>
                          <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{count(t.results)}</td>
                          <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{costPer(t.spent, t.results, currency)}</td>
                          <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtInt(t.clicks)}</td>
                          <td className="px-4 py-3 text-gray-900 whitespace-nowrap">{t.ownSales == null ? '—' : count(t.ownSales)}</td>
                        </>
                      ) : (
                        <td colSpan={5} className="px-4 py-3 text-gray-400">
                          Not saved yet
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
