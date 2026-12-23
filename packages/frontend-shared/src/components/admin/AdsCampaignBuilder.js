"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { inputFieldCls } from "./formClasses";
import { SearchPicker, Segmented, labelCls } from "./AdsFormParts";
import { presetRange } from "./AdsDateRangeMenu";
import AdsPerformancePanel from "./AdsPerformancePanel";

const MONTH_DAYS = 30.4;

let nextKey = 1;
const key = () => `n${nextKey++}`;

const STATUS_OPTIONS = [
  { value: "active", label: "On" },
  { value: "paused", label: "Paused" },
];

function RemoveItem({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="self-start inline-flex items-center gap-1.5 text-[13px] font-medium text-gray-500 hover:text-red-600 transition-colors"
    >
      <Trash2 size={14} />
      {label}
    </button>
  );
}

const TREE_INDENT = [12, 20, 34];

const STATE_DOTS = {
  running: { className: "bg-green-700", label: "Running" },
  rejected: { className: "bg-red-700", label: "Rejected" },
  in_review: { className: "bg-orange-500", label: "In review" },
  paused: { className: "bg-gray-600", label: "Paused" },
};

const REVIEW_BADGES = {
  approved: { className: "bg-green-50 text-green-800", label: "Approved" },
  rejected: { className: "bg-red-50 text-red-700", label: "Rejected" },
  in_review: { className: "bg-orange-50 text-orange-700", label: "In review" },
};

function reviewOfAds(ads) {
  const reviews = ads.map((a) => a.review).filter(Boolean);
  if (!reviews.length) return null;
  if (reviews.includes("in_review")) return "in_review";
  if (reviews.every((r) => r === "rejected")) return "rejected";
  return "approved";
}

function deliveryState(item, parent) {
  if (item.review === "rejected" || item.review === "in_review")
    return item.review;
  return item.status === "active" && (!parent || parent.status === "active")
    ? "running"
    : "paused";
}

function ReviewBadge({ review }) {
  if (!review) return null;
  const badge = REVIEW_BADGES[review];
  return (
    <span
      className={`inline-flex items-center h-5 px-2 rounded-full text-[11px] font-semibold ${badge.className}`}
    >
      {badge.label}
    </span>
  );
}

