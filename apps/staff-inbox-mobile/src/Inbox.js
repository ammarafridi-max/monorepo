import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { pagePath, withQuery } from './api.js';
import { Bell, BellOff, Check, CheckCheck, Tags, X } from 'lucide-react-native';
import { Avatar, Button, ErrorNote, Loading, SearchIcon, TextButton, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePage } from './usePage.js';
import { listTime } from './time.js';
import { TagRow, useTagColor } from './tags.js';
import { BulkTagPicker } from './TagPicker.js';

function Chip({ label, active, onPress }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
      style={[local.chip, active && local.chipActive]}>
      <Text style={[local.chipText, active && local.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function TagChip({ tag, active, onPress }) {
  const local = useStyles(makeLocal);
  const { background, foreground } = useTagColor(tag.color);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`Tag ${tag.name}`} onPress={onPress}
      style={[local.chip, { flexDirection: 'row', alignItems: 'center', gap: 5 }, active && { backgroundColor: background, borderColor: foreground }]}>
      <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: foreground }} />
      <Text style={[local.chipText, active && { color: foreground, fontWeight: '700' }]}>{tag.name}</Text>
    </Pressable>
  );
}

function ConversationRow({ item, onPress, onLongPress, selecting, selected }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const unread = item.unreadCount > 0;
  const title = item.name || item.phone || 'WhatsApp contact';
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400}
      accessibilityRole={selecting ? 'checkbox' : 'button'} accessibilityState={selecting ? { checked: selected } : undefined}
      accessibilityHint={selecting ? undefined : 'Long press to select chats'}
      accessibilityLabel={`${title}${item.muted ? ', muted' : ''}${unread ? `, ${item.unreadCount} unread` : ''}`}
      style={({ pressed }) => [local.row, (pressed || selected) && { backgroundColor: colors.wash }]}>
      {selected ? (
        <View style={local.selectedMark}><Check size={22} color={colors.onTeal} strokeWidth={2.6} /></View>
      ) : <Avatar label={item.name ? Array.from(item.name.trim())[0].toUpperCase() : item.phone ? '+' : '?'} size={42} />}
      <View style={local.rowBody}>
        <View style={local.rowTop}>
          <Text numberOfLines={1} style={local.name}>{title}</Text>
          {item.tags?.length > 0 && <TagRow tags={item.tags} />}
          {item.muted && <BellOff size={13} color={colors.muted} strokeWidth={2.2} style={{ marginLeft: 'auto' }} />}
          <Text style={[local.time, item.muted && { marginLeft: 0 }, unread && local.timeUnread]}>{listTime(item.lastMessageAt)}</Text>
        </View>
        <View style={local.rowBottom}>
          {item.previewRead && <CheckCheck size={15} color={colors.tealText} strokeWidth={2.2} accessibilityLabel="Read by recipient" />}
          <Text numberOfLines={1} style={[local.preview, unread && local.previewUnread]}>{item.preview || 'Attachment'}</Text>
          {unread && <View style={local.badge}><Text style={local.badgeText}>{item.unreadCount}</Text></View>}
        </View>
      </View>
    </Pressable>
  );
}

