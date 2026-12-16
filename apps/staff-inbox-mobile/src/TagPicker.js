import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Check, Minus, Plus, Trash2 } from 'lucide-react-native';
import BottomSheet from './BottomSheet.js';
import { Button, ErrorNote, TextButton } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { TagPill, tagColorKeys, useTagColor } from './tags.js';

export default function TagPicker({ api, path, selected, onSaved, onCancel }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [tags, setTags] = useState(null);
  const [chosen, setChosen] = useState(() => new Set(selected.map((tag) => String(tag.id))));
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setTags((await api('/tags')).items);
    } catch (err) {
      setError(err.message);
    }
  }, [api]);

  useEffect(() => { void load(); }, [load]);

  function toggle(id) {
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else if (next.size < 10) next.add(id);
      return next;
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const known = new Set((tags ?? []).map((tag) => String(tag.id)));
      await api(`${path}/tags`, { method: 'PUT', body: { tagIds: [...chosen].filter((id) => known.has(id)) } });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <TagForm api={api} tag={editing} onCancel={() => setEditing(null)}
        onDone={(created) => {
          setEditing(null);
          if (created) setChosen((current) => new Set(current).add(String(created.id)));
          void load();
        }} />
    );
  }

  return (
    <View style={local.wrap}>
      <Text style={local.heading}>Tags</Text>
      <ErrorNote error={error} retry={tags ? undefined : load} />
      {!tags && !error ? <ActivityIndicator color={colors.tealText} style={{ paddingVertical: 16 }} /> : (
        <ScrollView style={{ maxHeight: 260 }} keyboardShouldPersistTaps="handled">
          {(tags ?? []).map((tag) => {
            const on = chosen.has(String(tag.id));
            return (
              <Pressable key={tag.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                accessibilityHint="Long press to rename or delete" onPress={() => toggle(String(tag.id))}
                onLongPress={() => setEditing(tag)}
                style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
                <TagPill tag={tag} />
                <View style={{ flex: 1 }} />
                <View style={[local.check, on && local.checkOn]}>
                  {on && <Check size={14} color={colors.onTeal} strokeWidth={3} />}
                </View>
              </Pressable>
            );
          })}
          {tags && !tags.length && <Text style={local.empty}>No tags yet. Create the first one below.</Text>}
        </ScrollView>
      )}
      <Pressable accessibilityRole="button" onPress={() => setEditing({ name: '', color: 'teal' })}
        style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
        <Plus size={18} color={colors.tealText} strokeWidth={2.2} />
        <Text style={local.newText}>New tag</Text>
      </Pressable>
      {tags?.length > 0 && <Text style={local.hint}>Long press a tag to rename or delete it.</Text>}
      <View style={local.formActions}>
        <View style={local.spacer} />
        <TextButton compact title="Cancel" onPress={onCancel} disabled={busy} />
        <Button compact title="Save tags" busy={busy} disabled={!tags} onPress={save} />
      </View>
    </View>
  );
}

export function TagManager({ visible, api, onClose }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [tags, setTags] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setTags((await api('/tags')).items);
    } catch (err) {
      setError(err.message);
    }
  }, [api]);

  useEffect(() => {
    if (!visible) return;
    setEditing(null);
    void load();
  }, [visible, load]);

  return (
    <BottomSheet visible={visible} title="Tags" onClose={onClose}>
      {editing ? (
        <TagForm api={api} tag={editing} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); void load(); }} />
      ) : (
        <View style={local.wrap}>
          <ErrorNote error={error} retry={load} />
          {!tags && !error ? <ActivityIndicator color={colors.tealText} style={{ paddingVertical: 16 }} /> : (
            <ScrollView style={{ maxHeight: 360 }}>
              {(tags ?? []).map((tag) => (
                <Pressable key={tag.id} accessibilityRole="button" accessibilityHint="Rename, recolour or delete this tag"
                  onPress={() => setEditing(tag)} style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
                  <TagPill tag={tag} />
                </Pressable>
              ))}
              {tags && !tags.length && <Text style={local.empty}>No tags yet. Create the first one below.</Text>}
            </ScrollView>
          )}
          <Pressable accessibilityRole="button" onPress={() => setEditing({ name: '', color: 'teal' })}
            style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
            <Plus size={18} color={colors.tealText} strokeWidth={2.2} />
            <Text style={local.newText}>New tag</Text>
          </Pressable>
          {tags?.length > 0 && <Text style={local.hint}>Tap a tag to rename, recolour or delete it.</Text>}
        </View>
      )}
    </BottomSheet>
  );
}

function initialStates(tags, items) {
  return Object.fromEntries(tags.map((tag) => {
    const count = items.filter((item) => item.tags?.some((own) => String(own.id) === String(tag.id))).length;
    return [tag.id, count === 0 ? 'none' : count === items.length ? 'all' : 'some'];
  }));
}

