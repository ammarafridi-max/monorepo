'use client';

import { Globe, ImageIcon, MessageCircle } from 'lucide-react';
import { inputFieldCls, selectCls } from './formClasses';
import { MediaPicker, SectionHeader, Segmented, TextList, labelCls, useGenerate } from './AdsFormParts';

export const META_AD_LIMITS = {
  primaryTexts: { min: 1, max: 5, chars: 125 },
  headlines: { min: 1, max: 5, chars: 40 },
  descriptions: { min: 0, max: 5, chars: 30 },
  media: { max: 10 },
};

export const META_CALLS_TO_ACTION = [
  { value: 'learn_more', label: 'Learn more' },
  { value: 'apply_now', label: 'Apply now' },
  { value: 'contact_us', label: 'Contact us' },
  { value: 'get_quote', label: 'Get quote' },
  { value: 'sign_up', label: 'Sign up' },
  { value: 'whatsapp_message', label: 'Send WhatsApp message' },
];

const DESTINATIONS = [
  { value: 'website', label: 'Website' },
  { value: 'whatsapp', label: 'WhatsApp chat' },
];

export function emptyMetaAdContent(defaults = {}) {
  return {
    destination: 'website',
    landingPage: defaults.landingPage ?? '',
    pageName: defaults.pageName ?? '',
    logo: defaults.logo ?? null,
    callToAction: 'learn_more',
    primaryTexts: [''],
    headlines: [''],
    descriptions: [],
    media: [],
  };
}

export function limitsFor(ad) {
  if (!ad.limits) return META_AD_LIMITS;
  return Object.fromEntries(
    Object.entries(META_AD_LIMITS).map(([field, limit]) => [field, ad.limits[field] ? { ...limit, max: ad.limits[field] } : limit]),
  );
}

export function metaAdProblem(ad) {
  const limits = limitsFor(ad);
  if (ad.destination === 'website' && !ad.landingPage.trim()) return 'Add the page people land on.';
  if (ad.media.length === 0) return 'Add at least one image or video.';
  if (ad.media.length > limits.media.max) return `This ad can only have ${limits.media.max} image or video.`;
  for (const field of ['primaryTexts', 'headlines', 'descriptions']) {
    if (ad[field].filter((t) => t.trim()).length > limits[field].max) return 'This ad can only have one of each text. Make a new ad to use more.';
  }
  if (!ad.primaryTexts.some((t) => t.trim())) return 'Write the primary text.';
  if (!ad.headlines.some((t) => t.trim())) return 'Write a headline.';
  return '';
}

export function serializeMetaAd({ logo: _logo, pageName: _pageName, limits: _limits, ...content }) {
  return {
    ...content,
    landingPage: content.destination === 'website' ? content.landingPage.trim() : '',
    primaryTexts: content.primaryTexts.map((t) => t.trim()).filter(Boolean),
    headlines: content.headlines.map((t) => t.trim()).filter(Boolean),
    descriptions: content.descriptions.map((t) => t.trim()).filter(Boolean),
  };
}

function shapeOf(width, height) {
  const ratio = width / height;
  if (Math.abs(ratio - 1) < 0.05) return 'Square';
  if (Math.abs(ratio - 0.8) < 0.05) return 'Vertical';
  if (Math.abs(ratio - 0.5625) < 0.04) return 'Story';
  if (Math.abs(ratio - 1.91) < 0.1) return 'Landscape';
  return 'Other shape';
}

