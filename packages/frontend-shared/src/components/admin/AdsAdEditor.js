'use client';

import { useRef } from 'react';
import { ImageIcon } from 'lucide-react';
import { inputFieldCls } from './formClasses';
import {
  AddRow,
  Counter,
  MediaPicker,
  RemoveButton,
  SectionHeader,
  TextList,
  labelCls,
  useGenerate,
} from './AdsFormParts';

export const AD_LIMITS = {
  headlines: { min: 3, max: 15, chars: 30 },
  descriptions: { min: 2, max: 4, chars: 90 },
  sitelinks: { min: 0, max: 20, chars: 25 },
  businessName: { chars: 25 },
  images: { max: 20 },
};

export function emptyAdContent(defaults = {}) {
  return {
    landingPage: defaults.landingPage ?? '',
    businessName: defaults.businessName ?? '',
    logo: defaults.logo ? { url: defaults.logo, file: null } : null,
    headlines: Array(AD_LIMITS.headlines.min).fill(''),
    descriptions: Array(AD_LIMITS.descriptions.min).fill(''),
    sitelinks: [],
    images: [],
  };
}

export function adContentProblem(ad) {
  if (!ad.landingPage.trim()) return 'Add the page people land on.';
  if (ad.headlines.filter((h) => h.trim()).length < AD_LIMITS.headlines.min) return 'Write at least 3 headlines.';
  if (ad.descriptions.filter((d) => d.trim()).length < AD_LIMITS.descriptions.min) return 'Write at least 2 descriptions.';
  if (ad.headlines.some((h) => h.length > AD_LIMITS.headlines.chars)) return 'A headline is over 30 characters.';
  if (ad.descriptions.some((d) => d.length > AD_LIMITS.descriptions.chars)) return 'A description is over 90 characters.';
  if (ad.sitelinks.some((s) => s.text.length > AD_LIMITS.sitelinks.chars)) return 'A sitelink is over 25 characters.';
  if (ad.sitelinks.some((s) => s.text.trim() && !s.url.trim())) return 'Each sitelink needs a page.';
  return '';
}

export function serializeAdContent(content) {
  return {
    ...content,
    headlines: content.headlines.map((h) => h.trim()).filter(Boolean),
    descriptions: content.descriptions.map((d) => d.trim()).filter(Boolean),
    sitelinks: content.sitelinks.filter((s) => s.text.trim()),
  };
}

function shapeOf(width, height) {
  const ratio = width / height;
  if (Math.abs(ratio - 1.91) < 0.1) return 'Landscape';
  if (Math.abs(ratio - 1) < 0.05) return 'Square';
  return 'Other shape';
}

function Preview({ ad }) {
  const headlines = ad.headlines.filter((h) => h.trim()).slice(0, 3).join(' | ');
  const description = ad.descriptions.find((d) => d.trim());
  const links = ad.sitelinks.filter((s) => s.text.trim());
  const path = ad.landingPage.replace(/^https?:\/\//, '').replace(/\/$/, '').split('/').join(' › ');

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">How it looks on Google</p>
      <div className="rounded-2xl border border-gray-200 bg-white p-[18px] flex flex-col gap-1.5">
        <p className="text-xs font-bold text-[#202124]">Sponsored</p>
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 p-1 rounded-full border border-gray-200 bg-white flex items-center justify-center shrink-0 overflow-hidden">
            {ad.logo ? (
              <img src={ad.logo.url} alt="" className="w-full h-full object-contain" />
            ) : (
              <ImageIcon size={14} className="text-gray-300" />
            )}
          </span>
          <span className="flex flex-col min-w-0">
            <span className="text-[13px] text-[#202124] truncate">{ad.businessName || 'Business name'}</span>
            <span className="text-xs text-[#4d5156] truncate">{path || 'your-site.com'}</span>
          </span>
        </div>
        <p className="mt-1 text-[17px] leading-snug text-[#1a0dab]">{headlines || 'Your headlines'}</p>
        <p className="text-[13px] leading-relaxed text-[#4d5156]">{description || 'Your description'}</p>
        {links.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-x-3.5 gap-y-1">
            {links.map((s, i) => (
              <span key={i} className="text-[13px] text-[#1a0dab]">
                {s.text}
              </span>
            ))}
          </div>
        )}
      </div>
      <p className="text-xs leading-relaxed text-gray-500">
        Google mixes your headlines and descriptions, so each one should make sense on its own.
      </p>
    </div>
  );
}

