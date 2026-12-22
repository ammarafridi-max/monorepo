'use client';

import { SearchPicker, Segmented, labelCls } from './AdsFormParts';
import { selectCls } from './formClasses';

const AGES = Array.from({ length: 48 }, (_, i) => 18 + i);
const ageLabel = (age) => (age === 65 ? '65+' : String(age));

export const META_PLACEMENTS = [
  { value: 'automatic', label: 'Automatic' },
  { value: 'feeds', label: 'Feeds only' },
];

export function emptyAdSetContent(defaults = {}) {
  return {
    countries: defaults.countries ?? [],
    ageMin: defaults.ageMin ?? 18,
    ageMax: defaults.ageMax ?? 65,
    placements: 'automatic',
  };
}

export function adSetProblem(group) {
  if (group.countries.length === 0) return 'Pick at least one country.';
  if (new Set((group.ads ?? []).map((ad) => ad.destination)).size > 1) {
    return 'All ads in one ad set must go to the same place, the website or WhatsApp.';
  }
  return '';
}

export default function MetaAdSetFields({ idPrefix, group, onChange, options }) {
  return (
    <>
      <SearchPicker
        id={`${idPrefix}-countries`}
        label="Countries"
        placeholder="Type a country"
        options={options.countries}
        value={group.countries}
        onChange={(countries) => onChange({ countries })}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
        <div className="flex flex-col gap-2">
          <span className={labelCls}>Age</span>
          <div className="flex items-center gap-2.5">
            <select
              aria-label="Youngest age"
              value={group.ageMin}
              onChange={(e) => {
                const ageMin = Number(e.target.value);
                onChange({ ageMin, ageMax: Math.max(ageMin, group.ageMax) });
              }}
              className={`${selectCls} h-11 flex-1`}
            >
              {AGES.map((a) => (
                <option key={a} value={a}>
                  {ageLabel(a)}
                </option>
              ))}
            </select>
            <span className="text-sm text-gray-500">to</span>
            <select
              aria-label="Oldest age"
              value={group.ageMax}
              onChange={(e) => {
                const ageMax = Number(e.target.value);
                onChange({ ageMax, ageMin: Math.min(ageMax, group.ageMin) });
              }}
              className={`${selectCls} h-11 flex-1`}
            >
              {AGES.map((a) => (
                <option key={a} value={a}>
                  {ageLabel(a)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Segmented
            label="Where it shows"
            options={META_PLACEMENTS}
            value={group.placements}
            onChange={(placements) => onChange({ placements })}
          />
          <p className="text-xs text-gray-500">
            {group.placements === 'automatic'
              ? 'Meta picks the cheapest spots across Facebook and Instagram.'
              : 'Only the Facebook and Instagram feeds.'}
          </p>
        </div>
      </div>
    </>
  );
}
