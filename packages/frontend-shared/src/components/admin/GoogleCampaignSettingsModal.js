'use client';

import { useState } from 'react';
import { Sheet } from './ModalShell';
import { Field } from './OpenAIAdsParts';
import { ToggleChips } from './AdsCampaignParts';
import { inputFieldCls as inputCls } from './formClasses';

const BIDDING_OPTIONS = [
  { value: 'conversions', label: 'Most sales for the budget', hint: 'Google bids to win as many sales as it can.' },
  { value: 'target_cps', label: 'Aim for a cost per sale', hint: 'Google bids to keep each sale near your target.' },
  { value: 'clicks', label: 'Most clicks', hint: 'Google bids for visits, not sales.' },
];

export default function GoogleCampaignSettingsModal({ campaign, options, currency, onSave, onClose }) {
  const [conversionGoal, setConversionGoal] = useState(campaign.conversionGoal);
  const [countries, setCountries] = useState(campaign.countries);
  const [languages, setLanguages] = useState(campaign.languages);
  const [dailyBudget, setDailyBudget] = useState(String(campaign.dailyBudget));
  const [bidding, setBidding] = useState(campaign.bidding);
  const [targetCps, setTargetCps] = useState(campaign.targetCps != null ? String(campaign.targetCps) : '');
  const [searchPartners, setSearchPartners] = useState(campaign.searchPartners);
  const [endDate, setEndDate] = useState(campaign.endDate ?? '');

  const budget = Number(dailyBudget);
  const target = Number(targetCps);
  const problem = !countries.length
    ? 'Pick at least one country'
    : !languages.length
      ? 'Pick at least one language'
      : !(budget > 0)
        ? 'Set a daily budget'
        : bidding === 'target_cps' && !(target > 0)
          ? 'Set a target cost per sale'
          : null;

  function save() {
    onSave({
      conversionGoal,
      countries,
      languages,
      dailyBudget: budget,
      bidding,
      targetCps: bidding === 'target_cps' ? target : null,
      searchPartners,
      endDate: endDate || null,
    });
    onClose();
  }

  return (
    <Sheet title={`${campaign.name} settings`} onClose={onClose}>
      <div className="space-y-4">
        {!options.goalLocked && (
          <Field label="Count a sale when">
            <select className={inputCls} value={conversionGoal} onChange={(e) => setConversionGoal(e.target.value)}>
              {options.conversionGoals.map((g) => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Countries">
          <ToggleChips options={options.countries} value={countries} onChange={setCountries} />
        </Field>
        <Field label="Languages">
          <ToggleChips options={options.languages} value={languages} onChange={setLanguages} />
        </Field>
        <Field label={`Daily budget (${currency})`}>
          <input type="number" min="1" className={inputCls} value={dailyBudget} onChange={(e) => setDailyBudget(e.target.value)} />
        </Field>
        <Field label="Bidding" hint={BIDDING_OPTIONS.find((o) => o.value === bidding)?.hint}>
          <select className={inputCls} value={bidding} onChange={(e) => setBidding(e.target.value)}>
            {BIDDING_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>
        {bidding === 'target_cps' && (
          <Field label={`Target cost per sale (${currency})`}>
            <input type="number" min="1" className={inputCls} value={targetCps} onChange={(e) => setTargetCps(e.target.value)} />
          </Field>
        )}
        <Field label="End date" hint="Leave empty to keep it running.">
          <input type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </Field>
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={searchPartners}
            onChange={(e) => setSearchPartners(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-primary-700"
          />
          <span>
            <span className="block text-sm text-gray-900">Show on Google search partners</span>
            <span className="block text-xs text-gray-400">Other sites that use Google search. More reach, usually lower quality.</span>
          </span>
        </label>
        {problem && <p className="text-sm text-gray-500">{problem}</p>}
        <button
          type="button"
          onClick={save}
          disabled={Boolean(problem)}
          className="w-full py-2.5 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-xl transition disabled:opacity-50"
        >
          Save
        </button>
      </div>
    </Sheet>
  );
}
