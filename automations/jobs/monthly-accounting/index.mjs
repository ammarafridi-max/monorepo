import { readFileSync, existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { parseEnv, promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { flagValue } from '../../src/args.mjs';
import {
  AED_PER_USD,
  USD_PER_UNIT,
  BRANDS,
  INSURANCE_COMMISSION_RATE,
  FLY,
  AIRLABS_USD_BY_TYPE,
  BREVO_USD_BY_COMPANY,
  CLOUDINARY_USD_BY_PLAN,
  MANUAL_COSTS,
} from './config.mjs';

const APPS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'apps');
const run$ = promisify(execFile);
const round = (n) => Math.round(n * 100) / 100;
const fingerprint = (s) => createHash('sha256').update(s).digest('hex');

export function previousMonth(now = new Date()) {
  const dubai = new Date(now.getTime() + 4 * 3600 * 1000);
  const d = new Date(Date.UTC(dubai.getUTCFullYear(), dubai.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 7);
}

export function monthWindow(period) {
  if (!/^\d{4}-\d{2}$/.test(period)) throw new Error(`--period must be YYYY-MM, got "${period}"`);
  const [y, m] = period.split('-').map(Number);
  return { from: new Date(Date.UTC(y, m - 1, 1)), to: new Date(Date.UTC(y, m, 1)) };
}

function toUsd(amount, currency, gaps) {
  const rate = USD_PER_UNIT[String(currency).toUpperCase()];
  if (rate == null) {
    gaps.push(`No USD rate for ${currency}; ${amount} ${currency} left out of USD totals`);
    return 0;
  }
  return amount * rate;
}

function loadBrandEnv(brand) {
  if (!brand.backend) {
    return brand.stripeEnv && process.env[brand.stripeEnv]
      ? { STRIPE_SECRET_KEY: process.env[brand.stripeEnv] }
      : {};
  }
  const file = join(APPS_DIR, brand.backend, '.env.production');
  return existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : null;
}

async function getJson(url, headers, label) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${label} returned HTTP ${res.status}`);
  return res.json();
}

function groupByKey(envs, envName) {
  const groups = new Map();
  for (const [brand, env] of Object.entries(envs)) {
    const value = env?.[envName];
    if (!value) continue;
    const id = fingerprint(value);
    if (!groups.has(id)) groups.set(id, { secret: value, brands: [] });
    groups.get(id).brands.push(brand);
  }
  return [...groups.values()];
}

async function stripeMonth(secret, window) {
  const byCurrency = {};
  let startingAfter = null;
  for (;;) {
    const qs = new URLSearchParams({
      limit: '100',
      'created[gte]': String(Math.floor(window.from / 1000)),
      'created[lt]': String(Math.floor(window.to / 1000)),
    });
    if (startingAfter) qs.set('starting_after', startingAfter);
    const page = await getJson(
      `https://api.stripe.com/v1/balance_transactions?${qs}`,
      { Authorization: `Bearer ${secret}` },
      'Stripe',
    );
    for (const t of page.data) {
      if (['payout', 'payout_cancel', 'payout_failure', 'transfer', 'topup'].includes(t.type)) continue;
      const cur = t.currency.toUpperCase();
      const bucket = (byCurrency[cur] ??= { charges: 0, gross: 0, refunds: 0, disputes: 0, fees: 0, net: 0 });
      const amount = t.amount / 100;
      if (t.type === 'charge' || t.type === 'payment') {
        bucket.charges += 1;
        bucket.gross += amount;
      } else if (t.type === 'refund' || t.type === 'payment_refund') {
        bucket.refunds += -amount;
      } else if (t.type.startsWith('adjustment') || t.type.includes('dispute')) {
        bucket.disputes += -amount;
      }
      bucket.fees += t.fee / 100;
      bucket.net += t.net / 100;
    }
    if (!page.has_more) break;
    startingAfter = page.data.at(-1).id;
  }
  for (const b of Object.values(byCurrency)) for (const k of Object.keys(b)) b[k] = round(b[k]);
  return byCurrency;
}

