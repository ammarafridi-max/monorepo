import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Plus, Search } from 'lucide-react-native';
import BottomSheet from './BottomSheet.js';
import { Button, ErrorNote, TextButton } from './ui.js';
import { useStyles, useTheme } from './theme.js';

const listHeight = Math.round(Dimensions.get('window').height * 0.55);

export default function QuickReplies({ visible, api, onPick, onClose }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems((await api('/quick-replies')).items);
    } catch (err) {
      setError(err.message);
    }
  }, [api]);

  useEffect(() => {
    if (!visible) return;
    setEditing(null);
    setSearch('');
    void load();
  }, [visible, load]);

  const term = search.trim().toLowerCase();
  const shown = (items ?? []).filter((reply) => !term
    || reply.title.toLowerCase().includes(term) || reply.text.toLowerCase().includes(term));

  return (
    <BottomSheet visible={visible} title={editing ? (editing.id ? 'Edit quick reply' : 'New quick reply') : 'Quick replies'} onClose={onClose}>
      {editing ? (
        <ReplyForm api={api} reply={editing} onDone={() => { setEditing(null); void load(); }} onCancel={() => setEditing(null)} />
      ) : (
        <View style={{ gap: 10 }}>
          <View style={local.toolbar}>
            <View style={local.search}>
              <Search size={16} color={colors.muted} strokeWidth={2} />
              <TextInput style={local.searchInput} value={search} onChangeText={setSearch} placeholder="Search quick replies"
                placeholderTextColor={colors.muted} accessibilityLabel="Search quick replies" />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="New quick reply" hitSlop={6}
              onPress={() => setEditing({ title: '', text: '' })}
              style={({ pressed }) => [local.add, pressed && { opacity: 0.7 }]}>
              <Plus size={20} color={colors.onTeal} strokeWidth={2.2} />
            </Pressable>
          </View>
          <ErrorNote error={error} retry={load} />
          {!items && !error ? <ActivityIndicator color={colors.tealText} style={{ paddingVertical: 24 }} /> : (
            <ScrollView style={{ maxHeight: listHeight }} keyboardShouldPersistTaps="handled">
              {shown.map((reply) => (
                <Pressable key={reply.id} accessibilityRole="button" accessibilityHint={onPick ? 'Inserts this reply. Long press to edit.' : 'Edits this reply.'}
                  onPress={() => (onPick ? onPick(reply.text) : setEditing(reply))} onLongPress={() => setEditing(reply)}
                  style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
                  <Text style={local.rowTitle} numberOfLines={1}>{reply.title}</Text>
                  <Text style={local.rowText} numberOfLines={2}>{reply.text}</Text>
                </Pressable>
              ))}
              {items && !shown.length && (
                <Text style={local.empty}>
                  {items.length ? 'No quick replies match.' : 'No quick replies yet. Tap + to save one your team can reuse.'}
                </Text>
              )}
            </ScrollView>
          )}
          {items?.length > 0 && onPick && <Text style={local.hint}>Tap to insert. Long press to edit.</Text>}
        </View>
      )}
    </BottomSheet>
  );
}

function ReplyForm({ api, reply, onDone, onCancel }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [title, setTitle] = useState(reply.title);
  const [text, setText] = useState(reply.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function run(work) {
    setBusy(true);
    setError(null);
    try {
      await work();
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const save = () => run(() => api(reply.id ? `/quick-replies/${reply.id}` : '/quick-replies', {
    method: reply.id ? 'PATCH' : 'POST', body: { title, text },
  }));
  const remove = () => run(() => api(`/quick-replies/${reply.id}`, { method: 'DELETE' }));

  return (
    <View style={{ gap: 10 }}>
      <TextInput style={local.field} value={title} onChangeText={setTitle} placeholder="Name, like Schengen checklist"
        placeholderTextColor={colors.muted} maxLength={60} accessibilityLabel="Quick reply name" autoFocus={!reply.id} />
      <TextInput style={[local.field, local.message]} value={text} onChangeText={setText} placeholder="Message"
        placeholderTextColor={colors.muted} maxLength={4096} multiline accessibilityLabel="Quick reply message" />
      <ErrorNote error={error} />
      <View style={local.formActions}>
        {reply.id && <TextButton compact title="Delete" tone="danger" onPress={remove} disabled={busy} />}
        <View style={local.spacer} />
        <TextButton compact title="Cancel" onPress={onCancel} disabled={busy} />
        <Button compact title="Save" busy={busy} disabled={!title.trim() || !text.trim()} onPress={save} />
      </View>
    </View>
  );
}

const makeLocal = (colors) => ({
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, borderRadius: 20,
    backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.line, paddingHorizontal: 14,
  },
  searchInput: { flex: 1, color: colors.ink, fontSize: 14, paddingVertical: 0 },
  add: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  row: { paddingHorizontal: 8, paddingVertical: 10, borderRadius: 12, gap: 2 },
  rowTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  rowText: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  empty: { color: colors.muted, fontSize: 14, textAlign: 'center', paddingVertical: 24, paddingHorizontal: 12 },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  field: {
    backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.line, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: colors.ink,
  },
  message: { minHeight: 110, maxHeight: 200, textAlignVertical: 'top' },
  formActions: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingLeft: 6 },
  spacer: { flex: 1 },
});
