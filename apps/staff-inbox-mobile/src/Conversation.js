import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Dimensions, FlatList, Image, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createReplyRequestId, pagePath } from './api.js';
import { CheckCheck, Image as ImageIcon, MapPin, MessageSquareText, Paperclip, Plus, X } from 'lucide-react-native';
import { Avatar, Button, Chevron, ErrorNote, Loading, PhoneIcon, SendArrow, initialsOf, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { clockTime, dayLabel, replyWindow, sameDay } from './time.js';
import { usePage } from './usePage.js';
import QuickReplies from './QuickReplies.js';

const statusText = {
  accepted: 'Sent', sent: 'Sent', delivered: 'Delivered', read: 'Read',
};
const composerOptions = [
  { key: 'attach', label: 'Attach', icon: Paperclip },
  { key: 'location', label: 'Location', icon: MapPin },
  { key: 'quick', label: 'Quick replies', icon: MessageSquareText },
];
const attachmentTypes = { image: 'Photo', video: 'Video', audio: 'Audio', document: 'Document', sticker: 'Sticker', location: 'Location' };

export default function Conversation({ api, id, goBack }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const path = `/conversations/${id}`;
  const load = useCallback((cursor) => api(pagePath(path, { cursor })), [api, path]);
  const { data, error, request, loadingMore } = usePage(load);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState([]);
  const [sendError, setSendError] = useState(null);
  const [failedPhoto, setFailedPhoto] = useState(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [trayNotice, setTrayNotice] = useState(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const insets = useSafeAreaInsets();
  const queue = useRef(Promise.resolve());
  const readThrough = useRef(0);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardOpen(true);
      if (Platform.OS === 'android') {
        setKeyboardInset(Math.max(0, Dimensions.get('screen').height - event.endCoordinates.screenY));
      }
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardOpen(false);
      setKeyboardInset(0);
    });
    return () => { shown.remove(); hidden.remove(); };
  }, []);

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
    if (!data || !pending.length) return;
    const recorded = new Set(data.items.map((message) => message.clientRequestId).filter(Boolean));
    if (pending.some((reply) => recorded.has(reply.clientRequestId))) {
      setPending((current) => current.filter((reply) => !recorded.has(reply.clientRequestId)));
    }
  }, [data, pending]);

  const updatePending = (clientRequestId, changes) => setPending((current) => current.map((reply) => (
    reply.clientRequestId === clientRequestId ? { ...reply, ...changes } : reply
  )));

  function deliver({ clientRequestId, text }) {
    updatePending(clientRequestId, { state: 'sending' });
    queue.current = queue.current.then(async () => {
      try {
        const reply = await api(`${path}/replies`, { method: 'POST', body: { clientRequestId, text } });
        updatePending(clientRequestId, { state: 'sent' });
        if (reply.status === 'unknown') setSendError('WhatsApp may have received a reply. Check its status before sending another.');
      } catch (err) {
        const uncertain = !err.status || err.status >= 500;
        updatePending(clientRequestId, { state: uncertain ? 'uncertain' : 'rejected', error: uncertain ? null : err.message });
      } finally {
        void request({ manual: true });
      }
    });
  }

  function submit() {
    const text = draft.trim();
    if (!text) return;
    const reply = { id: `pending-${createReplyRequestId()}`, clientRequestId: createReplyRequestId(), text, sentAt: new Date().toISOString(), state: 'sending' };
    setDraft('');
    setSendError(null);
    setTrayOpen(false);
    setPending((current) => [...current, reply]);
    deliver(reply);
  }

  function discard(clientRequestId) {
    setPending((current) => current.filter((reply) => reply.clientRequestId !== clientRequestId));
  }

  const conversation = data?.conversation;
  const phone = conversation?.phone ? `+${conversation.phone.replace(/^\+/, '')}` : null;
  const title = conversation?.name || phone || 'Conversation';
  const photo = conversation?.avatarUrl;
  const replyState = replyWindow(conversation?.windowExpiresAt);
  const canReply = replyState.open;
  const sendDisabled = !canReply || !draft.trim();
  const items = [
    ...[...pending].reverse().map((reply) => ({ ...reply, direction: 'outbound', type: 'text', pending: true })),
    ...(data?.items ?? []),
  ];
  return (
    <Page style={[styles.page, { paddingBottom: keyboardInset }]}>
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
            const status = item.pending ? (item.state === 'sent' ? 'sent' : null) : item.status;
            const meta = `${clockTime(item.sentAt)}${outbound && statusText[status] ? ` · ${statusText[status]}` : ''}`;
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
                {(item.state === 'sending' || item.status === 'sending') && <Text style={local.sending}>Sending</Text>}
                {item.state === 'uncertain' && (
                  <View style={local.pendingActions}>
                    <Text style={local.unknown}>Not confirmed.</Text>
                    <Pressable accessibilityRole="button" hitSlop={8} onPress={() => deliver(item)}>
                      <Text style={local.action}>Retry</Text>
                    </Pressable>
                  </View>
                )}
                {item.state === 'rejected' && (
                  <View style={local.pendingActions}>
                    <Text style={local.failed}>{item.error || 'Not sent'}</Text>
                    <Pressable accessibilityRole="button" hitSlop={8} onPress={() => discard(item.clientRequestId)}>
                      <Text style={local.action}>Remove</Text>
                    </Pressable>
                  </View>
                )}
                {item.status === 'failed' && <Text style={[local.failed, local.below]}>Failed: WhatsApp rejected the reply</Text>}
                {item.status === 'unknown' && <Text style={[local.unknown, local.below]}>Outcome unknown. Check before sending again.</Text>}
              </View>
            );
          }}
        />
      )}
      {conversation && (
        <View style={[local.footer, { paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 12) }]}>
          {!canReply && (
            <View style={local.closedNote}>
              <Text style={local.closedTitle}>Reply window closed</Text>
              <Text style={local.closedText}>WhatsApp only allows replies within 24 hours of their last message.</Text>
            </View>
          )}
          <ErrorNote error={sendError} />
          {trayOpen && (
            <View style={local.tray}>
              <View style={local.trayRow}>
                {composerOptions.map(({ key, label, icon: Icon }) => (
                  <Pressable key={key} accessibilityRole="button" accessibilityLabel={label}
                    onPress={() => {
                      if (key !== 'quick') { setTrayNotice(`${label} is on the way.`); return; }
                      setTrayOpen(false);
                      setQuickOpen(true);
                    }}
                    style={({ pressed }) => [local.trayOption, pressed && styles.dim]}>
                    <View style={local.trayIcon}><Icon size={20} color={colors.tealText} strokeWidth={2} /></View>
                    <Text style={local.trayLabel}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              {trayNotice && <Text style={local.trayNotice}>{trayNotice}</Text>}
            </View>
          )}
          <View style={local.composerRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={trayOpen ? 'Close options' : 'More options'}
              accessibilityState={{ expanded: trayOpen, disabled: !canReply }} disabled={!canReply} hitSlop={6}
              onPress={() => { setTrayNotice(null); setTrayOpen((open) => !open); }}
              style={({ pressed }) => [local.plus, pressed && styles.dim]}>
              {trayOpen
                ? <X size={24} color={colors.ink} strokeWidth={2} />
                : <Plus size={26} color={canReply ? colors.ink : colors.muted} strokeWidth={2} />}
            </Pressable>
            <TextInput style={local.input} multiline maxLength={4096}
              value={draft} onChangeText={setDraft} placeholder={canReply ? 'Type a reply' : 'Replies are paused'}
              placeholderTextColor={colors.muted} accessibilityLabel="Type a reply" editable={canReply} />
            <Pressable accessibilityRole="button" accessibilityLabel="Send reply"
              accessibilityState={{ disabled: sendDisabled }} onPress={submit} disabled={sendDisabled}
              style={({ pressed }) => [local.send, sendDisabled && local.sendDisabled, pressed && styles.dim]}>
              <SendArrow size={19} color={sendDisabled ? colors.muted : colors.onTeal} />
            </Pressable>
          </View>
        </View>
      )}
      <QuickReplies visible={quickOpen} api={api} onClose={() => setQuickOpen(false)}
        onPick={(text) => {
          setDraft((current) => (current.trim() ? `${current.trimEnd()} ${text}` : text));
          setQuickOpen(false);
        }} />
    </Page>
  );
}

const Page = Platform.OS === 'ios' ? (props) => <KeyboardAvoidingView {...props} behavior="padding" /> : View;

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
  failed: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  below: { alignSelf: 'flex-end', marginTop: 4 },
  sending: { alignSelf: 'flex-end', color: colors.muted, fontSize: 12, marginTop: 4 },
  pendingActions: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 10, marginTop: 4 },
  action: { color: colors.tealText, fontSize: 12, fontWeight: '700' },
  unknown: { color: colors.amberText, fontSize: 12, fontWeight: '600' },
  footer: { paddingHorizontal: 14, paddingTop: 8, gap: 8 },
  closedNote: {
    backgroundColor: colors.amberWash, borderColor: colors.amberLine, borderWidth: 1.5, borderRadius: 14, padding: 12, gap: 4,
  },
  closedTitle: { color: colors.amberText, fontSize: 15, fontWeight: '800' },
  closedText: { color: colors.ink, fontSize: 13, lineHeight: 18 },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  plus: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  tray: { backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.line, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 8, gap: 8 },
  trayRow: { flexDirection: 'row', justifyContent: 'space-around' },
  trayOption: { alignItems: 'center', gap: 6, minWidth: 84 },
  trayIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  trayLabel: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  trayNotice: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  input: {
    flex: 1, minHeight: 44, maxHeight: 110, backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.line,
    borderRadius: 22, paddingHorizontal: 18, paddingTop: 11, paddingBottom: 11, fontSize: 15, color: colors.ink,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { backgroundColor: colors.pill },
});