async function mongoMonth(brand, uri, window) {
  const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 20000 }).asPromise();
  try {
    const out = {};
    if (brand.insurance) {
      const rows = await conn.db
        .collection('insurance-applications')
        .aggregate([
          { $match: { paymentStatus: 'PAID', issuanceStatus: 'ISSUED', createdAt: { $gte: window.from, $lt: window.to } } },
          { $group: { _id: '$amountPaid.currency', count: { $sum: 1 }, premium: { $sum: '$amountPaid.amount' } } },
        ])
        .toArray();
      out.insurance = rows.map((r) => ({ currency: r._id ?? 'AED', policies: r.count, premium: round(r.premium) }));
    }
    if (brand.paypalTickets) {
      const rows = await conn.db
        .collection('dummy-tickets')
        .aggregate([
          {
            $match: {
              paymentMethod: 'paypal',
              paymentStatus: { $in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] },
              paidAt: { $gte: window.from, $lt: window.to },
            },
          },
          {
            $group: {
              _id: '$amountPaid.currency',
              orders: { $sum: 1 },
              gross: { $sum: '$amountPaid.amount' },
              refunds: { $sum: { $ifNull: ['$refundedAmount.amount', 0] } },
            },
          },
        ])
        .toArray();
      out.paypal = rows.map((r) => ({ currency: r._id ?? 'AED', orders: r.orders, gross: round(r.gross), refunds: round(r.refunds) }));
    }
    return out;
  } finally {
    await conn.close();
  }
}

async function flyCosts(gaps) {
  let apps;
  try {
    apps = JSON.parse((await run$('fly', ['apps', 'list', '--json'], { maxBuffer: 1 << 24 })).stdout);
  } catch {
    gaps.push('Fly: the fly CLI is missing or not signed in, so hosting cost is unknown');
    return [];
  }
  const rows = [];
  for (const app of apps) {
    const name = app.Name ?? app.name;
    if (!name || name.startsWith('fly-builder')) continue;
    let machines;
    try {
      machines = JSON.parse((await run$('fly', ['machines', 'list', '-a', name, '--json'], { maxBuffer: 1 << 24 })).stdout);
    } catch {
      gaps.push(`Fly: could not list machines for ${name}`);
      continue;
    }
    let usd = 0;
    let running = 0;
    for (const m of machines) {
      if (m.state !== 'started') continue;
      running += 1;
      const g = m.config?.guest ?? {};
      const sizeKey = `${g.cpu_kind ?? 'shared'}:${g.cpus ?? 1}:${g.memory_mb ?? 256}`;
      const base = FLY.usdPerMonthIad[sizeKey];
      if (base == null) {
        gaps.push(`Fly: no price for ${sizeKey} (${name})`);
        continue;
      }
      const mult = FLY.regionMultiplier[m.region];
      if (mult == null) gaps.push(`Fly: no region multiplier for ${m.region} (${name}); priced as iad`);
      usd += base * (mult ?? 1);
    }
    const brand = FLY.otherApps.includes(name)
      ? 'other'
      : (BRANDS.find((b) => name.startsWith(`${b.key}-`))?.key ?? 'other');
    rows.push({ app: name, brand, running, usd: round(usd) });
  }
  return rows;
}

