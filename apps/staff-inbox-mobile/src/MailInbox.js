import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Archive, X } from 'lucide-react-native';
import { pagePath, withQuery } from './api.js';
import { Avatar, Button, CardCell, Chip, ErrorNote, initialsOf, Loading, SearchIcon, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePage } from './usePage.js';
import { listTime } from './time.js';
import { useBottomInset } from './layout.js';
import BottomSheet from './BottomSheet.js';
import { senderLabel, threadPreview } from './mailParts.js';

const modes = [{ key: 'whatsapp', label: 'WhatsApp' }, { key: 'email', label: 'Email' }];

export function ChatSwitch({ value, onChange }) {
  const local = useStyles(makeLocal);
  return (
    <View accessibilityRole="tablist" style={local.switch}>
      {modes.map(({ key, label }) => {
        const active = value === key;
        return (
          <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => onChange(key)}
            style={[local.segment, active && local.segmentActive]}>
            <Text style={[local.segmentText, active && local.segmentTextActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ThreadRow({ item, onPress, onLongPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const sender = senderLabel(item);
  const { subject, snippet } = threadPreview(item);
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400} accessibilityRole="button"
      accessibilityHint="Long press to archive"
      accessibilityLabel={`${sender}, ${subject}${item.unread ? ', unread' : ''}`}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <Avatar label={initialsOf(sender)} size={42} />
      <View style={local.rowBody}>
        <View style={local.rowTop}>
          <Text numberOfLines={1} style={[local.name, item.unread && local.strong]}>{sender}</Text>
          {item.messageCount > 1 && <Text style={local.count}>{item.messageCount}</Text>}
          <Text style={[local.time, item.unread && local.timeUnread]}>{listTime(item.lastMessageAt)}</Text>
        </View>
        <View style={local.rowBottom}>
          <Text numberOfLines={1} style={[local.subject, item.unread && local.strong]}>{subject}</Text>
          {item.unread && <View style={local.dot} />}
        </View>
        {snippet ? <Text numberOfLines={1} style={local.snippet}>{snippet}</Text> : null}
      </View>
    </Pressable>
  );
}

export default function MailInbox({ api, openRecord, switcher }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const bottomInset = useBottomInset();
  const [searchOpen, setSearchOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [actionFor, setActionFor] = useState(null);
  const [archived, setArchived] = useState(() => new Set());
  const [note, setNote] = useState(null);

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(draft), 300);
    return () => clearTimeout(timeout);
  }, [draft]);

  const load = useCallback((cursor) => api(pagePath(withQuery('/mail/threads', {
    unread: unreadOnly ? '1' : undefined, q: search.trim() || undefined,
  }), { cursor })), [api, search, unreadOnly]);
  const { data, error, request, loadingMore, refreshing } = usePage(load);
  const items = (data?.items ?? []).filter((item) => !archived.has(item.id));

  function toggleSearch() {
    if (searchOpen) {
      setDraft('');
      setSearch('');
    }
    setSearchOpen(!searchOpen);
  }

  async function archive(item) {
    setActionFor(null);
    setNote(null);
    setArchived((current) => new Set(current).add(item.id));
    try {
      await api(`/mail/threads/${item.id}/archive`, { method: 'POST', body: {} });
      void request({ manual: true });
    } catch (err) {
      setArchived((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
      setNote(err.message);
    }
  }

  const emptyText = search ? 'No matching emails.' : unreadOnly ? 'You are all caught up.' : 'No emails in the inbox.';
  return (
    <View style={styles.page}>
      <View style={local.header}>
        <View style={local.heading}>
          {switcher}
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? 'Close search' : 'Search emails'}
            accessibilityState={{ expanded: searchOpen }} onPress={toggleSearch} hitSlop={6} style={local.roundButton}>
            {searchOpen ? <X size={19} color={colors.ink} strokeWidth={2} /> : <SearchIcon size={19} />}
          </Pressable>
        </View>
        {searchOpen && (
          <TextInput style={[styles.input, local.search]} value={draft} onChangeText={setDraft} maxLength={100} autoFocus
            accessibilityLabel="Search emails by sender or subject" placeholder="Search by sender or subject"
            placeholderTextColor={colors.muted} autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" />
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={local.chips} style={local.chipScroll}>
          <Chip label="All" active={!unreadOnly} onPress={() => setUnreadOnly(false)} />
          <Chip label="Unread" active={unreadOnly} onPress={() => setUnreadOnly((current) => !current)} />
        </ScrollView>
        {note && <ErrorNote error={note} />}
      </View>
      {error?.status === 404 ? <Text style={styles.empty}>Email is not connected yet.</Text> : error && (
        <View style={{ paddingHorizontal: 20 }}><ErrorNote error={error.message} retry={() => request({ manual: true })} /></View>
      )}
      {error?.status === 404 ? null : !data && !error ? <Loading /> : (
        <FlatList
          data={items} keyExtractor={(row) => row.id} keyboardShouldPersistTaps="handled"
          refreshing={refreshing} onRefresh={() => { void request({ manual: true }); }}
          style={local.list} contentContainerStyle={[local.cards, { paddingBottom: bottomInset + 8 }]}
          ListEmptyComponent={data && <Text style={styles.empty}>{emptyText}</Text>}
          ListFooterComponent={data?.nextCursor && (
            <View style={{ padding: 20 }}>
              <Button title="Load more" secondary busy={loadingMore} onPress={() => request({ more: true })} />
            </View>
          )}
          renderItem={({ item, index }) => (
            <CardCell index={index} count={items.length}>
              <ThreadRow item={item} onPress={() => openRecord({ type: 'mailThread', id: item.id })} onLongPress={() => setActionFor(item)} />
            </CardCell>
          )}
        />
      )}
      <BottomSheet visible={Boolean(actionFor)} title={actionFor ? threadPreview(actionFor).subject : ''} onClose={() => setActionFor(null)}>
        <Pressable accessibilityRole="button" onPress={() => { if (actionFor) void archive(actionFor); }}
          style={({ pressed }) => [local.action, pressed && { backgroundColor: colors.wash }]}>
          <Archive size={20} color={colors.ink} strokeWidth={2} />
          <Text style={local.actionText}>Archive</Text>
        </Pressable>
      </BottomSheet>
    </View>
  );
}

const makeLocal = (colors) => ({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10, gap: 14 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  switch: { flexDirection: 'row', backgroundColor: colors.tile, borderRadius: 22, padding: 3 },
  segment: { height: 38, paddingHorizontal: 16, borderRadius: 19, justifyContent: 'center' },
  segmentActive: { backgroundColor: colors.paper },
  segmentText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  segmentTextActive: { color: colors.ink, fontWeight: '800' },
  roundButton: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  search: { height: 48 },
  chips: { flexDirection: 'row', gap: 6, paddingHorizontal: 20 },
  chipScroll: { marginHorizontal: -20, flexGrow: 0 },
  list: { flex: 1 },
  cards: { paddingHorizontal: 12, paddingTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  rowBody: { flex: 1, gap: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowBottom: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, color: colors.ink, fontSize: 15, fontWeight: '600' },
  strong: { fontWeight: '800' },
  count: { color: colors.muted, fontSize: 12 },
  time: { marginLeft: 'auto', paddingLeft: 2, color: colors.muted, fontSize: 12 },
  timeUnread: { color: colors.tealText, fontWeight: '600' },
  subject: { flex: 1, color: colors.ink, fontSize: 14 },
  snippet: { color: colors.muted, fontSize: 13.5 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.teal },
  action: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 4, borderRadius: 12 },
  actionText: { color: colors.ink, fontSize: 16, fontWeight: '600' },
});
