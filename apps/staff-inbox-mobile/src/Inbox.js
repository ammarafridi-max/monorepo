import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { pagePath } from './api.js';
import { Button, colors, ErrorNote, Loading, styles } from './ui.js';
import { usePage } from './usePage.js';

export default function Inbox({ api, openThread, pushState, enablePush }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timeout = setTimeout(() => setSearch(draft), 300);
    return () => clearTimeout(timeout);
  }, [draft]);

  const load = useCallback((cursor) => search.trim()
    ? api('/conversations/search', { method: 'POST', body: { search: search.trim(), cursor } })
    : api(pagePath('/conversations', { cursor })), [api, search]);
  const { data, error, request, loadingMore, refreshing } = usePage(load);

  function toggleSearch() {
    if (searchOpen) {
      setDraft('');
      setSearch('');
    }
    setSearchOpen(!searchOpen);
  }

  return (
    <View style={styles.page}>
      <View style={styles.header}>
        <View style={local.heading}>
          <Text accessibilityRole="header" style={[styles.title, local.headingTitle]}>
            WhatsApp ({data?.unreadCount ?? 0})
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? 'Close search' : 'Search conversations'}
            accessibilityState={{ expanded: searchOpen }} onPress={toggleSearch} style={local.searchButton}>
            {searchOpen ? <Text style={local.closeSearch} accessible={false}>×</Text> : (
              <View style={local.searchIcon}>
                <View style={local.searchLens} />
                <View style={local.searchHandle} />
              </View>
            )}
          </Pressable>
        </View>
        {searchOpen && (
          <TextInput style={styles.input} value={draft} onChangeText={setDraft} maxLength={100} autoFocus
            accessibilityLabel="Search conversations by name or phone" placeholder="Search conversations"
            placeholderTextColor={colors.muted} autoCorrect={false} clearButtonMode="while-editing" />
        )}
        {['disabled', 'settings', 'error'].includes(pushState) && (
          <Button title={pushState === 'settings' ? 'Open notification settings' : 'Enable notifications'} secondary
            onPress={pushState === 'settings' ? () => { void Linking.openSettings(); } : enablePush} />
        )}
      </View>
      {error && <ErrorNote error={error.message} retry={() => request({ manual: true })} />}
      {!data && !error ? <Loading /> : (
        <FlatList
          data={data?.items ?? []} keyExtractor={(row) => row.id}
          keyboardShouldPersistTaps="handled"
          refreshing={refreshing} onRefresh={() => request({ manual: true })}
          ListEmptyComponent={data && <Text style={styles.empty}>{search ? 'No matching conversations.' : 'Incoming WhatsApp messages will appear here.'}</Text>}
          ListFooterComponent={data?.nextCursor && (
            <Button title={loadingMore ? 'Loading…' : 'Load more'} secondary disabled={loadingMore} onPress={() => request({ more: true })} />
          )}
          renderItem={({ item }) => (
            <Pressable onPress={() => openThread(item.id)} accessibilityRole="button" style={local.row}>
              <View style={local.avatar}><Text style={local.initial}>{(item.name || item.phone || '?')[0].toUpperCase()}</Text></View>
              <View style={local.rowBody}>
                <Text numberOfLines={1} style={local.name}>{item.name || item.phone || 'WhatsApp contact'}</Text>
                <View style={local.previewRow}>
                  {item.previewRead && (
                    <View accessible accessibilityLabel="Read by recipient" style={local.readTicks}>
                      <Text style={local.readTick}>✓</Text>
                      <Text style={[local.readTick, local.secondTick]}>✓</Text>
                    </View>
                  )}
                  <Text numberOfLines={1} style={[styles.muted, local.previewText]}>{item.preview || 'Attachment'}</Text>
                </View>
              </View>
              <View style={local.rowMeta}>
                <Text style={styles.muted}>{new Date(item.lastMessageAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
                {item.unreadCount > 0 && <Text accessibilityLabel={`${item.unreadCount} unread`} style={local.badge}>{item.unreadCount}</Text>}
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
const local = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headingTitle: { flex: 1, fontSize: 22 },
  searchButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  searchIcon: { width: 21, height: 21 },
  searchLens: { width: 15, height: 15, borderRadius: 8, borderWidth: 2, borderColor: colors.ink },
  searchHandle: {
    position: 'absolute', top: 15, left: 12, width: 8, height: 2, borderRadius: 1,
    backgroundColor: colors.ink, transform: [{ rotate: '45deg' }],
  },
  closeSearch: { fontSize: 28, color: colors.ink },
  row: { minHeight: 78, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.paper, borderBottomWidth: 1, borderColor: colors.line },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.accent, fontWeight: '700', fontSize: 17 },
  rowBody: { flex: 1, gap: 5 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  previewText: { flexShrink: 1 },
  readTicks: { flexDirection: 'row', alignItems: 'center' },
  readTick: { color: '#2b5cb0', fontSize: 14, fontWeight: '700' },
  secondTick: { marginLeft: -6 },
  name: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  rowMeta: { alignItems: 'flex-end', gap: 5 },
  badge: { backgroundColor: colors.accent, color: colors.paper, borderRadius: 12, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 2, fontWeight: '700' },
});