async function anthropicCosts(envs, window, gaps) {
  const adminKey = process.env.ANTHROPIC_ADMIN_API_KEY;
  if (!adminKey) {
    gaps.push('Anthropic: set ANTHROPIC_ADMIN_API_KEY to read API spend');
    return null;
  }
  const headers = {
    'x-api-key': adminKey,
    'anthropic-version': '2023-06-01',
    'anthropic-beta': 'analytics-usage-cost-2026-08-24',
  };
  const byKeyId = {};
  let page = null;
  for (;;) {
    const qs = new URLSearchParams({
      starting_at: window.from.toISOString(),
      ending_at: window.to.toISOString(),
      'group_by[]': 'api_key_id',
      limit: '1000',
    });
    if (page) qs.set('page', page);
    const body = await getJson(`https://api.anthropic.com/v1/organizations/analytics/cost?${qs}`, headers, 'Anthropic cost');
    for (const row of body.data) {
      const id = row.group?.api_key_id ?? 'none';
      byKeyId[id] = (byKeyId[id] ?? 0) + Number(row.cost.amount) / 100;
    }
    if (!body.has_more) break;
    page = body.next_page;
  }
  const hints = {};
  let after = null;
  for (;;) {
    const qs = new URLSearchParams({ limit: '100' });
    if (after) qs.set('after_id', after);
    const body = await getJson(`https://api.anthropic.com/v1/organizations/api_keys?${qs}`, headers, 'Anthropic keys');
    for (const k of body.data) hints[k.id] = k.partial_key_hint ?? '';
    if (!body.has_more) break;
    after = body.last_id;
  }
  const groups = groupByKey(envs, 'ANTHROPIC_API_KEY');
  const rows = [];
  for (const [keyId, usd] of Object.entries(byKeyId)) {
    const tail = (hints[keyId] ?? '').split('...').at(-1);
    const group = tail ? groups.find((g) => g.secret.endsWith(tail)) : null;
    rows.push({ brands: group ? group.brands : ['other'], usd: round(usd) });
  }
  return rows;
}

async function vendorCosts(envs, gaps) {
  const rows = [];
  const attempt = async (vendor, fn) => {
    try {
      await fn();
    } catch (err) {
      gaps.push(`${vendor}: ${err.message}`);
    }
  };

  for (const g of groupByKey(envs, 'SERPAPI_API_KEY')) {
    await attempt('SerpAPI', async () => {
      const a = await getJson(`https://serpapi.com/account.json?api_key=${encodeURIComponent(g.secret)}`, {}, 'SerpAPI');
      rows.push({
        vendor: 'SerpAPI',
        plan: a.plan_name,
        usage: `${a.this_month_usage ?? '?'} of ${a.searches_per_month ?? '?'} searches this month`,
        usd: Number(a.plan_monthly_price ?? 0),
        brands: g.brands,
      });
    });
  }

  for (const g of groupByKey(envs, 'AIRLABS_API_KEY')) {
    await attempt('AirLabs', async () => {
      const a = await getJson(`https://airlabs.co/api/v9/ping?api_key=${encodeURIComponent(g.secret)}`, {}, 'AirLabs');
      const key = a.request?.key ?? a.key ?? {};
      const type = String(key.type ?? 'unknown').toLowerCase();
      const usd = AIRLABS_USD_BY_TYPE[type] ?? null;
      if (usd == null) gaps.push(`AirLabs: no price set for plan "${type}"`);
      rows.push({ vendor: 'AirLabs', plan: type, usage: key.expired ? `expires ${key.expired}` : '', usd, brands: g.brands });
    });
  }

  for (const g of groupByKey(envs, 'BREVO_API_KEY')) {
    await attempt('Brevo', async () => {
      const a = await getJson('https://api.brevo.com/v3/account', { 'api-key': g.secret, accept: 'application/json' }, 'Brevo');
      const plans = a.plan ?? [];
      const paid = plans.some((p) => p.type && p.type !== 'free');
      const company = a.companyName ?? 'unknown';
      let usd = paid ? (BREVO_USD_BY_COMPANY[company] ?? null) : 0;
      if (usd == null) gaps.push(`Brevo: paid plan on "${company}" has no price in config`);
      rows.push({
        vendor: 'Brevo',
        plan: `${company}: ${plans.map((p) => `${p.type}${p.credits != null ? ` (${p.credits} credits left)` : ''}`).join(', ')}`,
        usd,
        brands: g.brands,
      });
    });
  }

  const cloudGroups = new Map();
  for (const [brand, env] of Object.entries(envs)) {
    if (!env?.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) continue;
    const id = fingerprint(`${env.CLOUDINARY_CLOUD_NAME}:${env.CLOUDINARY_API_KEY}`);
    if (!cloudGroups.has(id)) cloudGroups.set(id, { env, brands: [] });
    cloudGroups.get(id).brands.push(brand);
  }
  for (const g of cloudGroups.values()) {
    await attempt('Cloudinary', async () => {
      const auth = Buffer.from(`${g.env.CLOUDINARY_API_KEY}:${g.env.CLOUDINARY_API_SECRET}`).toString('base64');
      const a = await getJson(
        `https://api.cloudinary.com/v1_1/${g.env.CLOUDINARY_CLOUD_NAME}/usage`,
        { Authorization: `Basic ${auth}` },
        'Cloudinary',
      );
      const usd = CLOUDINARY_USD_BY_PLAN[a.plan] ?? null;
      if (usd == null) gaps.push(`Cloudinary: no price set for plan "${a.plan}"`);
      const credits = a.credits ? `${a.credits.usage ?? '?'} of ${a.credits.limit ?? '?'} credits` : '';
      rows.push({ vendor: 'Cloudinary', plan: a.plan, usage: credits, usd, brands: g.brands });
    });
  }

  return rows;
}

