import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, FlatList, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { createReplyRequestId, pagePath } from './api.js';
import { Button, colors, ErrorNote, Loading, styles } from './ui.js';
import { usePage } from './usePage.js';

const statusText = {
  sending: 'Sending…', accepted: 'Accepted by WhatsApp', sent: 'Sent', delivered: 'Delivered',
  read: 'Read', failed: 'Failed', unknown: 'Send outcome unknown',
};
const attachmentTypes = { image: 'Photo', video: 'Video', audio: 'Audio', document: 'Document', sticker: 'Sticker', location: 'Location' };

export default function Conversation({ api, id, goBack }) {
  const path = `/conversations/${id}`;
  const load = useCallback((cursor) => api(pagePath(path, { cursor })), [api, path]);
  const { data, error, request, loadingMore } = usePage(load);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [failedPhoto, setFailedPhoto] = useState(null);
  const lock = useRef(false);
  const readThrough = useRef(0);

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { goBack(); return true; });
    return () => listener.remove();
  }, [goBack]);

  const through = data?.items.reduce((read, item) => Math.max(read, item.inboundSequence ?? 0), 0) ?? 0;
  useEffect(() => {
    if (!through || through <= readThrough.current || AppState.currentState !== 'active') return;
    void api(`${path}/read`, { method: 'PATCH', body: { through } }).then(() => {
      readThrough.current = Math.max(readThrough.current, through);
    }).catch(() => {});
  }, [api, data, path, through]);

  useEffect(() => {
    const recorded = attempt && data?.items.find((message) => message.clientRequestId === attempt.clientRequestId);
    if (!recorded) return;
    setAttempt(null);
    setDraft('');
    setSendError(recorded.status === 'unknown' ? 'WhatsApp may have received the reply. Check its status before sending another.' : null);
  }, [attempt, data]);

  async function submit() {
    if (lock.current || !draft.trim()) return;
    lock.current = true;
    setSending(true);
    setSendError(null);
    const payload = attempt ?? { clientRequestId: createReplyRequestId(), text: draft.trim() };
    try {
      const reply = await api(`${path}/replies`, { method: 'POST', body: payload });
      setAttempt(null);
      setDraft('');
      if (reply.status === 'unknown') setSendError('WhatsApp may have received the reply. Check its status before sending another.');
      if (reply.status === 'failed') setSendError('WhatsApp rejected the reply.');
    } catch (err) {
      if (!err.status || err.status >= 500) {
        setAttempt(payload);
        setSendError('The reply may have reached the server. Check the thread before trying again.');
      } else {
        setAttempt(null);
        setSendError(err.message);
      }
    } finally {
      lock.current = false;
      setSending(false);
      void request({ manual: true });
    }
  }

  const conversation = data?.conversation;
  const names = conversation?.name?.trim().split(/\s+/).filter(Boolean) ?? [];
  const initials = (names.length > 1 ? [names[0], names.at(-1)] : names)
    .map((name) => Array.from(name)[0]).join('').toUpperCase() || '?';
  const photo = conversation?.avatarUrl;
  const canReply = conversation?.windowExpiresAt && Date.parse(conversation.windowExpiresAt) > Date.now();
  const sendDisabled = sending || (!attempt && !canReply) || !draft.trim();
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.header, local.heading]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to inbox" onPress={goBack}
          hitSlop={{ left: 8, right: 8 }}
          style={({ pressed }) => [local.iconButton, local.backButton, pressed && local.dim]}>
          <View style={local.backChevron} />
        </Pressable>
        {conversation && (
          <View style={local.avatar}>
            {photo && photo !== failedPhoto ? (
              <Image source={{ uri: photo }} style={local.avatarPhoto} onError={() => setFailedPhoto(photo)} />
            ) : (
              <Text style={local.initials} accessible={false}>{initials}</Text>
            )}
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" numberOfLines={1} style={local.title}>{conversation?.name || conversation?.phone || 'Conversation'}</Text>
          {conversation?.phone && <Text style={styles.muted}>{conversation.phone}</Text>}
        </View>
      </View>
      {error && <ErrorNote error={error.message} retry={error.status === 404 ? undefined : () => request({ manual: true })} />}
      {!data && !error ? <Loading /> : (
        <FlatList
          inverted data={data?.items ?? []} keyExtractor={(item) => item.id} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, gap: 10 }}
          ListFooterComponent={data?.nextCursor && (
            <Button title={loadingMore ? 'Loading…' : 'Load older messages'} secondary disabled={loadingMore} onPress={() => request({ more: true })} />
          )}
          renderItem={({ item }) => (
            <View style={[local.bubble, item.direction === 'outbound' && local.outbound]}>
              <Text style={local.message}>{item.text || `[${attachmentTypes[item.type] ?? 'Unsupported message'}]`}</Text>
              <Text style={styles.muted}>
                {new Date(item.sentAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                {statusText[item.status] ? ` · ${statusText[item.status]}` : ''}
              </Text>
              {item.status === 'unknown' && <Text style={styles.muted}>Check delivery before sending another reply.</Text>}
            </View>
          )}
        />
      )}
      {conversation && (
        <View style={local.composer}>
          <ErrorNote error={sendError} />
          {!canReply && <Text style={styles.muted}>The 24-hour reply window has closed.</Text>}
          <View style={local.composerRow}>
            {attempt ? (
              <View style={local.composerField}>
                <Button title="Refresh thread" secondary onPress={() => request({ manual: true })} />
              </View>
            ) : (
              <TextInput style={[styles.input, local.composerField, local.replyInput]} multiline maxLength={4096}
                value={draft} onChangeText={setDraft} placeholder="Write a reply" placeholderTextColor={colors.muted}
                accessibilityLabel="Write a reply" editable={!sending && Boolean(canReply)} />
            )}
            <Pressable accessibilityRole="button" accessibilityLabel={attempt ? 'Submit same request' : 'Send reply'}
              accessibilityState={{ disabled: sendDisabled, busy: sending }} onPress={submit} disabled={sendDisabled}
              style={({ pressed }) => [local.iconButton, (pressed || sendDisabled) && local.dim]}>
              <View style={local.sendButton}>
                {sending ? <ActivityIndicator size="small" color={colors.paper} /> : (
                  <View style={local.paperPlane}>
                    <View style={local.planeWings} />
                    <View style={local.planeFold} />
                  </View>
                )}
              </View>
            </Pressable>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
const local = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', paddingLeft: 8, gap: 6 },
  avatar: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#e1e6ef',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  avatarPhoto: { width: '100%', height: '100%' },
  initials: { color: '#0b1530', fontSize: 13, fontWeight: '700' },
  title: { color: colors.ink, fontSize: 19, fontWeight: '700' },
  bubble: { alignSelf: 'flex-start', maxWidth: '86%', borderRadius: 15, backgroundColor: colors.paper, padding: 12, gap: 6 },
  outbound: { alignSelf: 'flex-end', backgroundColor: colors.mint },
  message: { color: colors.ink, fontSize: 16, lineHeight: 22 },
  composer: { padding: 12, gap: 8, backgroundColor: colors.paper, borderTopWidth: 1, borderColor: colors.line },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  composerField: { flex: 1 },
  replyInput: { maxHeight: 104, textAlignVertical: 'top', borderWidth: 0, paddingHorizontal: 4, paddingVertical: 8 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  backButton: { width: 28 },
  sendButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#0b1530', alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.55 },
  backChevron: {
    width: 12, height: 12, borderLeftWidth: 2, borderBottomWidth: 2,
    borderColor: colors.ink, transform: [{ rotate: '45deg' }],
  },
  paperPlane: { width: 20, height: 18, transform: [{ rotate: '-40deg' }] },
  planeWings: {
    position: 'absolute', top: 1, left: 1, width: 0, height: 0,
    borderTopWidth: 8, borderBottomWidth: 8, borderLeftWidth: 18,
    borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: colors.paper,
  },
  planeFold: {
    position: 'absolute', top: 6, left: 1, width: 0, height: 0,
    borderTopWidth: 3, borderBottomWidth: 3, borderLeftWidth: 14,
    borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#0b1530',
  },
});
