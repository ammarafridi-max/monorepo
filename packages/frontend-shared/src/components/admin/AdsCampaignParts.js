'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BarChart3, Check, Pencil, Settings2, Trash2, X } from 'lucide-react';
import { Sheet } from './ModalShell';
import { fmtMoneyCompact as fmtMoney } from './format';

const hoverReveal = 'opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity';

const STATUS_CFG = {
  active: { label: 'Running', cls: 'bg-green-50 text-green-700 border-green-200', dot: 'bg-green-500' },
  paused: { label: 'Paused', cls: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
};

export function ConfirmSheet({ title, children, button, buttonCls, onConfirm, onClose }) {
  return (
    <Sheet title={title} onClose={onClose}>
      {children}
      <div className="flex gap-3">
        <button type="button" onClick={onClose} className="flex-1 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`flex-1 py-2.5 text-sm font-medium text-white rounded-xl transition ${buttonCls}`}
        >
          {button}
        </button>
      </div>
    </Sheet>
  );
}

export function CampaignStatusSelect({ name, status, dailyBudget, currency, placesName, onChange }) {
  const [target, setTarget] = useState(null);
  const cfg = STATUS_CFG[status] ?? STATUS_CFG.paused;

  const copy = {
    active: {
      title: 'Resume this campaign?',
      text: `starts showing on ${placesName} again and can spend up to ${fmtMoney(dailyBudget, currency)} a day.`,
      button: 'Resume',
      cls: 'bg-primary-600 hover:bg-primary-700',
    },
    paused: { title: 'Pause this campaign?', text: `stops showing on ${placesName} straight away.`, button: 'Pause', cls: 'bg-amber-600 hover:bg-amber-700' },
  }[target];

  return (
    <>
      <div className={`relative inline-flex items-center rounded-full border ${cfg.cls}`}>
        <span className={`absolute left-2.5 w-1.5 h-1.5 rounded-full pointer-events-none ${cfg.dot}`} />
        <select
          value={status}
          aria-label={`Status of ${name}`}
          onChange={(e) => e.target.value !== status && setTarget(e.target.value)}
          className="appearance-none bg-transparent text-xs font-medium pl-6 pr-6 py-1 rounded-full cursor-pointer focus:outline-none"
        >
          <option value="active">Running</option>
          <option value="paused">Paused</option>
        </select>
        <span className="absolute right-2 text-[9px] pointer-events-none opacity-60">▼</span>
      </div>
      {copy && (
        <ConfirmSheet title={copy.title} button={copy.button} buttonCls={copy.cls} onConfirm={() => onChange(target)} onClose={() => setTarget(null)}>
          <p className="text-sm text-gray-600">
            <span className="font-medium text-gray-900">{name}</span> {copy.text}
          </p>
        </ConfirmSheet>
      )}
    </>
  );
}

export function DeleteCampaignButton({ name, placesName, reportsName, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Delete ${name}`}
        className={`p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 ${hoverReveal}`}
      >
        <Trash2 size={14} />
      </button>
      {confirming && (
        <ConfirmSheet title="Delete this campaign?" button="Delete" buttonCls="bg-red-600 hover:bg-red-700" onConfirm={onDelete} onClose={() => setConfirming(false)}>
          <p className="text-sm text-gray-600">
            <span className="font-medium text-gray-900">{name}</span> stops showing on {placesName} straight away and leaves this list.
          </p>
          <p className="text-xs text-gray-400">A deleted campaign cannot be turned back on. Its past results stay in {reportsName} reports.</p>
        </ConfirmSheet>
      )}
    </>
  );
}

export function CampaignNameCell({ name, href, onRename, onSettings, onStats }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  function cancel() {
    setEditing(false);
    setValue(name);
  }

  function save() {
    const next = value.trim();
    if (next.length >= 3 && next !== name) onRename(next);
    else setValue(name);
    setEditing(false);
  }

  if (editing) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <input
          ref={inputRef}
          value={value}
          maxLength={200}
          aria-label="Campaign name"
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') cancel();
          }}
          className="px-2 py-1 text-sm border border-primary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 min-w-[240px]"
        />
        <button type="button" onClick={save} aria-label="Save name" className="p-1 rounded-md text-primary-700 hover:bg-primary-50">
          <Check size={14} />
        </button>
        <button type="button" onClick={cancel} aria-label="Cancel" className="p-1 rounded-md text-gray-400 hover:bg-gray-100">
          <X size={14} />
        </button>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      {href ? (
        <Link href={href} className="font-medium text-gray-900 hover:text-primary-700 hover:underline underline-offset-2">
          {name}
        </Link>
      ) : (
        <span className="font-medium text-gray-900">{name}</span>
      )}
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`Rename ${name}`}
        className={`p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 ${hoverReveal}`}
      >
        <Pencil size={13} />
      </button>
      <button
        type="button"
        onClick={onSettings}
        aria-label={`Settings for ${name}`}
        className={`p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 ${hoverReveal}`}
      >
        <Settings2 size={13} />
      </button>
      <button
        type="button"
        onClick={onStats}
        aria-label={`Stats for ${name}`}
        className={`p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 ${hoverReveal}`}
      >
        <BarChart3 size={13} />
      </button>
    </span>
  );
}

export function ToggleChips({ options, value, onChange }) {
  function toggle(option) {
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);
  }
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = value.includes(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(option)}
            className={`px-3 py-1.5 text-sm rounded-xl border transition ${
              on ? 'border-primary-600 bg-primary-50 text-gray-900' : 'border-gray-200 text-gray-600 hover:border-gray-300'
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

export function AdsStat({ label, value, sub }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 min-w-0">
      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-extrabold text-gray-900 mt-1 truncate">{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-0.5 truncate">{sub}</p>}
    </div>
  );
}
