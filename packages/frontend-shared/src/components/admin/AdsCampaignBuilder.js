'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Plus, Search, X } from 'lucide-react';
import { inputFieldCls } from './formClasses';
import AdsKeywordEditor from './AdsKeywordEditor';
import AdsAdEditor, { adContentProblem, emptyAdContent } from './AdsAdEditor';

const MONTH_DAYS = 30.4;

let nextKey = 1;
const key = () => `n${nextKey++}`;

function newAd(number, adDefaults) {
  return { key: key(), name: `Ad ${number}`, ...emptyAdContent(adDefaults) };
}

function newGroup(number, adNumber, adDefaults) {
  return { key: key(), name: `Ad group ${number}`, keywords: [], ads: [newAd(adNumber, adDefaults)] };
}

function TreeRow({ depth, label, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{ paddingLeft: 12 + depth * 20 }}
      className={`w-full min-h-[38px] py-2 pr-2.5 rounded-lg text-left text-[13.5px] truncate transition-colors ${
        selected
          ? 'bg-primary-50 text-primary-700 font-semibold'
          : 'text-gray-700 hover:bg-gray-50'
      }`}
    >
      {label}
    </button>
  );
}

function SearchPicker({ id, label, placeholder, options, value, onChange }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const results = needle ? options.filter((o) => o.toLowerCase().includes(needle)) : [];

  const toggle = (option) => {
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);
    setQuery('');
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-semibold text-gray-700">
        {label}
      </label>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((v) => (
            <span
              key={v}
              className="inline-flex items-center gap-1 h-[30px] pl-2.5 pr-1 rounded-full bg-primary-50 text-primary-700 text-[13px] font-semibold"
            >
              {v}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x !== v))}
                aria-label={`Remove ${v}`}
                className="w-[22px] h-[22px] rounded-full flex items-center justify-center hover:bg-primary-100"
              >
                <X size={12} strokeWidth={2.5} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          id={id}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setQuery('');
            if (e.key === 'Enter') {
              e.preventDefault();
              if (results[0]) toggle(results[0]);
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className={`${inputFieldCls} h-11 pl-9`}
        />
      </div>
      {needle && (
        <div className="max-h-52 overflow-y-auto p-1.5 rounded-xl border border-gray-200 bg-white shadow-lg shadow-gray-900/5">
          {results.length === 0 ? (
            <p className="px-3 py-2 text-[13px] text-gray-500">No match</p>
          ) : (
            results.map((option) => {
              const on = value.includes(option);
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => toggle(option)}
                  className={`w-full h-[38px] px-3 rounded-lg flex items-center gap-2.5 text-left text-[13.5px] hover:bg-gray-50 ${
                    on ? 'font-semibold text-gray-900' : 'text-gray-800'
                  }`}
                >
                  <span
                    className={`w-[18px] h-[18px] rounded-[5px] flex items-center justify-center shrink-0 ${
                      on ? 'bg-primary-700 text-white' : 'border border-gray-300 bg-white'
                    }`}
                  >
                    {on && <Check size={12} strokeWidth={3} />}
                  </span>
                  {option}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function NameField({ id, label, value, onChange, note }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-gray-700">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputFieldCls} h-11`}
      />
      {note && <p className="text-xs text-gray-500">{note}</p>}
    </div>
  );
}

export default function AdsCampaignBuilder({
  backHref,
  backLabel,
  options,
  defaults = {},
  currency,
  onCreate,
  onGenerate,
}) {
  const uid = useId();
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [objective, setObjective] = useState(options.objectives[0]?.value);
  const [countries, setCountries] = useState(defaults.countries ?? []);
  const [languages, setLanguages] = useState(defaults.languages ?? []);
  const [groups, setGroups] = useState(() => [newGroup(1, 1, defaults.ad)]);
  const [selected, setSelected] = useState({ type: 'campaign' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const adCount = useMemo(() => groups.reduce((n, g) => n + g.ads.length, 0), [groups]);
  const monthly = Math.round((Number(budget) || 0) * MONTH_DAYS);

  const selectedGroupIndex = () => {
    if (selected.type === 'campaign') return groups.length - 1;
    const index = groups.findIndex((g) => g.key === selected.groupKey);
    return index === -1 ? groups.length - 1 : index;
  };

  const addGroup = () => {
    const group = { key: key(), name: `Ad group ${groups.length + 1}`, keywords: [], ads: [] };
    setGroups([...groups, group]);
    setSelected({ type: 'group', groupKey: group.key });
  };

  const addAd = () => {
    if (groups.length === 0) {
      const group = newGroup(1, adCount + 1, defaults.ad);
      setGroups([group]);
      setSelected({ type: 'ad', groupKey: group.key, adKey: group.ads[0].key });
      return;
    }
    const index = selectedGroupIndex();
    const ad = newAd(adCount + 1, defaults.ad);
    setGroups(groups.map((g, i) => (i === index ? { ...g, ads: [...g.ads, ad] } : g)));
    setSelected({ type: 'ad', groupKey: groups[index].key, adKey: ad.key });
  };

  const updateGroup = (groupKey, changes) =>
    setGroups(groups.map((g) => (g.key === groupKey ? { ...g, ...changes } : g)));

  const updateAd = (groupKey, adKey, change) =>
    setGroups((current) =>
      current.map((g) =>
        g.key === groupKey
          ? { ...g, ads: g.ads.map((a) => (a.key === adKey ? (typeof change === 'function' ? change(a) : { ...a, ...change }) : a)) }
          : g
      )
    );

  const selectedGroup = groups.find((g) => g.key === selected.groupKey);
  const selectedAd = selectedGroup?.ads.find((a) => a.key === selected.adKey);

  const create = async () => {
    const problem =
      name.trim().length < 3
        ? 'Give the campaign a name of at least 3 characters.'
        : !(Number(budget) > 0)
          ? 'Set a budget per day.'
          : countries.length === 0
            ? 'Pick at least one country.'
            : languages.length === 0
              ? 'Pick at least one language.'
              : '';
    if (problem) {
      setError(problem);
      setSelected({ type: 'campaign' });
      return;
    }
    for (const g of groups) {
      for (const a of g.ads) {
        const adProblem = adContentProblem(a);
        if (adProblem) {
          setError(`${a.name || 'An ad'}: ${adProblem}`);
          setSelected({ type: 'ad', groupKey: g.key, adKey: a.key });
          return;
        }
      }
    }
    setError('');
    setSaving(true);
    try {
      await onCreate?.({
        name: name.trim(),
        dailyBudget: Number(budget),
        objective,
        countries,
        languages,
        adGroups: groups.map((g) => ({ name: g.name.trim(), keywords: g.keywords, ads: g.ads.map(({ key: _key, name: adName, ...content }) => ({
            name: adName.trim(),
            ...content,
            headlines: content.headlines.map((h) => h.trim()).filter(Boolean),
            descriptions: content.descriptions.map((d) => d.trim()).filter(Boolean),
            sitelinks: content.sitelinks.filter((s) => s.text.trim()),
          })),
        })),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Link
        href={backHref}
        className="self-start inline-flex items-center gap-1.5 text-[13px] font-medium text-gray-500 hover:text-gray-900 transition"
      >
        <ArrowLeft size={15} />
        {backLabel}
      </Link>

      <div className="flex flex-col md:flex-row rounded-2xl border border-gray-200 bg-white overflow-hidden">
        <aside className="md:w-64 shrink-0 p-3 md:py-4 border-b md:border-b-0 md:border-r border-gray-200 flex flex-col gap-3.5">
          <div className="flex flex-col gap-0.5">
            <TreeRow
              depth={0}
              label={name.trim() || 'New campaign'}
              selected={selected.type === 'campaign'}
              onSelect={() => setSelected({ type: 'campaign' })}
            />
            {groups.map((g) => (
              <div key={g.key} className="flex flex-col gap-0.5">
                <TreeRow
                  depth={1}
                  label={g.name || 'Untitled ad group'}
                  selected={selected.type === 'group' && selected.groupKey === g.key}
                  onSelect={() => setSelected({ type: 'group', groupKey: g.key })}
                />
                {g.ads.map((a) => (
                  <TreeRow
                    key={a.key}
                    depth={2}
                    label={a.name || 'Untitled ad'}
                    selected={selected.type === 'ad' && selected.adKey === a.key}
                    onSelect={() => setSelected({ type: 'ad', groupKey: g.key, adKey: a.key })}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            {[
              ['Ad group', addGroup],
              ['Ad', addAd],
            ].map(([label, onClick]) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                className="flex-1 h-[38px] inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-primary-200 text-primary-700 text-[13px] font-semibold hover:bg-primary-50 transition-colors"
              >
                <Plus size={14} />
                {label}
              </button>
            ))}
          </div>
        </aside>

        <div className="flex-1 min-w-0 p-5 md:p-8 flex flex-col gap-6">
          {selected.type === 'campaign' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <NameField
                  id={`${uid}-name`}
                  label="Campaign name"
                  value={name}
                  onChange={setName}
                  note="Only you see this."
                />
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={`${uid}-budget`} className="text-[13px] font-semibold text-gray-700">
                    Budget per day
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-gray-500 pointer-events-none">
                      {currency}
                    </span>
                    <input
                      id={`${uid}-budget`}
                      inputMode="numeric"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value.replace(/[^0-9]/g, ''))}
                      className={`${inputFieldCls} h-11 pl-14`}
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    {monthly > 0 ? `About ${currency} ${monthly.toLocaleString('en-US')} a month` : 'What you are happy to spend on an average day.'}
                  </p>
                </div>
              </div>

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-[13px] font-semibold text-gray-700">Objective</legend>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {options.objectives.map((o) => {
                    const on = o.value === objective;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setObjective(o.value)}
                        className={`flex flex-col gap-1 p-3.5 rounded-xl text-left transition-colors ${
                          on
                            ? 'border-[1.5px] border-primary-700 bg-primary-50'
                            : 'border border-gray-200 bg-white hover:border-gray-300'
                        }`}
                      >
                        <span className="text-sm font-semibold text-gray-900">{o.label}</span>
                        <span className="text-xs leading-snug text-gray-500">{o.body}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
                <SearchPicker
                  id={`${uid}-countries`}
                  label="Countries"
                  placeholder="Type a country"
                  options={options.countries}
                  value={countries}
                  onChange={setCountries}
                />
                <SearchPicker
                  id={`${uid}-languages`}
                  label="Languages"
                  placeholder="Type a language"
                  options={options.languages}
                  value={languages}
                  onChange={setLanguages}
                />
              </div>
            </>
          )}

          {selected.type === 'group' && selectedGroup && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <NameField
                  id={`${uid}-group`}
                  label="Ad group name"
                  value={selectedGroup.name}
                  onChange={(v) => updateGroup(selectedGroup.key, { name: v })}
                />
              </div>
              <AdsKeywordEditor
                id={`${uid}-keywords`}
                keywords={selectedGroup.keywords}
                onChange={(keywords) => updateGroup(selectedGroup.key, { keywords })}
              />
            </>
          )}

          {selected.type === 'ad' && selectedGroup && selectedAd && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <NameField
                  id={`${uid}-ad`}
                  label="Ad name"
                  value={selectedAd.name}
                  onChange={(v) => updateAd(selectedGroup.key, selectedAd.key, { name: v })}
                  note="Only you see this."
                />
              </div>
              <AdsAdEditor
                key={selectedAd.key}
                idPrefix={`${uid}-${selectedAd.key}`}
                ad={selectedAd}
                onChange={(change) => updateAd(selectedGroup.key, selectedAd.key, change)}
                onGenerate={onGenerate}
              />
            </>
          )}

          <div className="mt-auto pt-5 border-t border-gray-100 flex flex-wrap items-center justify-end gap-3.5">
            {error ? (
              <p className="text-xs font-medium text-red-600">{error}</p>
            ) : (
              <p className="text-xs text-gray-500">It starts paused, so you can check it first.</p>
            )}
            <button
              type="button"
              onClick={create}
              disabled={saving}
              className="h-11 px-5 rounded-full bg-primary-700 hover:bg-primary-800 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {saving ? 'Creating…' : 'Create campaign'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
