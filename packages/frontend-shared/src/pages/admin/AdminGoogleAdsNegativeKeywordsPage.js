'use client';

import { useId, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Check, Plus, Trash2 } from 'lucide-react';
import AdsKeywordEditor from '../../components/admin/AdsKeywordEditor';
import { ConfirmSheet } from '../../components/admin/AdsCampaignParts';
import { labelCls } from '../../components/admin/AdsFormParts';
import { inputFieldCls } from '../../components/admin/formClasses';
import { getGoogleNegativesApi, googleNegativeActions } from '../../services/apiGoogleAds';

const QUERY_KEY = ['google-negatives'];
const sectionLabel = 'px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400';

function Row({ label, sub, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full flex items-center gap-2 min-h-[38px] py-2 px-3 rounded-lg text-left text-[13.5px] transition-colors ${
        selected ? 'bg-primary-50 text-primary-700 font-semibold' : 'text-gray-700 hover:bg-gray-50'
      }`}
    >
      <span className="flex-1 truncate">{label}</span>
      <span className="shrink-0 text-xs text-gray-400 tabular-nums">{sub}</span>
    </button>
  );
}

function draftFor(data, selected) {
  if (!data || !selected) return null;
  if (selected.kind === 'list') {
    const list = data.lists.find((l) => l.id === selected.id);
    return list && { name: list.name, keywords: list.keywords, campaignIds: list.campaignIds };
  }
  const campaign = data.campaigns.find((c) => c.id === selected.id);
  return campaign && { keywords: campaign.keywords };
}

function Editor({ data, selected, actions, onDeleted }) {
  const uid = useId();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() => draftFor(data, selected));
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  if (!draft) return <p className="text-sm text-gray-500">Pick a list or a campaign.</p>;
  const isList = selected.kind === 'list';
  const campaign = !isList && data.campaigns.find((c) => c.id === selected.id);

  async function run(work, done) {
    setSaving(true);
    try {
      const result = await work();
      toast.success(done(result));
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    } catch (err) {
      toast.error(err.message || 'Google did not accept the changes', { duration: 10000 });
    } finally {
      setSaving(false);
    }
  }

  const save = () =>
    run(
      () => (isList ? actions.saveList(selected.id, draft) : actions.saveCampaign(selected.id, draft.keywords)),
      (r) => (r?.changes ? 'Saved.' : 'Nothing to save.'),
    );

  const remove = () => {
    setConfirmingDelete(false);
    run(
      () => actions.deleteList(selected.id),
      () => 'List deleted.',
    ).then(onDeleted);
  };

  const toggleCampaign = (id) =>
    setDraft((d) => ({
      ...d,
      campaignIds: d.campaignIds.includes(id) ? d.campaignIds.filter((c) => c !== id) : [...d.campaignIds, id],
    }));

  return (
    <div className="flex flex-col gap-6">
      {isList ? (
        <div className="flex flex-col gap-1.5 max-w-md">
          <label htmlFor={`${uid}-name`} className={labelCls}>
            List name
          </label>
          <input
            id={`${uid}-name`}
            value={draft.name}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            className={`${inputFieldCls} h-11`}
          />
        </div>
      ) : (
        <div>
          <h3 className="text-base font-semibold text-gray-900">{campaign.name}</h3>
          <p className="text-xs text-gray-500 mt-0.5">Negative keywords that only apply to this campaign.</p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span className={labelCls}>Searches to exclude</span>
        <AdsKeywordEditor id={`${uid}-keywords`} keywords={draft.keywords} onChange={(keywords) => setDraft((d) => ({ ...d, keywords }))} />
      </div>

      {isList && (
        <fieldset className="flex flex-col gap-2">
          <legend className={`${labelCls} mb-2`}>Used by</legend>
          {data.campaigns.length === 0 && <p className="text-sm text-gray-500">No campaigns yet.</p>}
          <div className="flex flex-col gap-1">
            {data.campaigns.map((c) => {
              const on = draft.campaignIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggleCampaign(c.id)}
                  className="flex items-center gap-2.5 py-1.5 text-left text-sm text-gray-700"
                >
                  <span
                    className={`w-[18px] h-[18px] rounded-[5px] flex items-center justify-center shrink-0 transition-colors ${
                      on ? 'bg-primary-700 text-white' : 'border border-gray-300 bg-white'
                    }`}
                  >
                    {on && <Check size={13} strokeWidth={3} />}
                  </span>
                  <span className="truncate">{c.name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-100">
        {isList ? (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 size={15} />
            Delete list
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="h-11 px-5 rounded-full bg-primary-700 hover:bg-primary-800 text-white text-sm font-semibold transition-colors disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>

      {confirmingDelete && (
        <ConfirmSheet title="Delete this list?" button="Delete" buttonCls="bg-red-600 hover:bg-red-700" onConfirm={remove} onClose={() => setConfirmingDelete(false)}>
          <p className="text-sm text-gray-600">
            Campaigns using <span className="font-medium text-gray-900">{draft.name}</span> stop excluding its searches straight away.
          </p>
        </ConfirmSheet>
      )}
    </div>
  );
}

export default function AdminGoogleAdsNegativeKeywordsPage() {
  const queryClient = useQueryClient();
  const { data, error, dataUpdatedAt } = useQuery({ queryKey: QUERY_KEY, queryFn: getGoogleNegativesApi, retry: false, refetchOnWindowFocus: false });
  const [selected, setSelected] = useState(null);
  const current = selected ?? (data?.lists[0] ? { kind: 'list', id: data.lists[0].id } : data?.campaigns[0] ? { kind: 'campaign', id: data.campaigns[0].id } : null);

  async function newList() {
    try {
      const list = await googleNegativeActions.createList(`New list ${(data?.lists.length ?? 0) + 1}`);
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      setSelected({ kind: 'list', id: list.id });
    } catch (err) {
      toast.error(err.message || 'Google did not create the list');
    }
  }

  return (
    <div className="w-full space-y-5">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Negative keywords</h2>
        <p className="text-sm text-gray-500 mt-0.5">Searches your Google ads should never show for.</p>
      </div>

      {!data ? (
        <p className="py-16 text-center text-sm text-gray-500">{error ? error.message : 'Loading…'}</p>
      ) : (
        <div className="flex flex-col md:flex-row rounded-2xl border border-gray-200 bg-white overflow-hidden">
          <aside className="md:w-64 shrink-0 p-3 md:py-4 border-b md:border-b-0 md:border-r border-gray-200 flex flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <p className={sectionLabel}>Lists</p>
              {data.lists.map((l) => (
                <Row
                  key={l.id}
                  label={l.name}
                  sub={l.keywords.length}
                  selected={current?.kind === 'list' && current.id === l.id}
                  onSelect={() => setSelected({ kind: 'list', id: l.id })}
                />
              ))}
              <button
                type="button"
                onClick={newList}
                className="mt-1 h-[38px] inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-primary-200 text-primary-700 text-[13px] font-semibold hover:bg-primary-50 transition-colors"
              >
                <Plus size={14} />
                List
              </button>
            </div>
            <div className="flex flex-col gap-0.5">
              <p className={sectionLabel}>Only one campaign</p>
              {data.campaigns.map((c) => (
                <Row
                  key={c.id}
                  label={c.name}
                  sub={c.keywords.length}
                  selected={current?.kind === 'campaign' && current.id === c.id}
                  onSelect={() => setSelected({ kind: 'campaign', id: c.id })}
                />
              ))}
            </div>
          </aside>
          <div className="flex-1 min-w-0 p-5 md:p-8">
            <Editor
              key={`${current?.kind}:${current?.id}:${dataUpdatedAt}`}
              data={data}
              selected={current}
              actions={googleNegativeActions}
              onDeleted={() => setSelected(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
