'use client';

import { useRef, useState } from 'react';
import { Check, ImageIcon, Plus, Search, Sparkles, X } from 'lucide-react';
import { inputFieldCls } from './formClasses';

export const labelCls = 'text-[13px] font-semibold text-gray-700';

export function Counter({ length, max, soft = false }) {
  const over = length > max;
  return (
    <span
      className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs tabular-nums pointer-events-none ${
        over ? (soft ? 'text-amber-700 font-semibold' : 'text-red-700 font-semibold') : 'text-gray-500'
      }`}
    >
      {length}/{max}
    </span>
  );
}

export function RemoveButton({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="w-9 h-11 shrink-0 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-50 hover:text-gray-700"
    >
      <X size={15} />
    </button>
  );
}

export function SectionHeader({ title, count, onGenerate, generating, full }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={labelCls}>{title}</span>
      <span className="flex items-center gap-2.5">
        {onGenerate && (
          <button
            type="button"
            onClick={onGenerate}
            disabled={generating || full}
            title={full ? 'You have the most allowed' : 'Write one from the landing page'}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-primary-50 text-primary-700 text-xs font-semibold hover:bg-primary-100 transition-colors disabled:opacity-50 disabled:hover:bg-primary-50"
          >
            <Sparkles size={13} />
            {generating ? 'Generating…' : 'Generate'}
          </button>
        )}
        {count && <span className="text-xs text-gray-500">{count}</span>}
      </span>
    </div>
  );
}

export function AddRow({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="self-start inline-flex items-center gap-1.5 h-[34px] px-1 text-[13px] font-semibold text-primary-700 hover:text-primary-800"
    >
      <Plus size={14} />
      {label}
    </button>
  );
}

export function TextList({ title, field, placeholder, items, limits, soft = false, multiline = false, onChange, generate, generating }) {
  const full = items.length >= limits.max && items.every((v) => v.trim());
  const set = (next) => onChange((a) => ({ ...a, [field]: next }));
  const fieldCls = `${inputFieldCls} pr-16`;

  return (
    <div className="flex flex-col gap-2">
      <SectionHeader
        title={title}
        count={`${items.length} of ${limits.max}`}
        onGenerate={generate && (() => generate(field, limits.chars))}
        generating={generating === field}
        full={full}
      />
      {items.map((value, i) => (
        <div key={i} className="flex items-start gap-1">
          <div className="relative flex-1">
            {multiline ? (
              <textarea
                aria-label={`${placeholder} ${i + 1}`}
                placeholder={placeholder}
                value={value}
                rows={2}
                onChange={(e) => set(items.map((v, j) => (j === i ? e.target.value : v)))}
                className={`${fieldCls} py-2.5 resize-none block`}
              />
            ) : (
              <input
                aria-label={`${placeholder} ${i + 1}`}
                placeholder={placeholder}
                value={value}
                onChange={(e) => set(items.map((v, j) => (j === i ? e.target.value : v)))}
                className={`${fieldCls} h-11`}
              />
            )}
            <Counter length={value.length} max={limits.chars} soft={soft} />
          </div>
          {items.length > limits.min && (
            <RemoveButton label={`Remove ${placeholder.toLowerCase()} ${i + 1}`} onClick={() => set(items.filter((_, j) => j !== i))} />
          )}
        </div>
      ))}
      {items.length < limits.max && <AddRow label={`Add ${placeholder.toLowerCase()}`} onClick={() => set([...items, ''])} />}
      {soft && <p className="text-xs text-gray-500">Up to {limits.chars} characters reads best. Longer text gets cut off behind See more.</p>}
    </div>
  );
}

export function fillNext(list, value) {
  const empty = list.findIndex((v) => !String(typeof v === 'string' ? v : v.text ?? '').trim());
  return empty >= 0 ? list.map((v, i) => (i === empty ? value : v)) : [...list, value];
}

export function useGenerate(ad, onChange, onGenerate) {
  const [generating, setGenerating] = useState(null);
  const generate = onGenerate
    ? async (field, maxLength) => {
        setGenerating(field);
        try {
          const existing = ad[field].map((v) => (typeof v === 'string' ? v : v.text)).filter((v) => v?.trim());
          const result = await onGenerate({ field, landingPage: ad.landingPage ?? '', existing, maxLength });
          if (!result) return;
          const value = typeof result === 'string' ? result.slice(0, maxLength) : result;
          onChange((now) => ({ ...now, [field]: fillNext(now[field], value) }));
        } finally {
          setGenerating(null);
        }
      }
    : null;
  return { generate, generating };
}

export function MediaPicker({ items, max, accept, shapeOf, wide = () => false, note, addLabel = 'Add images', onChange }) {
  const input = useRef(null);

  const add = (files) => {
    const picked = Array.from(files).slice(0, max - items.length);
    if (!picked.length) return;
    const added = picked.map((file) => ({
      key: `${file.name}-${file.lastModified}-${Math.random()}`,
      url: URL.createObjectURL(file),
      file,
      video: file.type.startsWith('video/'),
      shape: null,
    }));
    onChange((list) => [...list, ...added]);
    added.forEach((item) => {
      const setShape = (w, h) => onChange((list) => list.map((x) => (x.key === item.key ? { ...x, shape: shapeOf(w, h) } : x)));
      if (item.video) {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => setShape(probe.videoWidth, probe.videoHeight);
        probe.src = item.url;
      } else {
        const probe = new window.Image();
        probe.onload = () => setShape(probe.naturalWidth, probe.naturalHeight);
        probe.src = item.url;
      }
    });
  };

  const remove = (key) => {
    const item = items.find((x) => x.key === key);
    if (item) URL.revokeObjectURL(item.url);
    onChange((list) => list.filter((x) => x.key !== key));
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-end gap-3">
        {items.map((item) => {
          const cls = `h-[110px] rounded-xl border border-gray-200 object-cover bg-gray-50 ${wide(item.shape) ? 'w-[210px]' : 'w-[110px]'}`;
          return (
            <div key={item.key} className="group relative">
              {item.video ? (
                <video src={item.url} muted playsInline className={cls} />
              ) : (
                <img src={item.url} alt="" className={cls} />
              )}
              {item.shape && (
                <span
                  className={`absolute left-1.5 bottom-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-semibold ${
                    item.shape === 'Other shape' ? 'bg-amber-50 text-amber-800' : 'bg-white/90 text-gray-700'
                  }`}
                >
                  {item.video ? `Video · ${item.shape}` : item.shape}
                </span>
              )}
              <button
                type="button"
                onClick={() => remove(item.key)}
                aria-label="Remove"
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/90 text-gray-700 flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
              >
                <X size={13} />
              </button>
            </div>
          );
        })}
        {items.length < max && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="w-[210px] h-[110px] rounded-xl border border-dashed border-primary-200 bg-gray-50 text-gray-500 flex flex-col items-center justify-center gap-1.5 text-xs hover:bg-primary-50 transition-colors"
          >
            <ImageIcon size={20} />
            {addLabel}
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept={accept}
          multiple
          className="hidden"
          onChange={(e) => {
            add(e.target.files ?? []);
            e.target.value = '';
          }}
        />
      </div>
      {note && <p className="text-xs text-gray-500">{note}</p>}
    </div>
  );
}

export function SearchPicker({ id, label, placeholder, options, value, onChange }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const results = needle ? options.filter((o) => o.toLowerCase().includes(needle)) : [];

  const toggle = (option) => {
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);
    setQuery('');
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={labelCls}>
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

export function Segmented({ label, options, value, onChange, badge }) {
  return (
    <div className="flex flex-col gap-2">
      {badge ? (
        <span className="flex items-center gap-2">
          <span className={labelCls}>{label}</span>
          {badge}
        </span>
      ) : (
        <span className={labelCls}>{label}</span>
      )}
      <div className="inline-flex self-start p-[3px] gap-0.5 rounded-full bg-gray-100 flex-wrap">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`h-[34px] px-4 rounded-full text-[13px] transition-colors ${
              value === o.value ? 'bg-white text-primary-700 font-semibold shadow-sm' : 'text-gray-600 font-medium hover:text-gray-900'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
