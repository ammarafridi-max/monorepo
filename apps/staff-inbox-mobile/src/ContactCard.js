import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, Keyboard, Modal, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { BellOff, Check, ChevronRight, Pencil, Tag, X } from 'lucide-react-native';
import { Avatar, ErrorNote, initialsOf } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { TagPill } from './tags.js';
import TagPicker from './TagPicker.js';

export default function ContactCard({ visible, conversation, phone, api, path, onSaved, onClose }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [editing, setEditing] = useState(false);
  const [pickingTags, setPickingTags] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [muting, setMuting] = useState(false);
  const [error, setError] = useState(null);
  const [keyboardInset, setKeyboardInset] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setEditing(false);
    setPickingTags(false);
    setError(null);
    setName(conversation?.savedName ?? conversation?.profileName ?? '');
  }, [visible, conversation?.savedName, conversation?.profileName]);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardInset(Math.max(0, Dimensions.get('screen').height - event.endCoordinates.screenY));
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardInset(0));
    return () => { shown.remove(); hidden.remove(); };
  }, []);

  if (!conversation) return null;
  const display = conversation.name || phone || 'Unknown contact';
  const initials = conversation.name ? Array.from(conversation.name.trim())[0].toUpperCase() : initialsOf(conversation.phone);
  const showProfile = conversation.profileName && conversation.savedName && conversation.profileName !== conversation.savedName;

  async function save(value) {
    setBusy(true);
    setError(null);
    try {
      await api(`${path}/contact`, { method: 'PATCH', body: { name: value } });
      setEditing(false);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function setMuted(muted) {
    setMuting(true);
    setError(null);
    try {
      await api(`${path}/mute`, { method: 'PUT', body: { muted } });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setMuting(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[local.shade, { paddingBottom: keyboardInset }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={local.card}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={onClose} style={local.close}>
            <X size={20} color={colors.muted} strokeWidth={2} />
          </Pressable>
          {pickingTags ? (
            <TagPicker api={api} path={path} selected={conversation.tags ?? []} onCancel={() => setPickingTags(false)}
              onSaved={() => { setPickingTags(false); onSaved(); }} />
          ) : (<>
          <Avatar label={initials} size={72} />
          {editing ? (
            <View style={local.editRow}>
              <TextInput style={local.input} value={name} onChangeText={setName} autoFocus maxLength={80}
                placeholder="Contact name" placeholderTextColor={colors.muted} accessibilityLabel="Contact name"
                returnKeyType="done" onSubmitEditing={() => save(name)} />
              <Pressable accessibilityRole="button" accessibilityLabel="Save name" disabled={busy} hitSlop={8}
                onPress={() => save(name)} style={local.iconButton}>
                {busy ? <ActivityIndicator color={colors.onTeal} /> : <Check size={18} color={colors.onTeal} strokeWidth={2.4} />}
              </Pressable>
            </View>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={`Rename ${display}`} hitSlop={8}
              onPress={() => setEditing(true)} style={local.nameRow}>
              <Text style={local.name} numberOfLines={2}>{display}</Text>
              <Pencil size={16} color={colors.tealText} strokeWidth={2.2} />
            </Pressable>
          )}
          {showProfile && <Text style={local.profile} numberOfLines={1}>WhatsApp name: {conversation.profileName}</Text>}
          {phone && <Text style={local.phone} selectable>{phone}</Text>}
          {editing && conversation.savedName && (
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => save('')} hitSlop={6}>
              <Text style={local.reset}>
                {conversation.profileName ? `Use WhatsApp name (${conversation.profileName})` : 'Remove saved name'}
              </Text>
            </Pressable>
          )}
          <ErrorNote error={error} />
          <View style={local.divider} />
          <Pressable accessibilityRole="button" accessibilityLabel="Edit tags" onPress={() => setPickingTags(true)}
            style={({ pressed }) => [local.tagRow, pressed && { backgroundColor: colors.wash }]}>
            <View style={local.tagIcon}><Tag size={17} color={colors.tealText} strokeWidth={2} /></View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={local.tagLabel}>Tags</Text>
              {conversation.tags?.length ? (
                <View style={local.tagWrap}>{conversation.tags.map((tag) => <TagPill key={tag.id} tag={tag} small />)}</View>
              ) : <Text style={local.tagValue}>Add a tag</Text>}
            </View>
            <ChevronRight size={18} color={colors.muted} strokeWidth={2} />
          </Pressable>
          <View style={local.tagRow}>
            <View style={local.tagIcon}><BellOff size={17} color={colors.tealText} strokeWidth={2} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={local.tagLabel}>Mute notifications</Text>
              <Text style={local.tagValue}>Only for you. The chat still shows as unread.</Text>
            </View>
            {muting ? <ActivityIndicator color={colors.tealText} /> : (
              <Switch value={Boolean(conversation.muted)} onValueChange={setMuted} accessibilityLabel="Mute notifications for this chat"
                trackColor={{ false: colors.line, true: colors.teal }} thumbColor={colors.paper} ios_backgroundColor={colors.line} />
            )}
          </View>
          </>)}
        </View>
      </View>
    </Modal>
  );
}

const makeLocal = (colors) => ({
  shade: { flex: 1, backgroundColor: colors.shade, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  card: {
    width: '100%', maxWidth: 380, backgroundColor: colors.paper, borderRadius: 22, paddingTop: 26, paddingBottom: 14,
    paddingHorizontal: 18, alignItems: 'center', gap: 8,
  },
  close: { position: 'absolute', top: 12, right: 12, padding: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, paddingHorizontal: 16 },
  name: { color: colors.ink, fontSize: 19, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', marginTop: 6 },
  input: {
    flex: 1, backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.teal, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 9, fontSize: 16, color: colors.ink,
  },
  iconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  profile: { color: colors.muted, fontSize: 12 },
  phone: { color: colors.muted, fontSize: 15 },
  reset: { color: colors.tealText, fontSize: 13, fontWeight: '600' },
  divider: { alignSelf: 'stretch', height: 1, backgroundColor: colors.line, marginTop: 8 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch', paddingVertical: 6, paddingHorizontal: 4, borderRadius: 12 },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  tagIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  tagLabel: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  tagValue: { color: colors.muted, fontSize: 13 },
});