function allocate(rows, brands) {
  const per = Object.fromEntries([...brands, 'other'].map((b) => [b, {}]));
  for (const row of rows) {
    if (row.usd == null || !row.brands.length) continue;
    const share = row.usd / row.brands.length;
    for (const b of row.brands) {
      const bucket = per[b] ?? per.other;
      bucket[row.vendor] = round((bucket[row.vendor] ?? 0) + share);
    }
  }
  return per;
}

function summariseRevenue(rev, gaps) {
  let grossUsd = 0;
  let netUsd = 0;
  for (const [cur, s] of Object.entries(rev.stripe ?? {})) {
    grossUsd += toUsd(s.gross, cur, gaps);
    netUsd += toUsd(s.net, cur, gaps);
  }
  for (const p of rev.paypal ?? []) {
    grossUsd += toUsd(p.gross, p.currency, gaps);
    netUsd += toUsd(p.gross - p.refunds, p.currency, gaps);
  }
  let commissionUsd = 0;
  for (const i of rev.insurance ?? []) commissionUsd += toUsd(i.premium * INSURANCE_COMMISSION_RATE, i.currency, gaps);
  return { grossUsd: round(grossUsd), netUsd: round(netUsd), insuranceCommissionUsd: round(commissionUsd) };
}

export async function run({ dryRun = false, argv = [] }) {
  const period = flagValue(argv, 'period', previousMonth());
  const window = monthWindow(period);
  const outPath = resolve(flagValue(argv, 'out', `monthly-accounting-${period}.json`));
  const gaps = [];
  const brandKeys = BRANDS.map((b) => b.key);

  const envs = {};
  for (const brand of BRANDS) {
    if (dryRun) continue;
    const env = loadBrandEnv(brand);
    if (env == null) gaps.push(`${brand.name}: no .env.production at apps/${brand.backend}`);
    envs[brand.key] = env ?? {};
  }

  const revenue = Object.fromEntries(brandKeys.map((k) => [k, {}]));
  const vendorRows = [];

  if (!dryRun) {
    for (const g of groupByKey(envs, 'STRIPE_SECRET_KEY')) {
      const owner = g.brands[0];
      try {
        revenue[owner].stripe = await stripeMonth(g.secret, window);
        if (g.brands.length > 1) revenue[owner].stripeSharedWith = g.brands.slice(1);
      } catch (err) {
        gaps.push(`Stripe (${g.brands.join(', ')}): ${err.message}`);
      }
    }
    for (const brand of BRANDS) {
      if (!brand.insurance && !brand.paypalTickets) continue;
      const uri = envs[brand.key]?.MONGO_URI;
      if (!uri) {
        gaps.push(`${brand.name}: no MONGO_URI, insurance and PayPal revenue skipped`);
        continue;
      }
      try {
        Object.assign(revenue[brand.key], await mongoMonth(brand, uri, window));
      } catch (err) {
        gaps.push(`${brand.name} Mongo: ${err.message.split('\n')[0]}`);
      }
    }
    if (!revenue.picturesk.stripe) gaps.push('Picturesk: set PICTURESK_STRIPE_SECRET_KEY to include its Stripe revenue');

    vendorRows.push(...(await vendorCosts(envs, gaps)));

    const fly = await flyCosts(gaps);
    for (const f of fly) vendorRows.push({ vendor: 'Fly.io', plan: f.app, usage: `${f.running} running`, usd: f.usd, brands: [f.brand] });

    try {
      const anthropic = await anthropicCosts(envs, window, gaps);
      for (const a of anthropic ?? []) vendorRows.push({ vendor: 'Anthropic', plan: 'API usage', usd: a.usd, brands: a.brands });
    } catch (err) {
      gaps.push(`Anthropic: ${err.message}`);
    }
  } else {
    gaps.push('Dry run: no Stripe, Mongo, vendor or Fly calls were made');
  }

  for (const m of MANUAL_COSTS) {
    vendorRows.push({ vendor: m.vendor, plan: 'manual', usd: m.usd, brands: m.brands });
    if (m.usd == null) gaps.push(`${m.vendor}: monthly price not set in jobs/monthly-accounting/config.mjs`);
  }

  const costs = allocate(vendorRows, brandKeys);
  const brands = {};
  for (const brand of [...BRANDS, { key: 'other', name: 'Other' }]) {
    const rev = revenue[brand.key] ?? {};
    const totals = summariseRevenue(rev, gaps);
    const costUsd = round(Object.values(costs[brand.key] ?? {}).reduce((a, b) => a + b, 0));
    const incomeUsd = round(totals.netUsd + totals.insuranceCommissionUsd);
    brands[brand.key] = {
      name: brand.name,
      revenue: rev,
      ...totals,
      incomeUsd,
      costsUsd: costs[brand.key] ?? {},
      costTotalUsd: costUsd,
      contributionUsd: round(incomeUsd - costUsd),
      contributionAed: round((incomeUsd - costUsd) * AED_PER_USD),
    };
  }

  const vendorTotals = {};
  for (const r of vendorRows) if (r.usd != null) vendorTotals[r.vendor] = round((vendorTotals[r.vendor] ?? 0) + r.usd);

  const report = {
    period,
    window: { from: window.from.toISOString(), to: window.to.toISOString() },
    generatedAt: new Date().toISOString(),
    dryRun,
    fx: { AED_PER_USD, USD_PER_UNIT },
    assumptions: [
      'Stripe figures are balance transactions created in the month (UTC), excluding payouts and transfers',
      `Insurance income is ${INSURANCE_COMMISSION_RATE * 100}% of PAID and ISSUED premiums created in the month (UTC)`,
      'PayPal ticket revenue is read from the brand database, not from PayPal',
      'Shared vendor accounts are split evenly across the brands holding the same key',
      'Fly cost is an estimate from running machine sizes and list prices, excluding volumes, bandwidth and stopped machines',
      'Ad spend is not included here; the ads review adds it',
    ],
    brands,
    vendors: vendorRows.map(({ vendor, plan, usage, usd, brands: b }) => ({ vendor, plan, usage: usage ?? '', usd, brands: b })),
    vendorTotalsUsd: vendorTotals,
    totals: {
      incomeUsd: round(Object.values(brands).reduce((a, b) => a + b.incomeUsd, 0)),
      costUsd: round(Object.values(vendorTotals).reduce((a, b) => a + b, 0)),
    },
    gaps: [...new Set(gaps)],
  };
  report.totals.contributionUsd = round(report.totals.incomeUsd - report.totals.costUsd);
  report.totals.contributionAed = round(report.totals.contributionUsd * AED_PER_USD);

  await writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`  period ${period} | income $${report.totals.incomeUsd} | tracked costs $${report.totals.costUsd} | gaps ${report.gaps.length}`);
  console.log(`  wrote ${outPath}`);
}