export default function AdsAdEditor({ idPrefix, ad, onChange, onGenerate }) {
  const logoInput = useRef(null);
  const { generate, generating } = useGenerate(ad, onChange, onGenerate);

  const setSitelinks = (sitelinks) => onChange((a) => ({ ...a, sitelinks }));

  const pickLogo = (file) => {
    if (!file) return;
    if (ad.logo?.file) URL.revokeObjectURL(ad.logo.url);
    onChange((a) => ({ ...a, logo: { url: URL.createObjectURL(file), file } }));
  };

  const sitelinksFull = ad.sitelinks.length >= AD_LIMITS.sitelinks.max && ad.sitelinks.every((s) => s.text.trim());

  return (
    <div className="flex flex-col xl:flex-row gap-8 items-start">
      <div className="flex-1 min-w-0 w-full flex flex-col gap-7">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${idPrefix}-landing`} className={labelCls}>
            Page people land on
          </label>
          <input
            id={`${idPrefix}-landing`}
            value={ad.landingPage}
            onChange={(e) => onChange((a) => ({ ...a, landingPage: e.target.value }))}
            placeholder="https://"
            className={`${inputFieldCls} h-11`}
          />
        </div>

        <TextList
          title="Headlines"
          field="headlines"
          placeholder="Headline"
          items={ad.headlines}
          limits={AD_LIMITS.headlines}
          onChange={onChange}
          generate={generate}
          generating={generating}
        />
        <TextList
          title="Descriptions"
          field="descriptions"
          placeholder="Description"
          items={ad.descriptions}
          limits={AD_LIMITS.descriptions}
          onChange={onChange}
          generate={generate}
          generating={generating}
        />

        <div className="flex flex-col gap-2">
          <SectionHeader
            title="Sitelinks"
            count={`${ad.sitelinks.length} of ${AD_LIMITS.sitelinks.max}`}
            onGenerate={generate && (() => generate('sitelinks', AD_LIMITS.sitelinks.chars))}
            generating={generating === 'sitelinks'}
            full={sitelinksFull}
          />
          {ad.sitelinks.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="relative flex-[2] min-w-0">
                <input
                  aria-label={`Sitelink ${i + 1} text`}
                  placeholder="Link text"
                  value={s.text}
                  onChange={(e) => setSitelinks(ad.sitelinks.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                  className={`${inputFieldCls} h-11 pr-14`}
                />
                <Counter length={s.text.length} max={AD_LIMITS.sitelinks.chars} />
              </div>
              <input
                aria-label={`Sitelink ${i + 1} page`}
                placeholder="Page it opens"
                value={s.url}
                onChange={(e) => setSitelinks(ad.sitelinks.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
                className={`${inputFieldCls} h-11 flex-[3] min-w-0`}
              />
              <RemoveButton label={`Remove sitelink ${i + 1}`} onClick={() => setSitelinks(ad.sitelinks.filter((_, j) => j !== i))} />
            </div>
          ))}
          {ad.sitelinks.length < AD_LIMITS.sitelinks.max && (
            <AddRow label="Add sitelink" onClick={() => setSitelinks([...ad.sitelinks, { text: '', url: '' }])} />
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <span className={labelCls}>Logo</span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => logoInput.current?.click()}
              aria-label={ad.logo ? 'Replace logo' : 'Add logo'}
              className="w-[72px] h-[72px] p-2.5 rounded-2xl border border-gray-200 bg-white flex items-center justify-center shrink-0 hover:border-gray-300 overflow-hidden"
            >
              {ad.logo ? (
                <img src={ad.logo.url} alt="" className="w-full h-full object-contain" />
              ) : (
                <ImageIcon size={20} className="text-gray-400" />
              )}
            </button>
            <input
              ref={logoInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                pickLogo(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <div className="flex-1 min-w-[220px] flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={`${idPrefix}-business`} className={labelCls}>
                  Business name
                </label>
                <span className="text-xs text-gray-500">
                  {ad.businessName.length}/{AD_LIMITS.businessName.chars}
                </span>
              </div>
              <input
                id={`${idPrefix}-business`}
                value={ad.businessName}
                maxLength={AD_LIMITS.businessName.chars}
                onChange={(e) => onChange((a) => ({ ...a, businessName: e.target.value }))}
                className={`${inputFieldCls} h-11`}
              />
            </div>
          </div>
          <p className="text-xs text-gray-500">Square, at least 128 by 128 pixels. Click the logo to replace it.</p>
        </div>

        <div className="flex flex-col gap-2.5">
          <SectionHeader title="Images" count={`${ad.images.length} of ${AD_LIMITS.images.max}`} />
          <MediaPicker
            items={ad.images}
            max={AD_LIMITS.images.max}
            accept="image/png,image/jpeg,image/webp"
            shapeOf={shapeOf}
            wide={(shape) => shape === 'Landscape'}
            note="Add at least one landscape (1.91 to 1) and one square image. Up to 20."
            onChange={(fn) => onChange((a) => ({ ...a, images: fn(a.images) }))}
          />
        </div>
      </div>

      <aside className="w-full xl:w-[340px] shrink-0 xl:sticky xl:top-6">
        <Preview ad={ad} />
      </aside>
    </div>
  );
}
