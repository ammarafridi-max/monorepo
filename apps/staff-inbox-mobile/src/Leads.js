import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { leadStatus, leadStatuses } from './labels.js';
import { listTime } from './time.js';
import { Avatar, initialsOf, Pill } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';

function LeadRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const status = leadStatus(item.status);
  const people = item.applicantCount === 1 ? '1 person' : `${item.applicantCount} people`;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <Avatar label={initialsOf(item.name)} size={42} />
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{item.name}</Text>
          <Text style={local.time}>{listTime(item.createdAt)}</Text>
        </View>
        <View style={local.bottom}>
          <Text numberOfLines={1} style={local.detail}>{[item.country, item.packageName, people].filter(Boolean).join(' · ')}</Text>
          <Pill label={status.label} tone={status.tone} />
        </View>
      </View>
    </Pressable>
  );
}

export default function Leads({ api, openRecord }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const load = useCallback((page) => {
    return api(withQuery('/leads', { page, status: filter === 'all' ? undefined : filter, search: term }));
  }, [api, filter, term]);
  const list = usePagedList(load);
  const counts = list.data?.counts ?? {};
  const totalCount = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const filters = [
    { key: 'all', label: 'All', count: list.data ? totalCount : undefined },
    ...leadStatuses.map(({ key, label }) => ({ key, label, count: list.data ? counts[key] ?? 0 : undefined })),
  ];

  return (
    <ListScreen
      title="Leads" list={list} filters={filters} filter={filter} setFilter={setFilter} filterLabel="Status"
      search={search} setSearch={setSearch} searchLabel="Search by name, email or phone"
      emptyText={term ? 'No matching leads.' : 'No leads here yet.'}
      renderItem={({ item }) => <LeadRow item={item} onPress={() => openRecord({ type: 'lead', id: item.id })} />}
    />
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  body: { flex: 1, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  time: { color: colors.muted, fontSize: 12 },
  detail: { flex: 1, color: colors.muted, fontSize: 13 },
});
