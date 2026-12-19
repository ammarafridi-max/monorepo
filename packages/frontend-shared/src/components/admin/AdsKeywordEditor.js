'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { inputFieldCls } from './formClasses';

const MATCHES = [
  { value: 'broad', label: 'Broad' },
  { value: 'phrase', label: 'Phrase' },
  { value: 'exact', label: 'Exact' },
];

const TAG_CLS = {
  broad: 'bg-gray-100 text-gray-700',
  phrase: 'bg-primary-50 text-primary-700',
  exact: 'bg-primary-700 text-white',
};

function written({ text, match }) {
  if (match === 'phrase') return `"${text}"`;
  if (match === 'exact') return `[${text}]`;
  return text;
}

function parse(raw, fallback) {
  const value = raw.trim().replace(/\s+/g, ' ');
  if (/^".+"$/.test(value)) return { text: value.slice(1, -1).trim(), match: 'phrase' };
  if (/^\[.+\]$/.test(value)) return { text: value.slice(1, -1).trim(), match: 'exact' };
  return { text: value, match: fallback };
}

export default function AdsKeywordEditor({ id, keywords, onChange }) {
  const [draft, setDraft] = useState('');
  const shared =
    keywords.length > 0 && keywords.every((k) => k.match === keywords[0].match) ? keywords[0].match : null;

  const add = () => {
    const known = new Set(keywords.map((k) => `${k.match}:${k.text.toLowerCase()}`));
    const added = [];
    for (const part of draft.split(/[,\n]/)) {
      const keyword = parse(part, shared ?? 'broad');
      const id = `${keyword.match}:${keyword.text.toLowerCase()}`;
      if (!keyword.text || known.has(id)) continue;
      known.add(id);
      added.push(keyword);
    }
    if (added.length) onChange([...keywords, ...added]);
    setDraft('');
  };

  const cycle = (index) => {
    const order = MATCHES.map((m) => m.value);
    onChange(
      keywords.map((k, i) =>
        i === index ? { ...k, match: order[(order.indexOf(k.match) + 1) % order.length] } : k
      )
    );
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <label htmlFor={id} className="text-[13px] font-semibold text-gray-700">
            Keywords
          </label>
          <span className="text-xs text-gray-500">
            {keywords.length} {keywords.length === 1 ? 'keyword' : 'keywords'}
          </span>
        </div>
        {keywords.length > 0 && (
          <div className="flex items-center gap-2.5">
            <span className="text-xs text-gray-500">Make all</span>
            <div className="inline-flex p-[3px] gap-0.5 rounded-full bg-gray-100">
              {MATCHES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  aria-pressed={shared === m.value}
                  onClick={() => onChange(keywords.map((k) => ({ ...k, match: m.value })))}
                  className={`h-[30px] px-3.5 rounded-full text-[13px] transition-colors ${
                    shared === m.value
                      ? 'bg-white text-primary-700 font-semibold shadow-sm'
                      : 'text-gray-600 font-medium hover:text-gray-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="relative">
        <Plus size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            if (text.includes('\n')) {
              e.preventDefault();
              setDraft((d) => `${d}${d ? ',' : ''}${text}`);
            }
          }}
          placeholder="Add keywords, separated by commas, then press Enter"
          autoComplete="off"
          className={`${inputFieldCls} h-11 pl-9`}
        />
      </div>

      {keywords.length > 0 && (
        <ul className="rounded-xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
          {keywords.map((k, i) => (
            <li key={`${i}:${k.text}`} className="flex items-center gap-3 h-11 pl-3.5 pr-2">
              <span className="flex-1 min-w-0 truncate text-sm text-gray-900">{written(k)}</span>
              <button
                type="button"
                onClick={() => cycle(i)}
                title="Change match type"
                className={`h-[26px] min-w-16 px-2.5 rounded-full text-xs font-semibold ${TAG_CLS[k.match]}`}
              >
                {MATCHES.find((m) => m.value === k.match).label}
              </button>
              <button
                type="button"
                onClick={() => onChange(keywords.filter((_, j) => j !== i))}
                aria-label={`Remove ${k.text}`}
                className="w-[30px] h-[30px] rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-50 hover:text-gray-700"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs leading-relaxed text-gray-500">
        Broad also shows for related searches. Phrase needs the words in that order. Exact needs the same meaning.
        Click a tag to change one keyword.
      </p>
    </div>
  );
}
