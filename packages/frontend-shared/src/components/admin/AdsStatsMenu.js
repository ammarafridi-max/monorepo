'use client';

import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { BarChart3 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Sheet } from './ModalShell';
import { costPerSale, summariseAds } from './adsMetrics';
import { fmtInt, fmtMoneyCompact as fmtMoney } from './format';

const OWN_COLOR = 'var(--color-primary-700)';
const PLATFORM_COLOR = 'var(--color-primary-200)';

const dayLabel = (d) => format(parseISO(d), 'd MMM');

const tooltipStyle = { borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 12 };

function Card({ label, value }) {
  return (
    <div className="bg-gray-50 rounded-xl p-3">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-lg font-semibold text-gray-900">{value}</p>
    </div>
  );
}

function DailyChart({ title, legend, daily, children }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-gray-700">{title}</p>
        {legend}
      </div>
      <div className="h-40 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={daily} margin={{ left: -16, right: 0, top: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#f3f4f6" />
            <XAxis dataKey="date" tickFormatter={dayLabel} tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} allowDecimals={false} />
            {children}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function LegendDot({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
      <span className="w-2 h-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

export function AdsDailyCharts({ daily, currency, platformLabel, salesTitle = 'Sales per day', ownLabel = 'Our records' }) {
  const showOwn = daily.some((d) => d.ownSales != null);
  return (
    <>
      <DailyChart title="Spend per day" daily={daily}>
        <Tooltip cursor={{ fill: '#f9fafb' }} contentStyle={tooltipStyle} labelFormatter={dayLabel} formatter={(v) => [fmtMoney(v, currency), 'Spent']} />
        <Bar dataKey="spend" fill={OWN_COLOR} radius={[3, 3, 0, 0]} maxBarSize={24} />
      </DailyChart>

      <DailyChart
        title={salesTitle}
        daily={daily}
        legend={
          <div className="flex items-center gap-3">
            {showOwn && <LegendDot color={OWN_COLOR} label={ownLabel} />}
            <LegendDot color={PLATFORM_COLOR} label={platformLabel} />
          </div>
        }
      >
        <Tooltip cursor={{ fill: '#f9fafb' }} contentStyle={tooltipStyle} labelFormatter={dayLabel} />
        {showOwn && <Bar dataKey="ownSales" name={ownLabel} fill={OWN_COLOR} radius={[3, 3, 0, 0]} maxBarSize={12} />}
        <Bar dataKey="platformSales" name={platformLabel} fill={PLATFORM_COLOR} radius={[3, 3, 0, 0]} maxBarSize={12} />
      </DailyChart>
    </>
  );
}

export function AdsStatsModal({ title = 'Stats', daily, currency, rangeLabel, platformName, onClose }) {
  const totals = summariseAds(daily);
  const cps = costPerSale(totals.spend, totals.ownSales);
  const platformLabel = `${platformName} says`;

  return (
    <Sheet size="xl" title={title} titleExtra={<span className="text-sm text-gray-500">{rangeLabel}</span>} spacing="space-y-5" onClose={onClose}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card label="Spent" value={fmtMoney(totals.spend, currency)} />
        <Card label="Sales, our records" value={fmtInt(totals.ownSales)} />
        <Card label={`Sales, ${platformLabel}`} value={fmtInt(totals.platformSales)} />
        <Card label="Cost per sale" value={cps != null ? fmtMoney(cps, currency) : '—'} />
      </div>

      <AdsDailyCharts daily={daily} currency={currency} platformLabel={platformLabel} />
    </Sheet>
  );
}

export default function AdsStatsMenu(props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Stats"
        aria-expanded={open}
        className={`p-2 rounded-xl transition ${open ? 'bg-gray-100 text-gray-900' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'}`}
      >
        <BarChart3 size={18} />
      </button>
      {open && <AdsStatsModal {...props} onClose={() => setOpen(false)} />}
    </>
  );
}
