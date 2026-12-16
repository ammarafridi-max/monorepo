import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Dimensions, FlatList, Image, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createReplyRequestId, pagePath } from './api.js';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Check, CheckCheck, FileText, Image as ImageIcon, MapPin, MessageSquareText, Paperclip, Plus, X } from 'lucide-react-native';
import { Avatar, Button, Chevron, ErrorNote, Loading, PhoneIcon, SendArrow, initialsOf, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { clockTime, dayLabel, replyWindow, sameDay } from './time.js';
import { usePage } from './usePage.js';
import QuickReplies from './QuickReplies.js';
import MessageActions from './MessageActions.js';
import MessageMedia from './MessageMedia.js';
import Places from './Places.js';
import BottomSheet from './BottomSheet.js';
import ContactCard from './ContactCard.js';
import { TagRow } from './tags.js';

function StatusMark({ status, color }) {
  if (status === 'sending') return <ActivityIndicator size={11} color={color} accessibilityLabel="Sending" />;
  if (status === 'read') return <CheckCheck size={14} color={color} strokeWidth={2.4} accessibilityLabel="Read" />;
  if (['accepted', 'sent', 'delivered'].includes(status)) return <Check size={14} color={color} strokeWidth={2.4} accessibilityLabel="Delivered" />;
  return null;
}

const composerOptions = [
  { key: 'attach', label: 'Attach', icon: Paperclip },
  { key: 'location', label: 'Location', icon: MapPin },
  { key: 'quick', label: 'Quick replies', icon: MessageSquareText },
];
const documentPickerTypes = [
  'application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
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
  const [attachOpen, setAttachOpen] = useState(false);
  const [placesOpen, setPlacesOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [actionFor, setActionFor] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);
  const [notice, setNotice] = useState(null);
  const input = useRef(null);
  const focusBlockedUntil = useRef(0);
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

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 2000);
    return () => clearTimeout(timer);
  }, [notice]);

  function requestFor({ kind, clientRequestId, text, replyTo, file, location }) {
    if (kind === 'file') {
      const form = new FormData();
      form.append('clientRequestId', clientRequestId);
      if (text) form.append('caption', text);
      if (replyTo) form.append('replyTo', replyTo.id);
      form.append('file', { uri: file.uri, name: file.name, type: file.type });
      return api(`${path}/attachments`, { method: 'POST', body: form });
    }
    if (kind === 'place') {
      return api(`${path}/locations`, {
        method: 'POST', body: { clientRequestId, placeId: location.id, ...(replyTo && { replyTo: replyTo.id }) },
      });
    }
    return api(`${path}/replies`, {
      method: 'POST', body: { clientRequestId, text, ...(replyTo && { replyTo: replyTo.id }) },
    });
  }

  function deliver(item) {
    const { clientRequestId } = item;
    updatePending(clientRequestId, { state: 'sending' });
    queue.current = queue.current.then(async () => {
      try {
        const reply = await requestFor(item);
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
    enqueue({ kind: 'text', type: 'text', text });
  }

  function enqueue(fields) {
    const reply = {
      id: `pending-${createReplyRequestId()}`, clientRequestId: createReplyRequestId(),
      sentAt: new Date().toISOString(), state: 'sending', replyTo: replyingTo, ...fields,
    };
    setDraft('');
    setReplyingTo(null);
    setSendError(null);
    setTrayOpen(false);
    setPending((current) => [...current, reply]);
    deliver(reply);
  }

  function enqueueFile({ uri, name, mimeType, size }, type) {
    const caption = draft.trim() || null;
    const filename = name || (type === 'image' ? `photo.${mimeType === 'image/png' ? 'png' : 'jpg'}` : 'document');
    enqueue({
      kind: 'file', type, text: caption, file: { uri, name: filename, type: mimeType },
      media: { mimeType, filename: type === 'image' ? null : filename, bytes: size ?? null },
      ...(type === 'image' && { localUri: uri }),
    });
  }

  async function pickPhoto() {
    setAttachOpen(false);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return;
    const mimeType = asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
    enqueueFile({ uri: asset.uri, name: asset.fileName, mimeType, size: asset.fileSize }, 'image');
  }

  async function pickDocument() {
    setAttachOpen(false);
    const result = await DocumentPicker.getDocumentAsync({ type: documentPickerTypes, copyToCacheDirectory: true });
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return;
    if (asset.size && asset.size > 16 * 1024 * 1024) {
      setSendError('Files can be up to 16 MB.');
      return;
    }
    enqueueFile({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType || 'application/pdf', size: asset.size }, 'document');
  }

  function sendPlace(place) {
    setPlacesOpen(false);
    enqueue({ kind: 'place', type: 'location', location: place });
  }

  function discard(clientRequestId) {
    setPending((current) => current.filter((reply) => reply.clientRequestId !== clientRequestId));
  }

  async function react(message, emoji) {
    setActionFor(null);
    focusBlockedUntil.current = Date.now() + 700;
    input.current?.blur();
    Keyboard.dismiss();
    try {
      await api(`${path}/messages/${message.id}/reaction`, { method: 'PUT', body: { emoji } });
    } catch (err) {
      setSendError(err.message);
    } finally {
      void request({ manual: true });
    }
  }

  function startReply(message) {
    setActionFor(null);
    setReplyingTo({ id: message.id, direction: message.direction, type: message.type, text: message.text });
    input.current?.focus();
  }

  async function copy(message) {
    setActionFor(null);
    await Clipboard.setStringAsync(message.text);
    setNotice('Copied');
  }

  function correct(message) {
    setActionFor(null);
    setDraft(message.text);
    input.current?.focus();
  }

  const quoteAuthor = (quote) => (quote.direction === 'outbound' ? 'You' : title);

  const conversation = data?.conversation;
  const phone = conversation?.phone ? `+${conversation.phone.replace(/^\+/, '')}` : null;
  const title = conversation?.name || phone || 'Conversation';
  const photo = conversation?.avatarUrl;
  const replyState = replyWindow(conversation?.windowExpiresAt);
  const canReply = replyState.open;
  const sendDisabled = !canReply || !draft.trim();
  const items = [
    ...[...pending].reverse().map((reply) => ({ ...reply, direction: 'outbound', pending: true })),
    ...(data?.items ?? []),
  ];
  return (
    <Page style={[styles.page, { paddingBottom: keyboardInset }]}>
      <View style={local.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to chats" onPress={goBack} hitSlop={12}
          style={({ pressed }) => [local.back, pressed && styles.dim]}>
          <Chevron color={colors.ink} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Contact details for ${title}`} disabled={!conversation}
          onPress={() => setContactOpen(true)} style={({ pressed }) => [local.identity, pressed && styles.dim]}>
        {conversation && (photo && photo !== failedPhoto ? (
          <Image source={{ uri: photo }} style={local.photo} onError={() => setFailedPhoto(photo)} />
        ) : <Avatar label={conversation.name ? Array.from(conversation.name.trim())[0].toUpperCase() : initialsOf(conversation.phone)} size={36} />)}
        <View style={{ flex: 1, gap: 2 }}>
          <View style={local.titleRow}>
            <Text accessibilityRole="header" numberOfLines={1} style={local.title}>{title}</Text>
            {conversation?.tags?.length > 0 && <TagRow tags={conversation.tags} />}
          </View>
          {conversation && (
            <Text numberOfLines={1} style={local.subtitle}
              accessibilityLabel={`${conversation.name && phone ? `${phone}. ` : ''}${replyState.hours} hours left to reply`}>
              {conversation.name && phone ? `${phone} · ` : ''}
              <Text style={canReply ? local.hours : local.hoursClosed}>{replyState.hours}h</Text>
            </Text>
          )}
        </View>
        </Pressable>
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
            const rich = Boolean(item.media || item.location);
            const attachment = !item.text && !rich && (attachmentTypes[item.type] ?? 'Unsupported message');
            const status = item.pending ? (item.state === 'sent' ? 'sent' : item.state) : item.status;
            return (
              <View style={local.item}>
                {(!older || !sameDay(item.sentAt, older.sentAt)) && (
                  <View style={local.day}><Text style={local.dayText}>{dayLabel(item.sentAt)}</Text></View>
                )}
                <Pressable disabled={item.pending} delayLongPress={500} onLongPress={() => setActionFor(item)}
                  accessibilityHint={item.pending ? undefined : 'Long press for reply, react and copy'}
                  style={({ pressed }) => [local.bubble, outbound ? local.outbound : local.inbound, (item.type === 'image' || item.type === 'sticker') && item.media && local.photoBubble, pressed && !item.pending && { opacity: 0.85 }]}>
                  {item.replyTo && (
                    <View style={[local.quote, outbound && local.quoteOut]}>
                      <Text style={[local.quoteAuthor, outbound && local.quoteTextOut]} numberOfLines={1}>{quoteAuthor(item.replyTo)}</Text>
                      <Text style={[local.quoteText, outbound && local.quoteTextOut]} numberOfLines={2}>
                        {item.replyTo.text || attachmentTypes[item.replyTo.type] || 'Message'}
                      </Text>
                    </View>
                  )}
                  {rich && (
                    <MessageMedia item={item} api={api} path={path} outbound={outbound} onError={setSendError} />
                  )}
                  {(item.text || attachment) && (
                    <Text style={[local.message, outbound && local.messageOut, attachment && local.attachment, rich && local.caption]}>
                      {item.text || attachment}
                    </Text>
                  )}
                  <View style={local.metaRow}>
                    <Text style={[local.metaText, outbound && local.metaOut]}>{clockTime(item.sentAt)}</Text>
                    {outbound && <StatusMark status={status} color={colors.onTeal} />}
                  </View>
                </Pressable>
                {(item.customerReaction || item.staffReaction) && (
                  <View style={[local.reactionRow, outbound ? local.reactionOut : local.reactionIn]}>
                    {[item.customerReaction, item.staffReaction].filter(Boolean).map((emoji, position) => (
                      <Text key={position} style={local.reactionEmoji}>{emoji}</Text>
                    ))}
                  </View>
                )}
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
          {notice && <Text style={local.notice}>{notice}</Text>}
          {replyingTo && (
            <View style={local.replyBar}>
              <View style={{ flex: 1 }}>
                <Text style={local.quoteAuthor} numberOfLines={1}>Replying to {quoteAuthor(replyingTo)}</Text>
                <Text style={local.quoteText} numberOfLines={1}>{replyingTo.text || attachmentTypes[replyingTo.type] || 'Message'}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Cancel reply" hitSlop={10} onPress={() => setReplyingTo(null)}>
                <X size={18} color={colors.muted} strokeWidth={2} />
              </Pressable>
            </View>
          )}
          {trayOpen && (
            <View style={local.tray}>
              <View style={local.trayRow}>
                {composerOptions.map(({ key, label, icon: Icon }) => (
                  <Pressable key={key} accessibilityRole="button" accessibilityLabel={label}
                    onPress={() => {
                      setTrayOpen(false);
                      if (key === 'attach') setAttachOpen(true);
                      else if (key === 'location') setPlacesOpen(true);
                      else setQuickOpen(true);
                    }}
                    style={({ pressed }) => [local.trayOption, pressed && styles.dim]}>
                    <View style={local.trayIcon}><Icon size={20} color={colors.tealText} strokeWidth={2} /></View>
                    <Text style={local.trayLabel}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          <View style={local.composerRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={trayOpen ? 'Close options' : 'More options'}
              accessibilityState={{ expanded: trayOpen, disabled: !canReply }} disabled={!canReply} hitSlop={6}
              onPress={() => setTrayOpen((open) => !open)}
              style={({ pressed }) => [local.plus, pressed && styles.dim]}>
              {trayOpen
                ? <X size={24} color={colors.ink} strokeWidth={2} />
                : <Plus size={26} color={canReply ? colors.ink : colors.muted} strokeWidth={2} />}
            </Pressable>
            <TextInput ref={input} style={local.input} multiline maxLength={4096}
              value={draft} onChangeText={setDraft} placeholder={canReply ? 'Type a reply' : 'Replies are paused'}
              onFocus={() => { if (Date.now() < focusBlockedUntil.current) { input.current?.blur(); Keyboard.dismiss(); } }}
              placeholderTextColor={colors.muted} accessibilityLabel="Type a reply" editable={canReply} />
            <Pressable accessibilityRole="button" accessibilityLabel="Send reply"
              accessibilityState={{ disabled: sendDisabled }} onPress={submit} disabled={sendDisabled}
              style={({ pressed }) => [local.send, sendDisabled && local.sendDisabled, pressed && styles.dim]}>
              <SendArrow size={19} color={sendDisabled ? colors.muted : colors.onTeal} />
            </Pressable>
          </View>
        </View>
      )}
      <MessageActions message={actionFor} canRespond={canReply} onClose={() => setActionFor(null)}
        onReact={(emoji) => react(actionFor, emoji)} onReply={() => startReply(actionFor)}
        onCopy={() => copy(actionFor)} onCorrect={() => correct(actionFor)} />
      <BottomSheet visible={attachOpen} title="Attach" onClose={() => setAttachOpen(false)}>
        {[
          { key: 'photo', label: 'Photo', hint: 'JPEG or PNG, up to 5 MB', icon: ImageIcon, run: pickPhoto },
          { key: 'document', label: 'Document', hint: 'PDF, Word, Excel or text, up to 16 MB', icon: FileText, run: pickDocument },
        ].map(({ key, label, hint, icon: Icon, run }) => (
          <Pressable key={key} accessibilityRole="button" onPress={() => { void run(); }}
            style={({ pressed }) => [local.sheetRow, pressed && { backgroundColor: colors.wash }]}>
            <View style={local.trayIcon}><Icon size={20} color={colors.tealText} strokeWidth={2} /></View>
            <View style={{ flex: 1 }}>
              <Text style={local.sheetLabel}>{label}</Text>
              <Text style={local.sheetHint}>{hint}</Text>
            </View>
          </Pressable>
        ))}
        {draft.trim() ? <Text style={local.sheetNote}>Your typed text will be sent as the caption.</Text> : null}
      </BottomSheet>
      <Places visible={placesOpen} api={api} onClose={() => setPlacesOpen(false)} onPick={sendPlace} />
      <ContactCard visible={contactOpen} conversation={conversation} phone={phone} api={api} path={path}
        onClose={() => setContactOpen(false)} onSaved={() => { void request({ manual: true }); }} />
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
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 28, height: 44, justifyContent: 'center', marginLeft: -4 },
  photo: { width: 36, height: 36, borderRadius: 18 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1, color: colors.ink, fontSize: 16, fontWeight: '800' },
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
  photoBubble: { paddingHorizontal: 4, paddingTop: 4, paddingBottom: 5 },
  message: { color: colors.ink, fontSize: 15, lineHeight: 20 },
  messageOut: { color: colors.onTeal },
  attachment: { fontStyle: 'italic', color: colors.muted },
  metaText: { color: colors.muted, fontSize: 11 },
  metaRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 3 },
  metaOut: { color: 'rgba(255,255,255,0.85)' },
  failed: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  below: { alignSelf: 'flex-end', marginTop: 4 },
  pendingActions: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 10, marginTop: 4 },
  action: { color: colors.tealText, fontSize: 12, fontWeight: '700' },
  unknown: { color: colors.amberText, fontSize: 12, fontWeight: '600' },
  footer: { paddingHorizontal: 14, paddingTop: 8, gap: 8 },
  closedNote: {
    backgroundColor: colors.amberWash, borderColor: colors.amberLine, borderWidth: 1.5, borderRadius: 14, padding: 12, gap: 4,
  },
  closedTitle: { color: colors.amberText, fontSize: 15, fontWeight: '800' },
  closedText: { color: colors.ink, fontSize: 13, lineHeight: 18 },
  quote: { borderLeftWidth: 3, borderColor: colors.teal, backgroundColor: colors.canvas, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, marginBottom: 4 },
  quoteOut: { borderColor: 'rgba(255,255,255,0.85)', backgroundColor: 'rgba(0,0,0,0.12)' },
  quoteAuthor: { color: colors.tealText, fontSize: 12, fontWeight: '700' },
  quoteText: { color: colors.muted, fontSize: 13, lineHeight: 17 },
  quoteTextOut: { color: 'rgba(255,255,255,0.9)' },
  reactionRow: {
    flexDirection: 'row', gap: 2, marginTop: -6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 12,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  reactionIn: { alignSelf: 'flex-start', marginLeft: 10 },
  reactionOut: { alignSelf: 'flex-end', marginRight: 10 },
  reactionEmoji: { fontSize: 14 },
  replyBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.paper, borderLeftWidth: 3,
    borderColor: colors.teal, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8,
  },
  notice: { alignSelf: 'center', color: colors.ink, backgroundColor: colors.pill, fontSize: 12, fontWeight: '600', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  plus: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  tray: { backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.line, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 8, gap: 8 },
  trayRow: { flexDirection: 'row', justifyContent: 'space-around' },
  trayOption: { alignItems: 'center', gap: 6, minWidth: 84 },
  trayIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  trayLabel: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 9, borderRadius: 12 },
  sheetLabel: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  sheetHint: { color: colors.muted, fontSize: 12 },
  sheetNote: { color: colors.muted, fontSize: 12, textAlign: 'center', paddingTop: 6 },
  caption: { marginTop: 6 },
  input: {
    flex: 1, minHeight: 44, maxHeight: 110, backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.line,
    borderRadius: 22, paddingHorizontal: 18, paddingTop: 11, paddingBottom: 11, fontSize: 15, color: colors.ink,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { backgroundColor: colors.pill },
});