export function BulkTagPicker({ visible, api, items, onClose, onDone }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [tags, setTags] = useState(null);
  const [states, setStates] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setTags((await api('/tags')).items);
    } catch (err) {
      setError(err.message);
    }
  }, [api]);

  useEffect(() => {
    if (!visible) return;
    setTags(null);
    setStates({});
    setBusy(false);
    void load();
  }, [visible, load]);

  const initial = tags ? initialStates(tags, items) : {};
  const stateOf = (id) => states[id] ?? initial[id];
  const toggle = (id) => setStates((current) => ({ ...current, [id]: stateOf(id) === 'all' ? 'none' : 'all' }));
  const changed = (tags ?? []).filter((tag) => stateOf(tag.id) !== initial[tag.id]);

  async function apply() {
    setBusy(true);
    setError(null);
    try {
      const result = await api('/conversations/bulk', { method: 'POST', body: {
        ids: items.map((item) => item.id),
        addTagIds: changed.filter((tag) => stateOf(tag.id) === 'all').map((tag) => tag.id),
        removeTagIds: changed.filter((tag) => stateOf(tag.id) === 'none').map((tag) => tag.id),
      } });
      onDone(result);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <BottomSheet visible={visible} title={`Tags for ${items.length} chat${items.length === 1 ? '' : 's'}`} onClose={onClose}>
      <View style={local.wrap}>
        <ErrorNote error={error} retry={tags ? undefined : load} />
        {!tags && !error ? <ActivityIndicator color={colors.tealText} style={{ paddingVertical: 16 }} /> : (
          <ScrollView style={{ maxHeight: 320 }}>
            {(tags ?? []).map((tag) => {
              const state = stateOf(tag.id);
              return (
                <Pressable key={tag.id} accessibilityRole="checkbox" accessibilityState={{ checked: state === 'all' ? true : state === 'some' ? 'mixed' : false }}
                  onPress={() => toggle(tag.id)} disabled={busy}
                  style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
                  <TagPill tag={tag} />
                  <View style={{ flex: 1 }} />
                  <View style={[local.check, state !== 'none' && local.checkOn]}>
                    {state === 'all' && <Check size={14} color={colors.onTeal} strokeWidth={3} />}
                    {state === 'some' && <Minus size={14} color={colors.onTeal} strokeWidth={3} />}
                  </View>
                </Pressable>
              );
            })}
            {tags && !tags.length && <Text style={local.empty}>No tags yet. Create one from the menu first.</Text>}
          </ScrollView>
        )}
        <View style={local.formActions}>
          <View style={local.spacer} />
          <TextButton compact title="Cancel" onPress={onClose} disabled={busy} />
          <Button compact title="Apply" busy={busy} disabled={!changed.length} onPress={apply} />
        </View>
      </View>
    </BottomSheet>
  );
}

function Swatch({ colorKey, active, onPress }) {
  const { colors } = useTheme();
  const { background, foreground } = useTagColor(colorKey);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: active }} accessibilityLabel={colorKey} onPress={onPress}
      style={{
        width: 32, height: 32, borderRadius: 16, backgroundColor: background, alignItems: 'center', justifyContent: 'center',
        borderWidth: 2, borderColor: active ? foreground : colors.paper,
      }}>
      <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: foreground }} />
    </Pressable>
  );
}

function TagForm({ api, tag, onDone, onCancel }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function run(work) {
    setBusy(true);
    setError(null);
    try {
      onDone(await work());
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <View style={local.wrap}>
      <Text style={local.heading}>{tag.id ? 'Edit tag' : 'New tag'}</Text>
      <TextInput style={local.field} value={name} onChangeText={setName} placeholder="Tag name, like Schengen"
        placeholderTextColor={colors.muted} maxLength={30} autoFocus accessibilityLabel="Tag name" />
      <View style={local.swatches}>
        {tagColorKeys.map((key) => <Swatch key={key} colorKey={key} active={color === key} onPress={() => setColor(key)} />)}
      </View>
      <ErrorNote error={error} />
      <View style={local.formActions}>
        {tag.id && (
          <TextButton compact title="Delete" icon={Trash2} tone="danger" disabled={busy}
            onPress={() => run(async () => { await api(`/tags/${tag.id}`, { method: 'DELETE' }); return null; })} />
        )}
        <View style={local.spacer} />
        <TextButton compact title="Cancel" onPress={onCancel} disabled={busy} />
        <Button compact title="Save" busy={busy} disabled={!name.trim()}
          onPress={() => run(() => api(tag.id ? `/tags/${tag.id}` : '/tags', { method: tag.id ? 'PATCH' : 'POST', body: { name, color } }))} />
      </View>
      {tag.id && <Text style={local.hint}>Deleting removes this tag from every contact.</Text>}
    </View>
  );
}

const makeLocal = (colors) => ({
  wrap: { alignSelf: 'stretch', gap: 8 },
  heading: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6, paddingVertical: 8, borderRadius: 10 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.teal, borderColor: colors.teal },
  newText: { color: colors.tealText, fontSize: 14, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 13, textAlign: 'center', paddingVertical: 12 },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  field: {
    backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.line, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 9, fontSize: 15, color: colors.ink,
  },
  swatches: { flexDirection: 'row', justifyContent: 'space-between' },
  formActions: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingLeft: 6 },
  spacer: { flex: 1 },
});
