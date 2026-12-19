const STOP = new Set([
  "every", "their", "there", "these", "those", "which", "where", "about",
  "after", "before", "within", "during", "always", "never", "other", "between",
]);

function words(...parts) {
  return new Set(
    parts
      .join(" ")
      .toLowerCase()
      .replace(/[^a-z\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 5 && !STOP.has(w)),
  );
}

export function mergeTrustCards(items = [], assurances = []) {
  const own = items.map((i) => ({ title: i.title, text: i.description, icon: i.icon }));
  if (!assurances.length) return own;

  const assuranceWords = assurances.map((a) => words(a.title, a.caption));
  const unique = own.filter((item) => {
    const w = words(item.title, item.text);
    return !assuranceWords.some((aw) => [...w].filter((x) => aw.has(x)).length >= 2);
  });

  return [
    ...unique,
    ...assurances.map((a) => ({ title: a.title, text: a.caption, icon: a.icon })),
  ].slice(0, 4);
}
