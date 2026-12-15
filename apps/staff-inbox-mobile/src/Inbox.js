import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { pagePath, withQuery } from './api.js';
import { CheckCheck, X } from 'lucide-react-native';
import { Avatar, Button, ErrorNote, Loading, SearchIcon, TextButton, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePage } from './usePage.js';
import { listTime } from './time.js';
import { TagRow, useTagColor } from './tags.js';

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

function ConversationRow({ item, onPress }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const unread = item.unreadCount > 0;
  const title = item.name || item.phone || 'WhatsApp contact';
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel={`${title}${unread ? `, ${item.unreadCount} unread` : ''}`}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <Avatar label={item.name ? Array.from(item.name.trim())[0].toUpperCase() : item.phone ? '+' : '?'} size={42} />
      <View style={local.rowBody}>
        <View style={local.rowTop}>
          <Text numberOfLines={1} style={local.name}>{title}</Text>
          {item.tags?.length > 0 && <TagRow tags={item.tags} />}
          <Text style={[local.time, unread && local.timeUnread]}>{listTime(item.lastMessageAt)}</Text>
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
        <View style={local.heading}>
          <Text accessibilityRole="header" style={local.title}>Chats</Text>
          {unreadCount > 0 && <View style={local.newPill}><Text style={local.newText}>{unreadCount} new</Text></View>}
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? 'Close search' : 'Search conversations'}
            accessibilityState={{ expanded: searchOpen }} onPress={toggleSearch} hitSlop={8} style={local.searchButton}>
            {searchOpen ? <X size={22} color={colors.ink} strokeWidth={2} /> : <SearchIcon />}
          </Pressable>
        </View>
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
          renderItem={({ item }) => <ConversationRow item={item} onPress={() => openThread(item.id)} />}
        />
      )}
    </View>
  );
}

const makeLocal = (colors) => ({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10, gap: 14 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  newPill: { backgroundColor: colors.wash, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 },
  newText: { color: colors.tealText, fontSize: 14, fontWeight: '700' },
  searchButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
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
  divider: { height: 1, backgroundColor: colors.line, marginLeft: 74, marginRight: 20 },
});
