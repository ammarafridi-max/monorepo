'use client';

import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import AdsDateRangeMenu from './AdsDateRangeMenu';
import { costPerSale } from './adsMetrics';
import { fmtInt, fmtMoneyCompact as fmtMoney } from './format';
import { inputFieldCls } from './formClasses';

const th = 'text-left text-xs font-medium text-gray-500 px-4 py-3 whitespace-nowrap';
const td = 'px-4 py-3 text-gray-600 whitespace-nowrap';

const written = ({ text, match }) => (match === 'phrase' ? `"${text}"` : match === 'exact' ? `[${text}]` : text);
const keywordKey = (groupId, k) => `${groupId}:${k.match}:${k.text.toLowerCase()}`;
const costPer = (spent, n, currency) => {
  const cost = costPerSale(spent, n);
  return cost == null ? '—' : fmtMoney(cost, currency);
};

function useRangeQuery(key, load, range) {
  return useQuery({
    queryKey: [...key, range.from, range.to],
    queryFn: () => load({ from: range.from, to: range.to }),
    placeholderData: keepPreviousData,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

function Header({ title, range, onRangeChange, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-gray-900 truncate">{title}</h3>
        <p className="text-xs text-gray-500 mt-0.5">{range.label}</p>
      </div>
      <div className="flex items-center gap-2">
        {children}
        <AdsDateRangeMenu range={range} onChange={onRangeChange} />
      </div>
    </div>
  );
}

function Table({ headers, children, empty }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead className="sticky top-0 bg-gray-50">
            <tr className="border-b border-gray-100">
              {headers.map((h) => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">{children}</tbody>
        </table>
      </div>
      {empty && <p className="px-4 py-8 text-center text-sm text-gray-500">{empty}</p>}
    </div>
  );
}

function Status({ data, error, children }) {
  if (data) return children;
  return <p className="py-10 text-center text-sm text-gray-500">{error ? error.message : 'Loading…'}</p>;
}

export function GoogleKeywordsPanel({ campaignId, loadKeywordStats, range, onRangeChange, campaignName, groups, selectedGroup, onSelectGroup }) {
  const { data, error, isFetching } = useRangeQuery(['google-keyword-stats', campaignId], (r) => loadKeywordStats(campaignId, r), range);
  const shown = (selectedGroup ? [selectedGroup] : groups).filter((g) => g.id);
  const stats = new Map((data?.keywords ?? []).map((k) => [keywordKey(k.adGroupId, k), k]));
  const rows = shown
    .flatMap((g) =>
      (g.keywords ?? []).map((k) => ({
        key: `${g.key}:${k.match}:${k.text}`,
        group: g,
        keyword: k,
        stats: stats.get(keywordKey(g.id, k)),
      })),
    )
    .sort((a, b) => (b.stats?.spent ?? 0) - (a.stats?.spent ?? 0));
  const currency = data?.currency;

  return (
    <div className={`flex flex-col gap-5 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
      <Header title={selectedGroup?.name || campaignName} range={range} onRangeChange={onRangeChange} />
      <Status data={data} error={error}>
        <Table
          headers={['Keyword', ...(selectedGroup ? [] : ['Ad group']), 'Clicks', 'Spent', 'Conversions', 'Cost / conversion', 'Quality']}
          empty={rows.length ? null : 'No saved keywords here yet.'}
        >
          {rows.map(({ key, group, keyword, stats: s }) => (
            <tr key={key} className="hover:bg-gray-50/60 transition-colors">
              <td className="px-4 py-3 font-medium text-gray-900 max-w-[280px] truncate">{written(keyword)}</td>
              {!selectedGroup && (
                <td className={`${td} max-w-[200px]`}>
                  <button type="button" onClick={() => onSelectGroup(group.key)} className="truncate max-w-full hover:text-primary-700">
                    {group.name}
                  </button>
                </td>
              )}
              <td className={td}>{fmtInt(s?.clicks ?? 0)}</td>
              <td className={`${td} text-gray-900`}>{fmtMoney(s?.spent ?? 0, currency)}</td>
              <td className={td}>{fmtInt(Math.round(s?.conversions ?? 0))}</td>
              <td className={td}>{costPer(s?.spent ?? 0, s?.conversions ?? 0, currency)}</td>
              <td className={td}>{s?.qualityScore ? `${s.qualityScore} / 10` : '—'}</td>
            </tr>
          ))}
        </Table>
      </Status>
    </div>
  );
}

const TERM_LABELS = { added: 'Keyword', excluded: 'Excluded' };

export function GoogleSearchTermsPanel({
  campaignId,
  loadSearchTerms,
  excludeSearch,
  range,
  onRangeChange,
  campaignName,
  groups,
  selectedGroup,
  onAddKeyword,
}) {
  const queryClient = useQueryClient();
  const queryKey = ['google-search-terms', campaignId];
  const { data, error, isFetching } = useRangeQuery(queryKey, (r) => loadSearchTerms(campaignId, r), range);
  const [filter, setFilter] = useState('');
  const [excluded, setExcluded] = useState(() => new Set());
  const [busy, setBusy] = useState(null);
  const groupById = new Map(groups.filter((g) => g.id).map((g) => [g.id, g]));
  const needle = filter.trim().toLowerCase();
  const terms = (data?.terms ?? []).filter(
    (t) => (!selectedGroup || t.adGroupId === selectedGroup.id) && (!needle || t.term.includes(needle)),
  );
  const currency = data?.currency;

  const inBuilder = (t) =>
    groupById.get(t.adGroupId)?.keywords?.some((k) => k.text.toLowerCase() === t.term && k.match === 'exact');

  async function exclude(t) {
    setBusy(t.term);
    try {
      await excludeSearch(campaignId, { text: t.term, match: 'exact' });
      setExcluded((current) => new Set(current).add(t.term));
      toast.success(`Excluded [${t.term}] from this campaign`);
      queryClient.invalidateQueries({ queryKey });
    } catch (err) {
      toast.error(err.message || 'Google did not accept that');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={`flex flex-col gap-5 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
      <Header title={selectedGroup?.name || campaignName} range={range} onRangeChange={onRangeChange}>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Find a search"
          aria-label="Find a search"
          className={`${inputFieldCls} h-9 w-44 text-sm`}
        />
      </Header>
      <Status data={data} error={error}>
        <Table
          headers={['What people searched', ...(selectedGroup ? [] : ['Ad group']), 'Clicks', 'Spent', 'Conversions', '']}
          empty={terms.length ? null : needle ? 'No searches match that.' : 'No searches in this period.'}
        >
          {terms.map((t) => {
            const state = excluded.has(t.term) ? 'excluded' : t.status;
            const added = inBuilder(t);
            return (
              <tr key={`${t.adGroupId}:${t.term}`} className="group hover:bg-gray-50/60 transition-colors">
                <td className="px-4 py-3 font-medium text-gray-900 max-w-[300px] truncate">{t.term}</td>
                {!selectedGroup && <td className={`${td} max-w-[200px] truncate`}>{t.adGroupName}</td>}
                <td className={td}>{fmtInt(t.clicks)}</td>
                <td className={`${td} text-gray-900`}>{fmtMoney(t.spent, currency)}</td>
                <td className={td}>{fmtInt(Math.round(t.conversions))}</td>
                <td className="px-4 py-2 text-right whitespace-nowrap">
                  {TERM_LABELS[state] ? (
                    <span className="text-xs font-medium text-gray-400">{TERM_LABELS[state]}</span>
                  ) : added ? (
                    <span className="text-xs font-medium text-primary-700">Added. Save to apply.</span>
                  ) : (
                    <span className="inline-flex gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      {groupById.has(t.adGroupId) && (
                        <button
                          type="button"
                          onClick={() => onAddKeyword(t.adGroupId, { text: t.term, match: 'exact' })}
                          className="h-7 px-2.5 rounded-full text-xs font-semibold text-primary-700 hover:bg-primary-50"
                        >
                          Add as keyword
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy === t.term}
                        onClick={() => exclude(t)}
                        className="h-7 px-2.5 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                      >
                        {busy === t.term ? 'Excluding…' : 'Exclude'}
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      </Status>
    </div>
  );
}

export function googleCampaignTabs({ campaignId, loadKeywordStats, loadSearchTerms, excludeSearch }) {
  return [
    ...(loadKeywordStats
      ? [{ value: 'keywords', label: 'Keywords', render: (props) => <GoogleKeywordsPanel {...props} campaignId={campaignId} loadKeywordStats={loadKeywordStats} /> }]
      : []),
    ...(loadSearchTerms
      ? [
          {
            value: 'search-queries',
            label: 'Search queries',
            render: (props) => (
              <GoogleSearchTermsPanel {...props} campaignId={campaignId} loadSearchTerms={loadSearchTerms} excludeSearch={excludeSearch} />
            ),
          },
        ]
      : []),
  ];
}
