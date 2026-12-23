export function sampleCopyPicker(samples) {
  return ({ field, landingPage = '', existing, maxLength }) => {
    const taken = new Set(existing.map((x) => x.toLowerCase()));
    const pick = samples[field]?.find((item) => {
      const text = typeof item === 'string' ? item : item.text;
      return !taken.has(text.toLowerCase()) && text.length <= maxLength;
    });
    if (!pick) return null;
    if (typeof pick === 'string') return pick;
    const base = landingPage.trim().replace(/#.*$/, '').replace(/\/$/, '');
    return { text: pick.text, url: base ? `${base}${pick.path}` : '' };
  };
}
