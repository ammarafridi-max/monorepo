'use client';

import { useState } from 'react';
import AdminFab from './AdminFab';
import AdsDateRangeMenu, { presetRange } from './AdsDateRangeMenu';
import AdsStatsMenu, { AdsStatsModal } from './AdsStatsMenu';
import { costPerSale, summariseAds } from './adsMetrics';
import { CampaignNameCell, CampaignStatusSelect, DeleteCampaignButton } from './AdsCampaignParts';
import { fmtInt, fmtMoneyCompact as fmtMoney } from './format';

function fmtCostPerSale(spend, sales, currency) {
  const value = costPerSale(spend, sales);
  return value != null ? fmtMoney(value, currency) : '—';
}

function sumDaily(days, campaigns) {
  const byDate = new Map(days.map((d) => [d.date, { date: d.date, spend: 0, platformSales: 0, ownSales: 0 }]));
  for (const campaign of campaigns) {
    for (const day of campaign.daily) {
      const sum = byDate.get(day.date);
      if (!sum) continue;
      sum.spend += day.spend;
      sum.platformSales += day.platformSales;
      sum.ownSales += day.ownSales;
    }
  }
  return [...byDate.values()];
}

export default function AdsOverview({
  title,
  platformName,
  placesName,
  reportsName,
  icon: Icon,
  settingsModal: SettingsModal,
  loadOverview,
  basePath,
  ownSalesNote = 'Our sales come from our own records.',
}) {
  const columns = ['Campaign', 'Status', 'Goal', 'Budget / day', 'Spent', `${platformName} says`, 'Our sales', 'Cost / sale', ''];
  const [range, setRange] = useState(() => presetRange('7'));
  const [edits, setEdits] = useState({});
  const [settingsFor, setSettingsFor] = useState(null);
  const [statsFor, setStatsFor] = useState(null);
  const overview = loadOverview({ from: range.from, to: range.to });
  const { currency, settingsOptions } = overview;
  const campaigns = overview.campaigns.map((c) => ({ ...c, ...edits[c.id] })).filter((c) => !c.deleted);
  const daily = sumDaily(overview.daily, campaigns);
  const goalLabel = (value) => settingsOptions.conversionGoals.find((g) => g.value === value)?.short ?? '—';
  const settingsCampaign = campaigns.find((c) => c.id === settingsFor);
  const statsCampaign = campaigns.find((c) => c.id === statsFor);

  function updateCampaign(id, changes) {
    setEdits((prev) => ({ ...prev, [id]: { ...prev[id], ...changes } }));
  }
  const totals = summariseAds(campaigns);

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">{title}</h2>
          <p className="text-sm text-gray-500 mt-0.5">{range.label}</p>
        </div>
        <div className="flex items-center gap-1">
          <AdsStatsMenu daily={daily} currency={currency} rangeLabel={range.label} platformName={platformName} />
          <AdsDateRangeMenu range={range} onChange={setRange} />
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        {campaigns.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center gap-2">
            <Icon size={22} className="text-gray-300" />
            <p className="text-sm text-gray-500">No campaigns in this period</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[1000px]">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60">
                  {columns.map((h) => (
                    <th key={h} className="text-left text-xs font-medium text-gray-500 px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {campaigns.map((c) => (
                  <tr key={c.id} className="group hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-3">
                      <CampaignNameCell
                        key={c.name}
                        name={c.name}
                        onRename={(name) => updateCampaign(c.id, { name })}
                        onSettings={() => setSettingsFor(c.id)}
                        onStats={() => setStatsFor(c.id)}
                      />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <CampaignStatusSelect
                        name={c.name}
                        status={c.status}
                        dailyBudget={c.dailyBudget}
                        currency={currency}
                        placesName={placesName}
                        onChange={(status) => updateCampaign(c.id, { status })}
                      />
                    </td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{goalLabel(c.conversionGoal)}</td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtMoney(c.dailyBudget, currency)}</td>
                    <td className="px-4 py-3 text-gray-900 whitespace-nowrap">{fmtMoney(c.spend, currency)}</td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtInt(c.platformSales)}</td>
                    <td className="px-4 py-3 text-gray-900 whitespace-nowrap">{fmtInt(c.ownSales)}</td>
                    <td className="px-4 py-3 text-gray-900 whitespace-nowrap">{fmtCostPerSale(c.spend, c.ownSales, currency)}</td>
                    <td className="px-4 py-3 text-right">
                      <DeleteCampaignButton
                        name={c.name}
                        placesName={placesName}
                        reportsName={reportsName}
                        onDelete={() => updateCampaign(c.id, { deleted: true })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-gray-100 bg-gray-50/60 text-gray-700">
                  <td className="px-4 py-3" colSpan={4}>Total</td>
                  <td className="px-4 py-3 whitespace-nowrap">{fmtMoney(totals.spend, currency)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{fmtInt(totals.platformSales)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{fmtInt(totals.ownSales)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{fmtCostPerSale(totals.spend, totals.ownSales, currency)}</td>
                  <td className="px-4 py-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-gray-500">
        {platformName} says is what {platformName} credits to your ads. {ownSalesNote} Cost per sale uses our sales.
        {overview.isSample && ' Sample numbers.'}
      </p>

      <AdminFab href={`${basePath}/new`} label="Create a new ad campaign" />

      {statsCampaign && (
        <AdsStatsModal
          title={statsCampaign.name}
          daily={statsCampaign.daily}
          currency={currency}
          rangeLabel={range.label}
          platformName={platformName}
          onClose={() => setStatsFor(null)}
        />
      )}

      {settingsCampaign && (
        <SettingsModal
          campaign={settingsCampaign}
          options={settingsOptions}
          currency={currency}
          onSave={(changes) => updateCampaign(settingsCampaign.id, changes)}
          onClose={() => setSettingsFor(null)}
        />
      )}
    </div>
  );
}
