import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, FlatList, Image, KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createReplyRequestId, pagePath } from './api.js';
import { CheckCheck, Image as ImageIcon } from 'lucide-react-native';
import { Avatar, Button, Chevron, ErrorNote, Loading, PhoneIcon, SendArrow, initialsOf, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { clockTime, dayLabel, replyWindow, sameDay } from './time.js';
import { usePage } from './usePage.js';

const statusText = {
  sending: 'Sending…', accepted: 'Sent', sent: 'Sent', delivered: 'Delivered', read: 'Read',
};
const attachmentTypes = { image: 'Photo', video: 'Video', audio: 'Audio', document: 'Document', sticker: 'Sticker', location: 'Location' };

export default function Conversation({ api, id, goBack }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const path = `/conversations/${id}`;
  const load = useCallback((cursor) => api(pagePath(path, { cursor })), [api, path]);
  const { data, error, request, loadingMore } = usePage(load);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [failedPhoto, setFailedPhoto] = useState(null);
  const insets = useSafeAreaInsets();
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
  const phone = conversation?.phone ? `+${conversation.phone.replace(/^\+/, '')}` : null;
  const title = conversation?.name || phone || 'Conversation';
  const photo = conversation?.avatarUrl;
  const replyState = replyWindow(conversation?.windowExpiresAt);
  const canReply = replyState.open;
  const sendDisabled = sending || (!attempt && !canReply) || !draft.trim();
  const items = data?.items ?? [];
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={local.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to chats" onPress={goBack} hitSlop={12}
          style={({ pressed }) => [local.back, pressed && styles.dim]}>
          <Chevron color={colors.ink} />
        </Pressable>
        {conversation && (photo && photo !== failedPhoto ? (
          <Image source={{ uri: photo }} style={local.photo} onError={() => setFailedPhoto(photo)} />
        ) : <Avatar label={conversation.name ? Array.from(conversation.name.trim())[0].toUpperCase() : initialsOf(conversation.phone)} size={36} />)}
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" numberOfLines={1} style={local.title}>{title}</Text>
          {conversation && (
            <Text numberOfLines={1} style={local.subtitle}
              accessibilityLabel={`${conversation.name && phone ? `${phone}. ` : ''}${replyState.hours} hours left to reply`}>
              {conversation.name && phone ? `${phone} · ` : ''}
              <Text style={canReply ? local.hours : local.hoursClosed}>{replyState.hours}h</Text>
            </Text>
          )}
        </View>
        {phone && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Call ${title}`} hitSlop={8}
            onPress={() => { void Linking.openURL(`tel:${phone}`).catch(() => {}); }}
            style={({ pressed }) => [local.call, pressed && styles.dim]}>
            <PhoneIcon size={18} />
          </Pressable>
        )}
      </View>
      {error && <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : () => request({ manual: true })} /></View>}
      {!data && !error ? <Loading /> : (
        <FlatList
          inverted data={items} keyExtractor={(item) => item.id} keyboardShouldPersistTaps="handled"
          contentContainerStyle={local.list}
          ListFooterComponent={data?.nextCursor && (
            <View style={{ paddingVertical: 12 }}>
              <Button title="Load older messages" secondary busy={loadingMore} onPress={() => request({ more: true })} />
            </View>
          )}
          renderItem={({ item, index }) => {
            const outbound = item.direction === 'outbound';
            const older = items[index + 1];
            const attachment = !item.text && (attachmentTypes[item.type] ?? 'Unsupported message');
            const meta = `${clockTime(item.sentAt)}${outbound && statusText[item.status] ? ` · ${statusText[item.status]}` : ''}`;
            return (
              <View style={local.item}>
                {(!older || !sameDay(item.sentAt, older.sentAt)) && (
                  <View style={local.day}><Text style={local.dayText}>{dayLabel(item.sentAt)}</Text></View>
                )}
                <View style={[local.bubble, outbound ? local.outbound : local.inbound, attachment === 'Photo' && local.photoBubble]}>
                  {attachment === 'Photo' ? (
                    <>
                      <View style={local.photoBox} accessibilityLabel="Photo">
                        <ImageIcon size={30} color={colors.mountain} strokeWidth={1.8} />
                      </View>
                      <View style={local.photoMeta}>
                        <Text style={[local.metaText, outbound && local.metaOut]}>Photo</Text>
                        <Text style={[local.metaText, outbound && local.metaOut]}>{meta}</Text>
                      </View>
                    </>
                  ) : (
                    <>
                      <Text style={[local.message, outbound && local.messageOut, attachment && local.attachment]}>
                        {item.text || attachment}
                      </Text>
                      <View style={local.metaRow}>
                        <Text style={[local.metaText, outbound && local.metaOut]}>{meta}</Text>
                        {outbound && item.status === 'read' && <CheckCheck size={13} color={colors.onTeal} strokeWidth={2.4} />}
                      </View>
                    </>
                  )}
                </View>
                {item.status === 'failed' && <Text style={local.failed}>Failed: WhatsApp rejected the reply</Text>}
                {item.status === 'unknown' && <Text style={local.unknown}>Outcome unknown. Check before sending again.</Text>}
              </View>
            );
          }}
        />
      )}
      {conversation && (
        <View style={[local.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {!canReply && !attempt && (
            <View style={local.closedNote}>
              <Text style={local.closedTitle}>Reply window closed</Text>
              <Text style={local.closedText}>WhatsApp only allows replies within 24 hours of their last message.</Text>
            </View>
          )}
          <ErrorNote error={sendError} />
          <View style={local.composerRow}>
            {attempt ? (
              <View style={{ flex: 1 }}>
                <Button title="Refresh thread" secondary onPress={() => request({ manual: true })} />
              </View>
            ) : (
              <TextInput style={local.input} multiline maxLength={4096}
                value={draft} onChangeText={setDraft} placeholder={canReply ? 'Type a reply' : 'Replies are paused'}
                placeholderTextColor={colors.muted} accessibilityLabel="Type a reply" editable={!sending && canReply} />
            )}
            <Pressable accessibilityRole="button" accessibilityLabel={attempt ? 'Submit same request' : 'Send reply'}
              accessibilityState={{ disabled: sendDisabled, busy: sending }} onPress={submit} disabled={sendDisabled}
              style={({ pressed }) => [local.send, sendDisabled && !sending && local.sendDisabled, pressed && styles.dim]}>
              {sending ? <ActivityIndicator color={colors.onTeal} /> : <SendArrow size={19} color={sendDisabled ? colors.muted : colors.onTeal} />}
            </Pressable>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const makeLocal = (colors) => ({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 14, paddingVertical: 8,
    borderBottomWidth: 1, borderColor: colors.line,
  },
  back: { width: 28, height: 44, justifyContent: 'center', marginLeft: -4 },
  photo: { width: 36, height: 36, borderRadius: 18 },
  title: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 13 },
  hours: { color: colors.tealText, fontWeight: '600' },
  hoursClosed: { color: colors.amberText, fontWeight: '600' },
  call: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 14, paddingVertical: 12 },
  item: { paddingVertical: 4 },
  day: { alignSelf: 'center', backgroundColor: colors.pill, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 10 },
  dayText: { color: colors.muted, fontSize: 12 },
  bubble: { maxWidth: '82%', borderRadius: 16, paddingHorizontal: 13, paddingTop: 8, paddingBottom: 6, gap: 2 },
  inbound: { alignSelf: 'flex-start', backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.line },
  outbound: { alignSelf: 'flex-end', backgroundColor: colors.teal },
  photoBubble: { padding: 6, width: 180 },
  photoBox: { height: 90, borderRadius: 12, backgroundColor: colors.pill, alignItems: 'center', justifyContent: 'center' },
  photoMeta: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 8, paddingBottom: 2 },
  message: { color: colors.ink, fontSize: 15, lineHeight: 20 },
  messageOut: { color: colors.onTeal },
  attachment: { fontStyle: 'italic', color: colors.muted },
  metaText: { color: colors.muted, fontSize: 11 },
  metaRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 3 },
  metaOut: { color: 'rgba(255,255,255,0.85)' },
  failed: { alignSelf: 'flex-end', color: colors.danger, fontSize: 12, fontWeight: '700', marginTop: 4 },
  unknown: { alignSelf: 'flex-end', color: colors.amberText, fontSize: 12, fontWeight: '600', marginTop: 4 },
  footer: { paddingHorizontal: 14, paddingTop: 8, gap: 8 },
  closedNote: {
    backgroundColor: colors.amberWash, borderColor: colors.amberLine, borderWidth: 1.5, borderRadius: 14, padding: 12, gap: 4,
  },
  closedTitle: { color: colors.amberText, fontSize: 15, fontWeight: '800' },
  closedText: { color: colors.ink, fontSize: 13, lineHeight: 18 },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1, minHeight: 44, maxHeight: 110, backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.line,
    borderRadius: 22, paddingHorizontal: 18, paddingTop: 11, paddingBottom: 11, fontSize: 15, color: colors.ink,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { backgroundColor: colors.pill },
});