export default function Inbox({ api, openThread, pushState, enablePush }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const [searchOpen, setSearchOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [tagFilter, setTagFilter] = useState(null);
  const [tags, setTags] = useState([]);
  const [selected, setSelected] = useState(() => new Set());
  const [tagging, setTagging] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNote, setBulkNote] = useState(null);
  const loadTags = useCallback(() => {
    api('/tags').then((result) => {
      setTags(result.items);
      setTagFilter((current) => (current && !result.items.some((tag) => tag.id === current) ? null : current));
    }).catch(() => {});
  }, [api]);
  useEffect(() => { loadTags(); }, [loadTags]);
  useEffect(() => {
    const timeout = setTimeout(() => setSearch(draft), 300);
    return () => clearTimeout(timeout);
  }, [draft]);

  const load = useCallback((cursor) => search.trim()
    ? api('/conversations/search', {
      method: 'POST', body: { search: search.trim(), cursor, unread: unreadOnly, ...(tagFilter && { tag: tagFilter }) },
    })
    : api(pagePath(withQuery('/conversations', { unread: unreadOnly ? '1' : undefined, tag: tagFilter }), { cursor })),
  [api, search, unreadOnly, tagFilter]);
  const { data, error, request, loadingMore, refreshing } = usePage(load);
  const selecting = selected.size > 0;
  const selectedItems = (data?.items ?? []).filter((item) => selected.has(item.id));
  const allMuted = selectedItems.length > 0 && selectedItems.every((item) => item.muted);

  useEffect(() => { setSelected(new Set()); }, [search, unreadOnly, tagFilter]);

  useEffect(() => {
    if (!selecting) return undefined;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { setSelected(new Set()); return true; });
    return () => listener.remove();
  }, [selecting]);

  function toggleSelected(id) {
    setBulkNote(null);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else if (next.size < 100) next.add(id);
      return next;
    });
  }

  function finishBulk(result) {
    setSelected(new Set());
    setTagging(false);
    setBulkNote(result?.skipped ? `${result.skipped} chat${result.skipped === 1 ? ' has' : 's have'} 10 tags already, so ${result.skipped === 1 ? 'it was' : 'they were'} left as is.` : null);
    void request({ manual: true });
  }

  async function bulkMute(mute) {
    setBulkBusy(true);
    setBulkNote(null);
    try {
      finishBulk(await api('/conversations/bulk', { method: 'POST', body: { ids: selectedItems.map((item) => item.id), mute } }));
    } catch (err) {
      setBulkNote(err.message);
    } finally {
      setBulkBusy(false);
    }
  }

  function toggleSearch() {
    if (searchOpen) {
      setDraft('');
      setSearch('');
    }
    setSearchOpen(!searchOpen);
  }

  const unreadCount = data?.unreadCount ?? 0;
  const emptyText = search ? 'No matching conversations.'
    : tagFilter ? 'No chats with this tag.'
    : unreadOnly ? 'You are all caught up.' : 'Incoming WhatsApp messages will appear here.';
  return (
    <View style={styles.page}>
      <View style={local.header}>
        {selecting ? (
          <View style={local.heading}>
            <Pressable accessibilityRole="button" accessibilityLabel="Cancel selection" hitSlop={10} onPress={() => setSelected(new Set())} style={local.searchButton}>
              <X size={20} color={colors.ink} strokeWidth={2} />
            </Pressable>
            <Text accessibilityRole="header" style={[styles.title, { flex: 1 }]}>{selected.size} selected</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={allMuted ? 'Unmute selected chats' : 'Mute selected chats'}
              disabled={bulkBusy || !selectedItems.length} hitSlop={8} onPress={() => bulkMute(!allMuted)} style={[local.searchButton, bulkBusy && { opacity: 0.5 }]}>
              {allMuted ? <Bell size={20} color={colors.ink} strokeWidth={2} /> : <BellOff size={20} color={colors.ink} strokeWidth={2} />}
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Change tags on selected chats"
              disabled={bulkBusy || !selectedItems.length} hitSlop={8} onPress={() => setTagging(true)} style={[local.searchButton, bulkBusy && { opacity: 0.5 }]}>
              <Tags size={20} color={colors.ink} strokeWidth={2} />
            </Pressable>
          </View>
        ) : (
        <View style={local.heading}>
          <Text accessibilityRole="header" style={styles.title}>Chats</Text>
          {unreadCount > 0 && <View style={local.newPill}><Text style={local.newText}>{unreadCount} new</Text></View>}
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? 'Close search' : 'Search conversations'}
            accessibilityState={{ expanded: searchOpen }} onPress={toggleSearch} hitSlop={10} style={local.searchButton}>
            {searchOpen ? <X size={19} color={colors.ink} strokeWidth={2} /> : <SearchIcon size={19} />}
          </Pressable>
        </View>
        )}
        {bulkNote && <Text style={styles.muted}>{bulkNote}</Text>}
        {searchOpen && (
          <TextInput style={[styles.input, local.search]} value={draft} onChangeText={setDraft} maxLength={100} autoFocus
            accessibilityLabel="Search conversations by name or phone" placeholder="Search by name or phone"
            placeholderTextColor={colors.muted} autoCorrect={false} clearButtonMode="while-editing" />
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={local.chips} style={local.chipScroll}>
          <Chip label="All" active={!unreadOnly && !tagFilter} onPress={() => { setUnreadOnly(false); setTagFilter(null); }} />
          <Chip label="Unread" active={unreadOnly} onPress={() => setUnreadOnly((current) => !current)} />
          {tags.map((tag) => (
            <TagChip key={tag.id} tag={tag} active={tagFilter === tag.id}
              onPress={() => setTagFilter((current) => (current === tag.id ? null : tag.id))} />
          ))}
        </ScrollView>
        {['disabled', 'settings', 'error'].includes(pushState) && (
          <View style={local.pushNote}>
            <Text style={[styles.muted, { flex: 1 }]}>Turn on notifications to hear about new chats.</Text>
            <TextButton title={pushState === 'settings' ? 'Settings' : 'Turn on'}
              onPress={pushState === 'settings' ? () => { void Linking.openSettings(); } : enablePush} />
          </View>
        )}
      </View>
      {error && <View style={{ paddingHorizontal: 20 }}><ErrorNote error={error.message} retry={() => request({ manual: true })} /></View>}
      {!data && !error ? <Loading /> : (
        <FlatList
          data={data?.items ?? []} keyExtractor={(row) => row.id}
          keyboardShouldPersistTaps="handled"
          refreshing={refreshing} onRefresh={() => { loadTags(); void request({ manual: true }); }}
          ItemSeparatorComponent={() => <View style={local.divider} />}
          ListEmptyComponent={data && <Text style={styles.empty}>{emptyText}</Text>}
          ListFooterComponent={data?.nextCursor && (
            <View style={{ padding: 20 }}>
              <Button title="Load more" secondary busy={loadingMore} onPress={() => request({ more: true })} />
            </View>
          )}
          renderItem={({ item }) => (
            <ConversationRow item={item} selecting={selecting} selected={selected.has(item.id)}
              onPress={() => (selecting ? toggleSelected(item.id) : openThread(item.id))}
              onLongPress={() => toggleSelected(item.id)} />
          )}
        />
      )}
      <BulkTagPicker visible={tagging} api={api} items={selectedItems} onClose={() => setTagging(false)} onDone={finishBulk} />
    </View>
  );
}