function TreeRow({
  depth,
  label,
  selected,
  onSelect,
  trailing = false,
  state,
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{ paddingLeft: TREE_INDENT[depth] }}
      className={`w-full ${depth ? "min-h-[34px] py-1.5" : "min-h-[38px] py-2"} ${trailing ? "pr-10" : "pr-2.5"} rounded-lg text-left text-[13.5px] truncate transition-colors ${
        selected
          ? "bg-primary-50 text-primary-700 font-semibold"
          : "text-gray-700 hover:bg-gray-50"
      }`}
    >
      <span className="flex items-center gap-2 min-w-0">
        {state && (
          <span
            title={STATE_DOTS[state].label}
            className={`h-2 w-2 shrink-0 rounded-full ${STATE_DOTS[state].className}`}
          >
            <span className="sr-only">{STATE_DOTS[state].label}</span>
          </span>
        )}
        <span className="truncate">{label}</span>
      </span>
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
  onSave,
  initial,
  onGenerate,
  loadPerformance,
  performanceKey,
  extraTabs = [],
}) {
  const uid = useId();
  const [tab, setTab] = useState("settings");
  const [range, setRange] = useState(() => presetRange("30"));
  const showPerformance = Boolean(loadPerformance) && tab === "performance";
  const editing = Boolean(initial);
  const [name, setName] = useState(initial?.name ?? "");
  const [budget, setBudget] = useState(
    initial ? String(Math.round(initial.dailyBudget)) : "",
  );
  const [campaignStatus, setCampaignStatus] = useState(
    initial?.status ?? "paused",
  );
  const [objective, setObjective] = useState(
    initial?.objective ?? options.objectives[0]?.value,
  );
  const [countries, setCountries] = useState(
    initial?.countries ?? defaults.countries ?? [],
  );
  const [languages, setLanguages] = useState(
    initial?.languages ?? defaults.languages ?? [],
  );
  const groupWord = platform.groupLabel.toLowerCase();
  const newStatus = editing ? { status: "paused" } : {};
  const newAd = (number) => ({
    key: key(),
    name: `Ad ${number}`,
    ...newStatus,
    ...platform.newAdContent(defaults.ad),
  });
  const newGroup = (number, ads) => ({
    key: key(),
    name: `${platform.groupLabel} ${number}`,
    ...newStatus,
    ...platform.newGroupContent(defaults.group),
    ads,
  });
  const [groups, setGroups] = useState(() =>
    initial
      ? initial.groups.map((g) => ({
          ...g,
          key: key(),
          ads: g.ads.map((a) => ({ ...a, key: key() })),
        }))
      : [newGroup(1, [newAd(1)])],
  );
  const [removed, setRemoved] = useState({ groups: [], ads: [] });
  const [selected, setSelected] = useState({ type: "campaign" });
  const [expanded, setExpanded] = useState(() => new Set());
  const toggleExpanded = (key) =>
    setExpanded((keys) => {
      const next = new Set(keys);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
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

  const tabs = [
    ["settings", "Settings"],
    ...(loadPerformance ? [["performance", "Performance"]] : []),
    ...extraTabs.map((t) => [t.value, t.label]),
  ];
  const extraTab = extraTabs.find((t) => t.value === tab);
  const addKeyword = (groupId, keyword) =>
    setGroups((current) =>
      current.map((g) =>
        g.id === groupId &&
        !g.keywords?.some(
          (k) =>
            k.match === keyword.match && k.text.toLowerCase() === keyword.text,
        )
          ? { ...g, keywords: [...(g.keywords ?? []), keyword] }
          : g,
      ),
    );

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

  const removeGroup = (group) => {
    if (group.id) {
      setRemoved((r) => ({
        groups: [...r.groups, group.id],
        ads: [...r.ads, ...group.ads.filter((a) => a.id).map((a) => a.id)],
      }));
    }
    setGroups((current) => current.filter((g) => g.key !== group.key));
    setSelected({ type: "campaign" });
  };

  const removeAd = (group, ad) => {
    if (ad.id) setRemoved((r) => ({ ...r, ads: [...r.ads, ad.id] }));
    updateGroup(group.key, { ads: group.ads.filter((a) => a.key !== ad.key) });
    setSelected({ type: "group", groupKey: group.key });
  };

  const campaignReviewed = {
    status: campaignStatus,
    review: reviewOfAds(groups.flatMap((g) => g.ads)),
  };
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
      if (g.ads.length === 0) {
        setError(`${g.name || `An ${groupWord}`}: Add an ad.`);
        setSelected({ type: "group", groupKey: g.key });
        return;
      }
      for (const a of g.ads) {
        const adProblem = a.locked ? "" : platform.adProblem(a);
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
      await (editing ? onSave : onCreate)?.({
        ...(editing
          ? {
              removed: {
                [platform.groupsKey]: removed.groups,
                ads: removed.ads,
              },
            }
          : {}),
        name: name.trim(),
        dailyBudget: Number(budget),
        objective,
        ...(editing ? { status: campaignStatus } : {}),
        ...(platform.campaignTargeting ? { countries, languages } : {}),
        [platform.groupsKey]: groups.map(
          ({ key: _groupKey, name: groupName, ads, ...groupContent }) => ({
            name: groupName.trim(),
            ...groupContent,
            ads: ads.map(({ key: _adKey, name: adName, ...content }) => ({
              name: adName.trim(),
              ...(content.locked ? content : platform.serializeAd(content)),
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
              state={editing ? deliveryState(campaignReviewed) : undefined}
            />
            {groups.map((g) => {
              const active = selected.groupKey === g.key;
              const open = active || expanded.has(g.key);
              return (
                <div key={g.key} className="flex flex-col gap-0.5">
                  <div className="relative">
                    <TreeRow
                      depth={1}
                      label={g.name || `Untitled ${groupWord}`}
                      selected={selected.type === "group" && active}
                      onSelect={() =>
                        setSelected({ type: "group", groupKey: g.key })
                      }
                      trailing={g.ads.length > 0}
                      state={
                        editing
                          ? deliveryState({ ...g, review: reviewOfAds(g.ads) })
                          : undefined
                      }
                    />
                    {g.ads.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded(g.key)}
                        disabled={active}
                        aria-expanded={open}
                        aria-label={`${open ? "Hide" : "Show"} ads in ${g.name || `untitled ${groupWord}`}`}
                        className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 disabled:hover:bg-transparent disabled:cursor-default transition-colors"
                      >
                        <ChevronRight
                          size={15}
                          className={`transition-transform ${open ? "rotate-90" : ""}`}
                        />
                      </button>
                    )}
                  </div>
                  {open &&
                    g.ads.map((a) => (
                      <TreeRow
                        key={a.key}
                        depth={2}
                        label={a.name || "Untitled ad"}
                        state={editing ? deliveryState(a, g) : undefined}
                        selected={
                          selected.type === "ad" && selected.adKey === a.key
                        }
                        onSelect={() =>
                          setSelected({
                            type: "ad",
                            groupKey: g.key,
                            adKey: a.key,
                          })
                        }
                      />
                    ))}
                </div>
              );
            })}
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
          {tabs.length > 1 && (
            <div
              role="tablist"
              className="-mt-1 flex gap-6 border-b border-gray-200 overflow-x-auto"
            >
              {tabs.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={`-mb-px pb-2.5 border-b-2 text-sm whitespace-nowrap transition-colors ${
                    tab === value
                      ? "border-primary-700 text-primary-700 font-semibold"
                      : "border-transparent text-gray-500 font-medium hover:text-gray-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {extraTab?.render({
            range,
            onRangeChange: setRange,
            campaignName: name.trim() || "Campaign",
            groups,
            selectedGroup: selected.type === "campaign" ? null : selectedGroup,
            onSelectGroup: (groupKey) =>
              setSelected({ type: "group", groupKey }),
            onAddKeyword: addKeyword,
          })}

          {showPerformance && (
            <AdsPerformancePanel
              queryKey={performanceKey}
              loadPerformance={loadPerformance}
              range={range}
              onRangeChange={setRange}
              {...(selected.type === "ad" && selectedAd
                ? {
                    level: "ad",
                    title: selectedAd.name || "Untitled ad",
                    itemId: selectedAd.id,
                  }
                : selected.type === "group" && selectedGroup
                  ? {
                      level: "group",
                      title: selectedGroup.name || `Untitled ${groupWord}`,
                      itemId: selectedGroup.id,
                      rowLabel: "Ad",
                      rows: selectedGroup.ads.map((a) => ({
                        key: a.key,
                        id: a.id,
                        name: a.name || "Untitled ad",
                      })),
                      onSelectRow: (row) =>
                        setSelected({
                          type: "ad",
                          groupKey: selectedGroup.key,
                          adKey: row.key,
                        }),
                    }
                  : {
                      level: "campaign",
                      title: name.trim() || "Campaign",
                      itemId: null,
                      rowLabel: platform.groupLabel,
                      rows: groups.map((g) => ({
                        key: g.key,
                        id: g.id,
                        name: g.name || `Untitled ${groupWord}`,
                      })),
                      onSelectRow: (row) =>
                        setSelected({ type: "group", groupKey: row.key }),
                    })}
            />
          )}

          {tab === "settings" && selected.type === "campaign" && (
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

              {editing && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <Segmented
                    label="Status"
                    badge={<ReviewBadge review={campaignReviewed.review} />}
                    options={STATUS_OPTIONS}
                    value={campaignStatus}
                    onChange={setCampaignStatus}
                  />
                </div>
              )}

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-[13px] font-semibold text-gray-700">
                  Objective
                </legend>
                <div
                  className={`grid grid-cols-1 gap-2.5 ${
                    options.objectives.length > 3
                      ? "sm:grid-cols-2 xl:grid-cols-4"
                      : "sm:grid-cols-3"
                  }`}
                >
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

          {tab === "settings" && selected.type === "group" && selectedGroup && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <NameField
                  id={`${uid}-group`}
                  label={`${platform.groupLabel} name`}
                  value={selectedGroup.name}
                  onChange={(v) => updateGroup(selectedGroup.key, { name: v })}
                />
                {editing && (
                  <Segmented
                    label="Status"
                    badge={
                      <ReviewBadge review={reviewOfAds(selectedGroup.ads)} />
                    }
                    options={STATUS_OPTIONS}
                    value={selectedGroup.status}
                    onChange={(status) =>
                      updateGroup(selectedGroup.key, { status })
                    }
                  />
                )}
              </div>
              <platform.GroupFields
                key={selectedGroup.key}
                idPrefix={`${uid}-${selectedGroup.key}`}
                group={selectedGroup}
                options={options}
                onChange={(changes) => updateGroup(selectedGroup.key, changes)}
              />
              {groups.length > 1 && (
                <RemoveItem
                  label={`Remove ${groupWord}`}
                  onClick={() => removeGroup(selectedGroup)}
                />
              )}
            </>
          )}

          {tab === "settings" &&
            selected.type === "ad" &&
            selectedGroup &&
            selectedAd && (
              <>
                {(platform.savesAdNames !== false || editing) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {platform.savesAdNames !== false && (
                      <NameField
                        id={`${uid}-ad`}
                        label="Ad name"
                        value={selectedAd.name}
                        onChange={(v) =>
                          updateAd(selectedGroup.key, selectedAd.key, {
                            name: v,
                          })
                        }
                        note="Only you see this."
                      />
                    )}
                    {editing && (
                      <Segmented
                        label="Status"
                        badge={<ReviewBadge review={selectedAd.review} />}
                        options={STATUS_OPTIONS}
                        value={selectedAd.status}
                        onChange={(status) =>
                          updateAd(selectedGroup.key, selectedAd.key, {
                            status,
                          })
                        }
                      />
                    )}
                  </div>
                )}
                {selectedAd.locked ? (
                  <p className="text-sm text-gray-500">
                    This ad was made in a format this page cannot edit. You can
                    pause or remove it here.
                  </p>
                ) : (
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
                )}
                <RemoveItem
                  label="Remove ad"
                  onClick={() => removeAd(selectedGroup, selectedAd)}
                />
              </>
            )}

          <div className="mt-auto pt-5 border-t border-gray-100 flex flex-wrap items-center justify-end gap-3.5">
            {error ? (
              <p className="text-xs font-medium text-red-600">{error}</p>
            ) : (
              <p className="text-xs text-gray-500">
                {editing
                  ? `New ${groupWord}s and ads start paused.`
                  : "It starts paused, so you can check it first."}
              </p>
            )}
            <button
              type="button"
              onClick={create}
              disabled={saving}
              className="h-11 px-5 rounded-full bg-primary-700 hover:bg-primary-800 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {editing
                ? saving
                  ? "Saving…"
                  : "Save changes"
                : saving
                  ? "Creating…"
                  : "Create campaign"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