function Preview({ ad }) {
  const text = ad.primaryTexts.find((t) => t.trim());
  const headline = ad.headlines.find((t) => t.trim());
  const description = ad.descriptions.find((t) => t.trim());
  const cta = META_CALLS_TO_ACTION.find((c) => c.value === ad.callToAction)?.label;
  const first = ad.media[0];
  const domain =
    ad.destination === 'whatsapp'
      ? 'WhatsApp'
      : ad.landingPage.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">How it looks in the feed</p>
      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
        <div className="flex items-center gap-2.5 p-3">
          <span className="w-9 h-9 p-1 rounded-full border border-gray-200 bg-white flex items-center justify-center shrink-0 overflow-hidden">
            {ad.logo ? (
              <img src={ad.logo} alt="" className="w-full h-full object-contain" />
            ) : (
              <ImageIcon size={16} className="text-gray-300" />
            )}
          </span>
          <span className="flex flex-col min-w-0">
            <span className="text-[13px] font-semibold text-gray-900 truncate">{ad.pageName || 'Your Page'}</span>
            <span className="text-xs text-gray-500">Sponsored</span>
          </span>
        </div>
        <p className="px-3 pb-3 text-[13px] leading-relaxed text-gray-900 whitespace-pre-line line-clamp-3">
          {text || 'Your primary text'}
        </p>
        {first ? (
          first.video ? (
            <video src={first.url} muted playsInline className="w-full aspect-square object-cover bg-gray-100" />
          ) : (
            <img src={first.url} alt="" className="w-full aspect-square object-cover bg-gray-100" />
          )
        ) : (
          <div className="w-full aspect-square bg-gray-100 flex items-center justify-center text-gray-300">
            <ImageIcon size={32} />
          </div>
        )}
        <div className="flex items-center gap-3 px-3 py-2.5 bg-gray-50">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] uppercase text-gray-500 truncate">{domain || 'your-site.com'}</p>
            <p className="text-[13px] font-semibold text-gray-900 truncate">{headline || 'Your headline'}</p>
            {description && <p className="text-xs text-gray-500 truncate">{description}</p>}
          </div>
          <span className="shrink-0 h-8 px-3 rounded-md bg-gray-200 text-[13px] font-semibold text-gray-800 flex items-center">
            {cta}
          </span>
        </div>
      </div>
      <p className="text-xs leading-relaxed text-gray-500">
        Meta tries your texts in different mixes and shows the best ones more.
      </p>
    </div>
  );
}

export default function MetaAdEditor({ idPrefix, ad, onChange, onGenerate }) {
  const { generate, generating } = useGenerate(ad, onChange, onGenerate);
  const set = (patch) => onChange((a) => ({ ...a, ...patch }));
  const limits = limitsFor(ad);

  return (
    <div className="flex flex-col xl:flex-row gap-8 items-start">
      <div className="flex-1 min-w-0 w-full flex flex-col gap-7">
        <div className="flex flex-col gap-3">
          <Segmented
            label="Where people go"
            options={DESTINATIONS}
            value={ad.destination}
            onChange={(destination) =>
              set({
                destination,
                callToAction:
                  destination === 'whatsapp'
                    ? 'whatsapp_message'
                    : ad.callToAction === 'whatsapp_message'
                      ? 'learn_more'
                      : ad.callToAction,
              })
            }
          />
          {ad.destination === 'website' ? (
            <div className="relative">
              <Globe size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                aria-label="Page people land on"
                value={ad.landingPage}
                onChange={(e) => set({ landingPage: e.target.value })}
                placeholder="https://"
                className={`${inputFieldCls} h-11 pl-9`}
              />
            </div>
          ) : (
            <p className="flex items-center gap-2 text-xs text-gray-500">
              <MessageCircle size={14} />
              The button opens a WhatsApp chat with your business number.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <SectionHeader title="Images and videos" count={`${ad.media.length} of ${limits.media.max}`} />
          <MediaPicker
            items={ad.media}
            max={limits.media.max}
            accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime"
            shapeOf={shapeOf}
            wide={(shape) => shape === 'Landscape'}
            addLabel="Add images or videos"
            note="Square (1 to 1) works everywhere. Add a vertical one (4 to 5 or 9 to 16) for Stories and Reels."
            onChange={(fn) => onChange((a) => ({ ...a, media: fn(a.media) }))}
          />
        </div>

        <TextList
          title="Primary text"
          field="primaryTexts"
          placeholder="Primary text"
          items={ad.primaryTexts}
          limits={limits.primaryTexts}
          soft
          multiline
          onChange={onChange}
          generate={generate}
          generating={generating}
        />
        <TextList
          title="Headlines"
          field="headlines"
          placeholder="Headline"
          items={ad.headlines}
          limits={limits.headlines}
          soft
          onChange={onChange}
          generate={generate}
          generating={generating}
        />
        <TextList
          title="Descriptions"
          field="descriptions"
          placeholder="Description"
          items={ad.descriptions}
          limits={limits.descriptions}
          soft
          onChange={onChange}
          generate={generate}
          generating={generating}
        />

        <div className="flex flex-col gap-1.5 sm:max-w-xs">
          <label htmlFor={`${idPrefix}-cta`} className={labelCls}>
            Button
          </label>
          <select
            id={`${idPrefix}-cta`}
            value={ad.callToAction}
            onChange={(e) => set({ callToAction: e.target.value })}
            className={`${selectCls} h-11`}
          >
            {META_CALLS_TO_ACTION.filter((c) =>
              ad.destination === 'whatsapp' ? c.value === 'whatsapp_message' : c.value !== 'whatsapp_message'
            ).map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <aside className="w-full xl:w-[340px] shrink-0 xl:sticky xl:top-6">
        <Preview ad={ad} />
      </aside>
    </div>
  );
}
