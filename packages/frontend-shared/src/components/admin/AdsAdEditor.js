'use client';

import { useRef, useState } from 'react';
import { ImageIcon, Plus, Sparkles, X } from 'lucide-react';
import { inputFieldCls } from './formClasses';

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

function shapeOf(width, height) {
  const ratio = width / height;
  if (Math.abs(ratio - 1.91) < 0.1) return 'Landscape';
  if (Math.abs(ratio - 1) < 0.05) return 'Square';
  return 'Other shape';
}

function Counter({ length, max }) {
  return (
    <span
      className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs tabular-nums pointer-events-none ${
        length > max ? 'text-red-700 font-semibold' : 'text-gray-500'
      }`}
    >
      {length}/{max}
    </span>
  );
}

function RemoveButton({ label, onClick }) {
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

function SectionHeader({ title, count, onGenerate, generating, full }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[13px] font-semibold text-gray-700">{title}</span>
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
        <span className="text-xs text-gray-500">{count}</span>
      </span>
    </div>
  );
}

function AddRow({ label, onClick }) {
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

function TextList({ title, field, placeholder, ad, onChange, generate, generating }) {
  const limits = AD_LIMITS[field];
  const items = ad[field];
  const full = items.length >= limits.max && items.every((v) => v.trim());
  const set = (next) => onChange((a) => ({ ...a, [field]: next }));

  return (
    <div className="flex flex-col gap-2">
      <SectionHeader
        title={title}
        count={`${items.length} of ${limits.max}`}
        onGenerate={generate && (() => generate(field))}
        generating={generating === field}
        full={full}
      />
      {items.map((value, i) => (
        <div key={i} className="flex items-center gap-1">
          <div className="relative flex-1">
            <input
              aria-label={`${placeholder} ${i + 1}`}
              placeholder={placeholder}
              value={value}
              onChange={(e) => set(items.map((v, j) => (j === i ? e.target.value : v)))}
              className={`${inputFieldCls} h-11 pr-16`}
            />
            <Counter length={value.length} max={limits.chars} />
          </div>
          {items.length > limits.min && (
            <RemoveButton label={`Remove ${placeholder.toLowerCase()} ${i + 1}`} onClick={() => set(items.filter((_, j) => j !== i))} />
          )}
        </div>
      ))}
      {items.length < limits.max && <AddRow label={`Add ${placeholder.toLowerCase()}`} onClick={() => set([...items, ''])} />}
    </div>
  );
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
  const [generating, setGenerating] = useState(null);
  const logoInput = useRef(null);
  const imageInput = useRef(null);
  const generate = onGenerate
    ? async (field) => {
        setGenerating(field);
        try {
          const existing =
            field === 'sitelinks' ? ad.sitelinks.map((s) => s.text) : ad[field].filter((v) => v.trim());
          const result = await onGenerate({
            field,
            landingPage: ad.landingPage,
            existing,
            maxLength: AD_LIMITS[field].chars,
          });
          if (!result) return;
          onChange((now) => {
            if (field === 'sitelinks') {
              const empty = now.sitelinks.findIndex((s) => !s.text.trim());
              const sitelinks =
                empty >= 0 ? now.sitelinks.map((s, i) => (i === empty ? result : s)) : [...now.sitelinks, result];
              return { ...now, sitelinks };
            }
            const text = String(result).slice(0, AD_LIMITS[field].chars);
            const empty = now[field].findIndex((v) => !v.trim());
            const list = empty >= 0 ? now[field].map((v, i) => (i === empty ? text : v)) : [...now[field], text];
            return { ...now, [field]: list };
          });
        } finally {
          setGenerating(null);
        }
      }
    : null;

  const setSitelinks = (sitelinks) => onChange((a) => ({ ...a, sitelinks }));

  const pickLogo = (file) => {
    if (!file) return;
    if (ad.logo?.file) URL.revokeObjectURL(ad.logo.url);
    onChange((a) => ({ ...a, logo: { url: URL.createObjectURL(file), file } }));
  };

  const addImages = (files) => {
    const room = AD_LIMITS.images.max - ad.images.length;
    const picked = Array.from(files).slice(0, room);
    if (!picked.length) return;
    const added = picked.map((file) => ({ key: `${file.name}-${file.lastModified}-${Math.random()}`, url: URL.createObjectURL(file), file, shape: null }));
    onChange((a) => ({ ...a, images: [...a.images, ...added] }));
    added.forEach((image) => {
      const probe = new window.Image();
      probe.onload = () => {
        const shape = shapeOf(probe.naturalWidth, probe.naturalHeight);
        onChange((a) => ({ ...a, images: a.images.map((x) => (x.key === image.key ? { ...x, shape } : x)) }));
      };
      probe.src = image.url;
    });
  };

  const removeImage = (key) => {
    const image = ad.images.find((x) => x.key === key);
    if (image) URL.revokeObjectURL(image.url);
    onChange((a) => ({ ...a, images: a.images.filter((x) => x.key !== key) }));
  };

  const sitelinksFull = ad.sitelinks.length >= AD_LIMITS.sitelinks.max && ad.sitelinks.every((s) => s.text.trim());

  return (
    <div className="flex flex-col xl:flex-row gap-8 items-start">
      <div className="flex-1 min-w-0 w-full flex flex-col gap-7">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${idPrefix}-landing`} className="text-[13px] font-semibold text-gray-700">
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

        <TextList title="Headlines" field="headlines" placeholder="Headline" ad={ad} onChange={onChange} generate={generate} generating={generating} />
        <TextList title="Descriptions" field="descriptions" placeholder="Description" ad={ad} onChange={onChange} generate={generate} generating={generating} />

        <div className="flex flex-col gap-2">
          <SectionHeader
            title="Sitelinks"
            count={`${ad.sitelinks.length} of ${AD_LIMITS.sitelinks.max}`}
            onGenerate={generate && (() => generate('sitelinks'))}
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
          <span className="text-[13px] font-semibold text-gray-700">Logo</span>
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
                <label htmlFor={`${idPrefix}-business`} className="text-[13px] font-semibold text-gray-700">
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
          <div className="flex flex-wrap items-end gap-3">
            {ad.images.map((image) => (
              <div key={image.key} className="group relative">
                <img
                  src={image.url}
                  alt=""
                  className={`h-[110px] rounded-xl border border-gray-200 object-cover ${
                    image.shape === 'Landscape' ? 'w-[210px]' : 'w-[110px]'
                  }`}
                />
                {image.shape && (
                  <span
                    className={`absolute left-1.5 bottom-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-semibold ${
                      image.shape === 'Other shape' ? 'bg-amber-50 text-amber-800' : 'bg-white/90 text-gray-700'
                    }`}
                  >
                    {image.shape}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(image.key)}
                  aria-label="Remove image"
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/90 text-gray-700 flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
            {ad.images.length < AD_LIMITS.images.max && (
              <button
                type="button"
                onClick={() => imageInput.current?.click()}
                className="w-[210px] h-[110px] rounded-xl border border-dashed border-primary-200 bg-gray-50 text-gray-500 flex flex-col items-center justify-center gap-1.5 text-xs hover:bg-primary-50 transition-colors"
              >
                <ImageIcon size={20} />
                Add images
              </button>
            )}
            <input
              ref={imageInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={(e) => {
                addImages(e.target.files ?? []);
                e.target.value = '';
              }}
            />
          </div>
          <p className="text-xs text-gray-500">
            Add at least one landscape (1.91 to 1) and one square image. Up to 20.
          </p>
        </div>
      </div>

      <aside className="w-full xl:w-[340px] shrink-0 xl:sticky xl:top-6">
        <Preview ad={ad} />
      </aside>
    </div>
  );
}
