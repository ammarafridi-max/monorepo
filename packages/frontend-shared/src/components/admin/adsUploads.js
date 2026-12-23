const existingItem = (url, ref) => ({ key: `ref:${JSON.stringify(ref)}`, url, file: null, video: false, shape: null, ref });

export const metaMediaItem = (m) => existingItem(m.url, m.kind === 'image' ? { kind: 'image', hash: m.hash } : { kind: 'video', id: m.id });
export const googleImageItem = (image) => existingItem(image.url, image.asset);
export const googleLogoItem = (logo) => (logo ? { url: logo.url, file: null, ref: logo.asset } : null);

export async function prepareMetaMedia(campaign, upload, onProgress) {
  const items = campaign.adSets.flatMap((set) => set.ads.flatMap((ad) => ad.media ?? [])).filter((item) => !item.ref);
  const uploaded = new Map();
  for (const [i, item] of items.entries()) {
    if (uploaded.has(item.key)) continue;
    onProgress?.(i + 1, items.length);
    uploaded.set(item.key, await upload(item.file));
  }
  const refOf = (item) => item.ref ?? uploaded.get(item.key);
  return {
    ...campaign,
    adSets: campaign.adSets.map((set) => ({
      ...set,
      ads: set.ads.map((ad) => (ad.media ? { ...ad, media: ad.media.map(refOf) } : ad)),
    })),
  };
}

async function logoFile(logo) {
  if (logo.file) return logo.file;
  const res = await fetch(logo.url);
  if (!res.ok) throw new Error('Could not load the logo');
  const blob = await res.blob();
  return new File([blob], logo.url.split('/').pop() || 'logo.png', { type: blob.type });
}

export async function prepareGoogleImages(campaign, upload, onProgress) {
  const ads = campaign.adGroups.flatMap((group) => group.ads);
  const jobs = [];
  const seenLogos = new Set();
  for (const ad of ads) {
    if (ad.logo && !ad.logo.ref && !seenLogos.has(ad.logo.url)) {
      seenLogos.add(ad.logo.url);
      jobs.push(['logo', ad.logo]);
    }
    for (const image of ad.images ?? []) if (!image.ref) jobs.push(['image', image]);
  }
  const assets = new Map();
  for (const [i, [kind, item]] of jobs.entries()) {
    onProgress?.(i + 1, jobs.length);
    const file = kind === 'logo' ? await logoFile(item) : item.file;
    const { asset } = await upload(file);
    assets.set(kind === 'logo' ? item.url : item.key, asset);
  }
  return {
    ...campaign,
    adGroups: campaign.adGroups.map((group) => ({
      ...group,
      ads: group.ads.map((ad) => ({
        ...ad,
        logo: ad.logo ? ad.logo.ref ?? assets.get(ad.logo.url) : null,
        images: (ad.images ?? []).map((image) => image.ref ?? assets.get(image.key)),
      })),
    })),
  };
}
