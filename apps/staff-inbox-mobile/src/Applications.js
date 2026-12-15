import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { applicationQueues, applicationStatus } from './labels.js';
import { Avatar, initialsOf, Pill, Progress } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';

function ApplicationRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const status = applicationStatus(item.status);
  const flags = [
    item.toReview > 0 && { label: `${item.toReview} to review`, tone: 'amber' },
    item.rejected > 0 && { label: `${item.rejected} rejected`, tone: 'danger' },
    item.escalated && { label: 'Escalated', tone: 'danger' },
    item.readyToSubmit && { label: 'Ready to submit', tone: 'success' },
    item.daysQuiet >= 5 && { label: `Quiet ${item.daysQuiet}d`, tone: 'muted' },
  ].filter(Boolean);
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <Avatar label={initialsOf(item.customer || item.country)} size={42} />
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{item.customer || 'Customer'}</Text>
          <Pill label={status.label} tone={status.tone} />
        </View>
        <Text numberOfLines={1} style={local.detail}>{item.ref} · {item.country}</Text>
        <View style={local.progressRow}>
          <View style={{ flex: 1 }}><Progress value={item.fileCompleteness} /></View>
          <Text style={local.percent}>{item.fileCompleteness}%</Text>
        </View>
        {flags.length > 0 && (
          <View style={local.flags}>{flags.map((flag) => <Pill key={flag.label} label={flag.label} tone={flag.tone} />)}</View>
        )}
      </View>
    </Pressable>
  );
}

export default function Applications({ api, openRecord }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const load = useCallback((page) => {
    return api(withQuery('/applications', { page, queue: filter, search: term }));
  }, [api, filter, term]);
  const list = usePagedList(load);

  return (
    <ListScreen
      title="Applications" list={list} filters={applicationQueues} filter={filter} setFilter={setFilter} filterLabel="Queue"
      search={search} setSearch={setSearch} searchLabel="Search by reference or country"
      emptyText={term ? 'No matching applications.' : 'Nothing in this queue.'}
      renderItem={({ item }) => <ApplicationRow item={item} onPress={() => openRecord({ type: 'application', id: item.id })} />}
    />
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  body: { flex: 1, gap: 5 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  percent: { color: colors.muted, fontSize: 11, fontWeight: '600', width: 32, textAlign: 'right' },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
