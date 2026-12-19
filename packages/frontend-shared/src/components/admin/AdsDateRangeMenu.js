'use client';

import { useRef, useState } from 'react';
import { format, parseISO, subDays } from 'date-fns';
import { CalendarDays, Check, ChevronLeft } from 'lucide-react';
import { useOutsideClick } from '../../hooks/general/useOutsideClick';
import DatePicker from '../form-elements/v1/DatePicker';
import { inputFieldCls } from './formClasses';

const PRESETS = [
  { id: '1', label: 'Last 24 hours', days: 1 },
  { id: '7', label: 'Last 7 days', days: 7 },
  { id: '14', label: 'Last 14 days', days: 14 },
  { id: '30', label: 'Last 30 days', days: 30 },
  { id: '90', label: 'Last 90 days', days: 90 },
  { id: 'all', label: 'All time', days: null },
];

const ISO = 'yyyy-MM-dd';

export function presetRange(id) {
  const preset = PRESETS.find((p) => p.id === id) ?? PRESETS[1];
  const today = new Date();
  return {
    id: preset.id,
    label: preset.label,
    from: preset.days ? format(subDays(today, preset.days - 1), ISO) : null,
    to: format(today, ISO),
  };
}

function customRange(from, to) {
  const short = (d) => format(parseISO(d), 'd MMM yyyy');
  return { id: 'custom', label: from === to ? short(from) : `${short(from)} to ${short(to)}`, from, to };
}


function CustomPicker({ range, onApply }) {
  const today = format(new Date(), ISO);
  const [from, setFrom] = useState(range.id === 'custom' ? range.from : format(subDays(new Date(), 6), ISO));
  const [to, setTo] = useState(range.id === 'custom' ? range.to : today);
  const valid = from && to && from <= to;

  return (
    <div className="w-full sm:w-72 bg-white sm:border sm:border-gray-200 sm:rounded-xl sm:shadow-lg p-3 space-y-3">
      <div className="space-y-1">
        <p className="text-xs font-medium text-gray-500">From</p>
        <DatePicker value={from} onChange={setFrom} maxDate={to || today} inputClassName={inputFieldCls} />
      </div>
      <div className="space-y-1">
        <p className="text-xs font-medium text-gray-500">To</p>
        <DatePicker value={to} onChange={setTo} minDate={from} maxDate={today} inputClassName={inputFieldCls} />
      </div>
      <button
        type="button"
        disabled={!valid}
        onClick={() => onApply(customRange(from, to))}
        className="w-full py-2 text-sm font-medium text-white bg-primary-700 hover:bg-primary-800 rounded-lg transition disabled:opacity-50"
      >
        Apply
      </button>
    </div>
  );
}

export default function AdsDateRangeMenu({ range, onChange }) {
  const [open, setOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const ref = useRef(null);

  function close() {
    setOpen(false);
    setCustomOpen(false);
  }

  useOutsideClick(ref, close);

  function pick(next) {
    onChange(next);
    close();
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-label="Date range"
        aria-expanded={open}
        className={`p-2 rounded-xl transition ${open ? 'bg-gray-100 text-gray-900' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'}`}
      >
        <CalendarDays size={18} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-30 w-48 bg-white border border-gray-200 rounded-xl shadow-lg py-1">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => pick(presetRange(p.id))}
              onMouseEnter={() => setCustomOpen(false)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-left hover:bg-gray-50 transition-colors ${
                range.id === p.id ? 'font-medium text-gray-900' : 'text-gray-600'
              }`}
            >
              {p.label}
              {range.id === p.id && <Check size={14} className="shrink-0 text-primary-600" />}
            </button>
          ))}
          <div className="relative border-t border-gray-100 mt-1 pt-1" onMouseEnter={() => setCustomOpen(true)}>
            <button
              type="button"
              onClick={() => setCustomOpen((v) => !v)}
              aria-expanded={customOpen}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-left hover:bg-gray-50 transition-colors ${
                range.id === 'custom' ? 'font-medium text-gray-900' : 'text-gray-600'
              }`}
            >
              <span className="flex items-center gap-1">
                <ChevronLeft size={14} className="text-gray-400" />
                Custom range
              </span>
              {range.id === 'custom' && <Check size={14} className="shrink-0 text-primary-600" />}
            </button>
            {customOpen && (
              <div className="sm:absolute sm:right-full sm:bottom-0 sm:pr-2">
                <CustomPicker range={range} onApply={pick} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
