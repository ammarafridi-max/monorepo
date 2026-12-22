'use client';

import { useState } from 'react';
import { Sheet } from './ModalShell';
import { Field } from './OpenAIAdsParts';
import { ToggleChips } from './AdsCampaignParts';
import { inputFieldCls as inputCls } from './formClasses';

const BIDDING_OPTIONS = [
  { value: 'volume', label: 'Most sales for the budget', hint: 'Meta spends the budget to get as many sales as it can.' },
  { value: 'cost_cap', label: 'Aim for a cost per sale', hint: 'Meta tries to keep the average cost per sale near your target.' },
];

const PLACEMENT_OPTIONS = [
  { value: 'automatic', label: 'Automatic', hint: 'Meta picks where the ad shows across Facebook, Instagram and its partners.' },
  { value: 'feeds', label: 'Facebook and Instagram feeds only', hint: 'Only in the main feeds. Usually costs more per sale.' },
];

const AGES = [18, 21, 25, 30, 35, 40, 45, 50, 55, 60, 65];

export default function MetaCampaignSettingsModal({ campaign, options, currency, onSave, onClose }) {
  const [conversionGoal, setConversionGoal] = useState(campaign.conversionGoal);
  const [countries, setCountries] = useState(campaign.countries);
  const [ageMin, setAgeMin] = useState(campaign.ageMin);
  const [ageMax, setAgeMax] = useState(campaign.ageMax);
  const [dailyBudget, setDailyBudget] = useState(String(campaign.dailyBudget));
  const [bidding, setBidding] = useState(campaign.bidding);
  const [targetCps, setTargetCps] = useState(campaign.targetCps != null ? String(campaign.targetCps) : '');
  const [placements, setPlacements] = useState(campaign.placements);
  const [endDate, setEndDate] = useState(campaign.endDate ?? '');

  const budget = Number(dailyBudget);
  const target = Number(targetCps);
  const problem = !countries.length
    ? 'Pick at least one country'
    : ageMin > ageMax
      ? 'The youngest age cannot be above the oldest'
      : !(budget > 0)
        ? 'Set a daily budget'
        : bidding === 'cost_cap' && !(target > 0)
          ? 'Set a target cost per sale'
          : null;

  function save() {
    onSave({
      conversionGoal,
      countries,
      ageMin,
      ageMax,
      dailyBudget: budget,
      bidding,
      targetCps: bidding === 'cost_cap' ? target : null,
      placements,
      endDate: endDate || null,
    });
    onClose();
  }

  return (
    <Sheet title={`${campaign.name} settings`} onClose={onClose}>
      <div className="space-y-4">
        {options.goalLocked ? (
          <Field label="Goal" hint="Meta does not let a running campaign change its goal.">
            <p className="text-sm text-gray-900">{options.conversionGoals.find((g) => g.value === conversionGoal)?.label ?? '—'}</p>
          </Field>
        ) : (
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
        <Field label="Age">
          <div className="flex items-center gap-2">
            <select aria-label="Youngest age" className={inputCls} value={ageMin} onChange={(e) => setAgeMin(Number(e.target.value))}>
              {AGES.map((age) => (
                <option key={age} value={age}>{age}</option>
              ))}
            </select>
            <span className="text-sm text-gray-400">to</span>
            <select aria-label="Oldest age" className={inputCls} value={ageMax} onChange={(e) => setAgeMax(Number(e.target.value))}>
              {AGES.map((age) => (
                <option key={age} value={age}>{age === 65 ? '65+' : age}</option>
              ))}
            </select>
          </div>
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
        {bidding === 'cost_cap' && (
          <Field label={`Target cost per sale (${currency})`}>
            <input type="number" min="1" className={inputCls} value={targetCps} onChange={(e) => setTargetCps(e.target.value)} />
          </Field>
        )}
        <Field label="Where it shows" hint={PLACEMENT_OPTIONS.find((o) => o.value === placements)?.hint}>
          <select className={inputCls} value={placements} onChange={(e) => setPlacements(e.target.value)}>
            {PLACEMENT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>
        <Field label="End date" hint="Leave empty to keep it running.">
          <input type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </Field>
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
