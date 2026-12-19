function seededRandom(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++)
    h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h += 0x6d2b79f5;
  let t = h;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function isoDay(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function daysBack(count) {
  const days = [];
  const cursor = new Date();
  for (let i = 0; i < count; i++) {
    days.unshift(isoDay(cursor));
    cursor.setDate(cursor.getDate() - 1);
  }
  return days;
}

function dayResult(campaign, date) {
  const r = (salt) => seededRandom(`${campaign.id}:${date}:${salt}`);
  const spend = Math.round(campaign.dailyBudget * (0.75 + 0.25 * r("spend")));
  const expected = spend / campaign.simulatedCps;
  const ownSales = Math.floor(expected + r("own"));
  const platformSales = ownSales + Math.floor(expected * 0.3 + r("platform"));
  return { spend, ownSales, platformSales };
}

export function createAdsSample({
  campaigns: CAMPAIGNS,
  defaultSettings,
  settingsOptions,
}) {
  return function loadAdsSample({ from, to }) {
    const allDays = daysBack(
      Math.max(...CAMPAIGNS.map((c) => c.startedDaysAgo)),
    );
    const days = allDays.filter((d) => (!from || d >= from) && d <= to);
    const dailyByDate = new Map(
      days.map((date) => [
        date,
        { date, spend: 0, ownSales: 0, platformSales: 0 },
      ]),
    );

    const campaigns = CAMPAIGNS.flatMap((campaign) => {
      const live = new Set(
        allDays.slice(
          -campaign.startedDaysAgo,
          campaign.pausedDaysAgo ? -campaign.pausedDaysAgo : undefined,
        ),
      );
      const results = days
        .filter((d) => live.has(d))
        .map((date) => ({ date, ...dayResult(campaign, date) }));
      const startDay = allDays[allDays.length - campaign.startedDaysAgo];
      if (startDay > to) return [];

      const totals = { spend: 0, ownSales: 0, platformSales: 0 };
      for (const { date, ...day } of results) {
        const sum = dailyByDate.get(date);
        for (const key of Object.keys(totals)) {
          totals[key] += day[key];
          sum[key] += day[key];
        }
      }
      return [
        {
          ...defaultSettings,
          id: campaign.id,
          name: campaign.name,
          status: campaign.status,
          dailyBudget: campaign.dailyBudget,
          ...totals,
          daily: results,
        },
      ];
    });

    return {
      isSample: true,
      currency: "AED",
      campaigns,
      daily: [...dailyByDate.values()],
      settingsOptions,
    };
  };
}