const makeLocal = (colors) => ({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10, gap: 14 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  newPill: { backgroundColor: colors.wash, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 },
  newText: { color: colors.tealText, fontSize: 14, fontWeight: '700' },
  searchButton: { width: 30, height: 40, alignItems: 'center', justifyContent: 'center' },
  search: { height: 48 },
  chips: { flexDirection: 'row', gap: 6, paddingHorizontal: 20 },
  chipScroll: { marginHorizontal: -20, flexGrow: 0 },
  chip: {
    borderRadius: 13, paddingHorizontal: 10, height: 26, justifyContent: 'center',
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  chipActive: { backgroundColor: colors.teal, borderColor: colors.teal },
  chipText: { color: colors.muted, fontSize: 12.5, fontWeight: '500' },
  chipTextActive: { color: colors.onTeal, fontWeight: '700' },
  pushNote: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  rowBody: { flex: 1, gap: 3 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowBottom: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, color: colors.ink, fontSize: 15, fontWeight: '700' },
  time: { marginLeft: 'auto', paddingLeft: 2, color: colors.muted, fontSize: 12 },
  timeUnread: { color: colors.tealText, fontWeight: '600' },
  preview: { flex: 1, color: colors.muted, fontSize: 14 },
  previewUnread: { color: colors.ink },
  badge: {
    minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6,
    backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { color: colors.onTeal, fontSize: 12, fontWeight: '700' },
  selectedMark: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: colors.line, marginLeft: 74, marginRight: 20 },
});
