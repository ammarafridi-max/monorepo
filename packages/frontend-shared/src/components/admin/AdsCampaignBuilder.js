"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { inputFieldCls } from "./formClasses";
import { SearchPicker, labelCls } from "./AdsFormParts";

const MONTH_DAYS = 30.4;

let nextKey = 1;
const key = () => `n${nextKey++}`;

function TreeRow({ depth, label, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{ paddingLeft: 12 + depth * 20 }}
      className={`w-full min-h-[38px] py-2 pr-2.5 rounded-lg text-left text-[13.5px] truncate transition-colors ${
        selected
          ? "bg-primary-50 text-primary-700 font-semibold"
          : "text-gray-700 hover:bg-gray-50"
      }`}
    >
      {label}
    </button>
  );
}

function NameField({ id, label, value, onChange, note }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={labelCls}>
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
  platform,
  backHref,
  backLabel,
  options,
  defaults = {},
  currency,
  onCreate,
  onGenerate,
}) {
  const uid = useId();
  const [name, setName] = useState("");
  const [budget, setBudget] = useState("");
  const [objective, setObjective] = useState(options.objectives[0]?.value);
  const [countries, setCountries] = useState(defaults.countries ?? []);
  const [languages, setLanguages] = useState(defaults.languages ?? []);
  const groupWord = platform.groupLabel.toLowerCase();
  const newAd = (number) => ({
    key: key(),
    name: `Ad ${number}`,
    ...platform.newAdContent(defaults.ad),
  });
  const newGroup = (number, ads) => ({
    key: key(),
    name: `${platform.groupLabel} ${number}`,
    ...platform.newGroupContent(defaults.group),
    ads,
  });
  const [groups, setGroups] = useState(() => [newGroup(1, [newAd(1)])]);
  const [selected, setSelected] = useState({ type: "campaign" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const adCount = useMemo(
    () => groups.reduce((n, g) => n + g.ads.length, 0),
    [groups],
  );
  const monthly = Math.round((Number(budget) || 0) * MONTH_DAYS);

  const selectedGroupIndex = () => {
    if (selected.type === "campaign") return groups.length - 1;
    const index = groups.findIndex((g) => g.key === selected.groupKey);
    return index === -1 ? groups.length - 1 : index;
  };

  const addGroup = () => {
    const group = newGroup(groups.length + 1, []);
    setGroups([...groups, group]);
    setSelected({ type: "group", groupKey: group.key });
  };

  const addAd = () => {
    if (groups.length === 0) {
      const group = newGroup(1, [newAd(adCount + 1)]);
      setGroups([group]);
      setSelected({ type: "ad", groupKey: group.key, adKey: group.ads[0].key });
      return;
    }
    const index = selectedGroupIndex();
    const ad = newAd(adCount + 1);
    setGroups(
      groups.map((g, i) => (i === index ? { ...g, ads: [...g.ads, ad] } : g)),
    );
    setSelected({ type: "ad", groupKey: groups[index].key, adKey: ad.key });
  };

  const updateGroup = (groupKey, changes) =>
    setGroups((current) =>
      current.map((g) => (g.key === groupKey ? { ...g, ...changes } : g)),
    );

  const updateAd = (groupKey, adKey, change) =>
    setGroups((current) =>
      current.map((g) =>
        g.key === groupKey
          ? {
              ...g,
              ads: g.ads.map((a) =>
                a.key === adKey
                  ? typeof change === "function"
                    ? change(a)
                    : { ...a, ...change }
                  : a,
              ),
            }
          : g,
      ),
    );

  const selectedGroup = groups.find((g) => g.key === selected.groupKey);
  const selectedAd = selectedGroup?.ads.find((a) => a.key === selected.adKey);

  const create = async () => {
    const problem =
      name.trim().length < 3
        ? "Give the campaign a name of at least 3 characters."
        : !(Number(budget) > 0)
          ? "Set a budget per day."
          : platform.campaignTargeting && countries.length === 0
            ? "Pick at least one country."
            : platform.campaignTargeting && languages.length === 0
              ? "Pick at least one language."
              : "";
    if (problem) {
      setError(problem);
      setSelected({ type: "campaign" });
      return;
    }
    for (const g of groups) {
      const groupProblem = platform.groupProblem(g);
      if (groupProblem) {
        setError(`${g.name || `An ${groupWord}`}: ${groupProblem}`);
        setSelected({ type: "group", groupKey: g.key });
        return;
      }
      for (const a of g.ads) {
        const adProblem = platform.adProblem(a);
        if (adProblem) {
          setError(`${a.name || "An ad"}: ${adProblem}`);
          setSelected({ type: "ad", groupKey: g.key, adKey: a.key });
          return;
        }
      }
    }
    setError("");
    setSaving(true);
    try {
      await onCreate?.({
        name: name.trim(),
        dailyBudget: Number(budget),
        objective,
        ...(platform.campaignTargeting ? { countries, languages } : {}),
        [platform.groupsKey]: groups.map(
          ({ key: _groupKey, name: groupName, ads, ...groupContent }) => ({
            name: groupName.trim(),
            ...groupContent,
            ads: ads.map(({ key: _adKey, name: adName, ...content }) => ({
              name: adName.trim(),
              ...platform.serializeAd(content),
            })),
          }),
        ),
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
              label={name.trim() || "New campaign"}
              selected={selected.type === "campaign"}
              onSelect={() => setSelected({ type: "campaign" })}
            />
            {groups.map((g) => (
              <div key={g.key} className="flex flex-col gap-0.5">
                <TreeRow
                  depth={1}
                  label={g.name || `Untitled ${groupWord}`}
                  selected={
                    selected.type === "group" && selected.groupKey === g.key
                  }
                  onSelect={() =>
                    setSelected({ type: "group", groupKey: g.key })
                  }
                />
                {g.ads.map((a) => (
                  <TreeRow
                    key={a.key}
                    depth={2}
                    label={a.name || "Untitled ad"}
                    selected={
                      selected.type === "ad" && selected.adKey === a.key
                    }
                    onSelect={() =>
                      setSelected({ type: "ad", groupKey: g.key, adKey: a.key })
                    }
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            {[
              [platform.groupLabel, addGroup],
              ["Ad", addAd],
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
          {selected.type === "campaign" && (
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
                  <label htmlFor={`${uid}-budget`} className={labelCls}>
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
                      onChange={(e) =>
                        setBudget(e.target.value.replace(/[^0-9]/g, ""))
                      }
                      className={`${inputFieldCls} h-11 pl-14`}
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    {monthly > 0
                      ? `About ${currency} ${monthly.toLocaleString("en-US")} a month`
                      : "What you are happy to spend on an average day."}
                  </p>
                </div>
              </div>

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-[13px] font-semibold text-gray-700">
                  Objective
                </legend>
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
                            ? "border-[1.5px] border-primary-700 bg-primary-50"
                            : "border border-gray-200 bg-white hover:border-gray-300"
                        }`}
                      >
                        <span className="text-sm font-semibold text-gray-900">
                          {o.label}
                        </span>
                        <span className="text-xs leading-snug text-gray-500">
                          {o.body}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {platform.campaignTargeting && (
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
              )}
            </>
          )}

          {selected.type === "group" && selectedGroup && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <NameField
                  id={`${uid}-group`}
                  label={`${platform.groupLabel} name`}
                  value={selectedGroup.name}
                  onChange={(v) => updateGroup(selectedGroup.key, { name: v })}
                />
              </div>
              <platform.GroupFields
                key={selectedGroup.key}
                idPrefix={`${uid}-${selectedGroup.key}`}
                group={selectedGroup}
                options={options}
                onChange={(changes) => updateGroup(selectedGroup.key, changes)}
              />
            </>
          )}

          {selected.type === "ad" && selectedGroup && selectedAd && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <NameField
                  id={`${uid}-ad`}
                  label="Ad name"
                  value={selectedAd.name}
                  onChange={(v) =>
                    updateAd(selectedGroup.key, selectedAd.key, { name: v })
                  }
                  note="Only you see this."
                />
              </div>
              <platform.AdFields
                key={selectedAd.key}
                idPrefix={`${uid}-${selectedAd.key}`}
                ad={selectedAd}
                onChange={(change) =>
                  updateAd(selectedGroup.key, selectedAd.key, change)
                }
                options={options}
                onGenerate={onGenerate}
              />
            </>
          )}

          <div className="mt-auto pt-5 border-t border-gray-100 flex flex-wrap items-center justify-end gap-3.5">
            {error ? (
              <p className="text-xs font-medium text-red-600">{error}</p>
            ) : (
              <p className="text-xs text-gray-500">
                It starts paused, so you can check it first.
              </p>
            )}
            <button
              type="button"
              onClick={create}
              disabled={saving}
              className="h-11 px-5 rounded-full bg-primary-700 hover:bg-primary-800 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {saving ? "Creating…" : "Create campaign"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
