import { fmtMoneyCompact } from './format';

export function summariseAds(rows) {
  return rows.reduce(
    (sum, row) => ({
      spend: sum.spend + row.spend,
      platformSales: sum.platformSales + row.platformSales,
      ownSales: sum.ownSales + row.ownSales,
    }),
    { spend: 0, platformSales: 0, ownSales: 0 },
  );
}

export function costPerSale(spend, sales) {
  return sales ? Math.round(spend / sales) : null;
}

export function fmtCostPerSale(spend, sales, currency) {
  const value = costPerSale(spend, sales);
  return value == null ? '—' : fmtMoneyCompact(value, currency);
}
