import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Dimensions, FlatList, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createReplyRequestId, pagePath } from './api.js';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { BellOff, Check, CheckCheck, ChevronLeft, Clock, FileText, Image as ImageIcon, Lock, MapPin, MessageSquareText, Mic, Paperclip, Phone, Send, Trash2, X } from 'lucide-react-native';
import { Button, ErrorNote, Loading, useUiStyles } from './ui.js';
import Glass, { BlurTargetView } from './Glass.js';
import { useStyles, useTheme } from './theme.js';
import { clockTime, dayLabel, replyWindow, sameDay } from './time.js';
import { usePage } from './usePage.js';
import QuickReplies from './QuickReplies.js';
import MessageActions from './MessageActions.js';
import MessageMedia from './MessageMedia.js';
import { clock, stopVoiceNotes } from './VoiceNote.js';
import Places from './Places.js';
import BottomSheet from './BottomSheet.js';
import ContactCard from './ContactCard.js';
import { TagPill } from './tags.js';
import TemplatePicker from './TemplatePicker.js';
import { TemplateContent } from './Templates.js';
import { waitingForReply } from './templateParts.js';

function StatusMark({ status, color }) {
  if (status === 'sending') return <ActivityIndicator size={11} color={color} accessibilityLabel="Sending" />;
  if (status === 'read') return <CheckCheck size={14} color={color} strokeWidth={2.4} accessibilityLabel="Read" />;
  if (status === 'delivered') return <CheckCheck size={14} color={color} strokeWidth={2.4} accessibilityLabel="Delivered" />;
  if (['accepted', 'sent'].includes(status)) return <Check size={14} color={color} strokeWidth={2.4} accessibilityLabel="Sent" />;
  return null;
}

const composerOptions = [
  { key: 'attach', label: 'Attach', icon: Paperclip },
  { key: 'location', label: 'Location', icon: MapPin },
  { key: 'quick', label: 'Quick replies', icon: MessageSquareText },
];
const statusWords = { sending: 'Sending', accepted: 'Sent', sent: 'Sent', delivered: 'Delivered', read: 'Read' };
const documentPickerTypes = [
  'application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];
const attachmentTypes = { image: 'Photo', video: 'Video', audio: 'Voice message', document: 'Document', sticker: 'Sticker', location: 'Location' };
const voiceRecording = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 };
const voiceLimitMillis = 600_000;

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
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [composerHeight, setComposerHeight] = useState(120);
  const [attachOpen, setAttachOpen] = useState(false);
  const [placesOpen, setPlacesOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [actionFor, setActionFor] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);
  const [notice, setNotice] = useState(null);
  const [recording, setRecording] = useState(false);
  const recorder = useAudioRecorder(voiceRecording);
  const recorderState = useAudioRecorderState(recorder, 250);
  const recordingBusy = useRef(false);
  const input = useRef(null);
  const blurTarget = useRef(null);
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

  function requestFor({ kind, clientRequestId, text, replyTo, file, location, seconds, templateId, values }) {
    if (kind === 'template') {
      return api(`${path}/templates`, { method: 'POST', body: { clientRequestId, templateId, values } });
    }
    if (kind === 'voice') {
      const form = new FormData();
      form.append('clientRequestId', clientRequestId);
      form.append('seconds', String(seconds));
      if (replyTo) form.append('replyTo', replyTo.id);
      form.append('file', { uri: file.uri, name: file.name, type: file.type });
      return api(`${path}/voice-notes`, { method: 'POST', body: form });
    }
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
    setPending((current) => [...current, reply]);
    deliver(reply);
  }

  function sendTemplate({ template, values, text }) {
    setTemplateOpen(false);
    enqueue({
      kind: 'template', type: 'template', text, templateId: template.id, values, replyTo: null,
      template: { name: template.name, displayName: template.displayName, footer: template.footer, buttons: template.buttons },
    });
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

  async function startRecording() {
    if (recordingBusy.current || !canReply) return;
    recordingBusy.current = true;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setSendError('Allow microphone access in Settings to record voice messages.');
        return;
      }
      stopVoiceNotes();
      input.current?.blur();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setSendError(null);
      setRecording(true);
    } catch {
      setSendError('Recording could not start. Try again.');
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    } finally {
      recordingBusy.current = false;
    }
  }

  async function stopRecording(send) {
    if (recordingBusy.current) return;
    recordingBusy.current = true;
    const seconds = recorderState.durationMillis / 1000;
    try {
      await recorder.stop();
      const uri = recorder.uri;
      setRecording(false);
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      if (!send || !uri) return;
      if (seconds < 1) {
        setNotice('Too short to send');
        return;
      }
      enqueue({
        kind: 'voice', type: 'audio', text: null, seconds: Math.round(seconds), localUri: uri,
        file: { uri, name: 'voice.m4a', type: 'audio/mp4' },
        media: { mimeType: 'audio/mp4', filename: null, bytes: null, seconds: Math.round(seconds) },
      });
    } catch {
      setRecording(false);
      setSendError('The recording could not be saved. Try again.');
    } finally {
      recordingBusy.current = false;
    }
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

  const quoteAuthor = (quote) => (quote.direction === 'outbound' ? 'you' : title);

  const conversation = data?.conversation;
  const phone = conversation?.phone ? `+${conversation.phone.replace(/^\+/, '')}` : null;
  const title = conversation?.name || phone || 'Conversation';
  const replyState = replyWindow(conversation?.windowExpiresAt);
  const canReply = replyState.open;
  const overLimit = recording && recorderState.durationMillis >= voiceLimitMillis;
  const closedWhileRecording = recording && !canReply;

  useEffect(() => {
    if (overLimit) void stopRecording(true);
    else if (closedWhileRecording) void stopRecording(false);
  }, [overLimit, closedWhileRecording]);

  useEffect(() => () => { void setAudioModeAsync({ allowsRecording: false }).catch(() => {}); }, []);

  const sendDisabled = !canReply || !draft.trim();
  const windowShare = Math.min(1, replyState.hours / 24);
  const items = [
    ...[...pending].reverse().map((reply) => ({ ...reply, direction: 'outbound', pending: true })),
    ...(data?.items ?? []),
  ];
  const waiting = waitingForReply(items, canReply);
  return (
    <Page style={[styles.page, { paddingBottom: keyboardInset }]}>
      <View style={local.header}>
        <View style={local.headerRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to chats" onPress={goBack} hitSlop={6}
            style={({ pressed }) => [local.round, pressed && styles.dim]}>
            <ChevronLeft size={22} color={colors.ink} strokeWidth={2.2} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Contact details for ${title}`} disabled={!conversation}
            onPress={() => setContactOpen(true)} style={({ pressed }) => [local.identity, pressed && styles.dim]}>
            <Text accessibilityRole="header" numberOfLines={1} style={local.title}>{title}</Text>
            {conversation && (
              <View style={local.subtitleRow}>
                {conversation.muted && <BellOff size={12} color={colors.muted} strokeWidth={2.2} />}
                <Text numberOfLines={1} style={local.subtitle}>{conversation.name && phone ? phone : 'Tap for contact details'}</Text>
              </View>
            )}
          </Pressable>
          {phone ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Call ${title}`} hitSlop={6}
              onPress={() => { void Linking.openURL(`tel:${phone}`).catch(() => {}); }}
              style={({ pressed }) => [local.round, pressed && styles.dim]}>
              <Phone size={18} color={colors.tealText} strokeWidth={2} />
            </Pressable>
          ) : <View style={local.roundSpace} />}
        </View>
        {conversation && (
          <View style={local.windowCard}
            accessibilityLabel={canReply ? `${replyState.hours} hours left to reply` : 'Reply window closed'}>
            <Text style={[local.windowText, !canReply && local.windowClosed]}>
              {canReply ? `${replyState.hours}h left to reply` : 'Reply window closed'}
            </Text>
            <View style={local.track}>
              <View style={[local.fill, { width: `${windowShare * 100}%` }, replyState.hours <= 3 && local.fillLow]} />
            </View>
            {conversation.tags?.slice(0, 2).map((tag) => <TagPill key={tag.id} tag={tag} small />)}
          </View>
        )}
      </View>
      {error && <View style={{ paddingHorizontal: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : () => request({ manual: true })} /></View>}
      <View style={{ flex: 1 }}>
        {!data && !error ? <Loading /> : (
          <BlurTargetView ref={blurTarget} style={[styles.page, { flex: 1 }]}>
            <FlatList
              inverted data={items} keyExtractor={(item) => item.id} keyboardShouldPersistTaps="handled"
              contentContainerStyle={[local.list, { paddingTop: composerHeight + 8 }]}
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
                const photo = (item.type === 'image' || item.type === 'sticker') && item.media;
                const meta = (
                  <View style={[local.metaRow, photo && local.metaPhoto]}>
                    <Text style={local.metaText}>
                      {clockTime(item.sentAt)}{outbound && statusWords[status] ? ` · ${statusWords[status]}` : ''}
                    </Text>
                    {outbound && <StatusMark status={status} color={status === 'read' ? colors.tealText : colors.muted} />}
                  </View>
                );
                return (
                  <View style={local.item}>
                    {(!older || !sameDay(item.sentAt, older.sentAt)) && <Text style={local.day}>{dayLabel(item.sentAt)}</Text>}
                    <Pressable disabled={item.pending} delayLongPress={500} onLongPress={() => setActionFor(item)}
                      accessibilityHint={item.pending ? undefined : 'Long press for reply, react and copy'}
                      style={({ pressed }) => [local.bubble, outbound ? local.outbound : local.inbound, photo && local.photoBubble, item.template && local.templateBubble, pressed && !item.pending && { opacity: 0.85 }]}>
                      {item.template ? (
                        <TemplateContent name={item.template.displayName} body={item.text} footer={item.template.footer}
                          buttons={item.template.buttons} meta={meta} />
                      ) : (
                      <>
                      {item.replyTo && (
                        <View style={local.quote}>
                          <Text style={local.quoteAuthor} numberOfLines={1}>Replying to {quoteAuthor(item.replyTo)}</Text>
                          <Text style={local.quoteText} numberOfLines={2}>
                            {item.replyTo.text || attachmentTypes[item.replyTo.type] || 'Message'}
                          </Text>
                        </View>
                      )}
                      {rich && <MessageMedia item={item} api={api} path={path} outbound={false} onError={setSendError} />}
                      {(item.text || attachment) && (
                        <Text style={[local.message, attachment && local.attachment, rich && local.caption]}>{item.text || attachment}</Text>
                      )}
                      {meta}
                      </>
                      )}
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
          </BlurTargetView>
        )}
        {conversation && (
          <View pointerEvents="box-none" onLayout={(event) => setComposerHeight(event.nativeEvent.layout.height)}
            style={[local.footer, { paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 12) }]}>
            <ErrorNote error={sendError} />
            {notice && <Text style={local.notice}>{notice}</Text>}
            {canReply || recording ? (
            <View style={local.shadow}>
              <Glass target={blurTarget} style={local.composer}>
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
                {recording ? (
                  <View style={local.recordingRow}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Discard recording" hitSlop={4}
                      onPress={() => { void stopRecording(false); }} style={({ pressed }) => [local.tool, pressed && styles.dim]}>
                      <Trash2 size={20} color={colors.danger} strokeWidth={2} />
                    </Pressable>
                    <View style={local.recordingDot} />
                    <Text style={local.recordingTime} accessibilityLiveRegion="polite">
                      {clock(recorderState.durationMillis / 1000)}
                    </Text>
                    <Text style={local.recordingHint} numberOfLines={1}>Recording</Text>
                    <View style={{ flex: 1 }} />
                    <Pressable accessibilityRole="button" accessibilityLabel="Send voice message" onPress={() => { void stopRecording(true); }}
                      style={({ pressed }) => [local.send, pressed && styles.dim]}>
                      <Text style={local.sendText}>Send</Text>
                      <Send size={16} color={colors.canvas} strokeWidth={2.2} />
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <TextInput ref={input} style={local.input} multiline maxLength={4096}
                      value={draft} onChangeText={setDraft} placeholder={canReply ? 'Type a reply' : 'Replies are paused'}
                      onFocus={() => { if (Date.now() < focusBlockedUntil.current) { input.current?.blur(); Keyboard.dismiss(); } }}
                      placeholderTextColor={colors.muted} accessibilityLabel="Type a reply" editable={canReply} />
                    <View style={local.toolbar}>
                      {composerOptions.map(({ key, label, icon: Icon }) => (
                        <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} disabled={!canReply} hitSlop={4}
                          onPress={() => {
                            if (key === 'attach') setAttachOpen(true);
                            else if (key === 'location') setPlacesOpen(true);
                            else setQuickOpen(true);
                          }}
                          style={({ pressed }) => [local.tool, pressed && styles.dim, !canReply && { opacity: 0.4 }]}>
                          <Icon size={20} color={colors.muted} strokeWidth={2} />
                        </Pressable>
                      ))}
                      <View style={{ flex: 1 }} />
                      {draft.trim() ? (
                        <Pressable accessibilityRole="button" accessibilityLabel="Send reply"
                          accessibilityState={{ disabled: sendDisabled }} onPress={submit} disabled={sendDisabled}
                          style={({ pressed }) => [local.send, sendDisabled && local.sendDisabled, pressed && styles.dim]}>
                          <Text style={[local.sendText, sendDisabled && local.sendTextDisabled]}>Send</Text>
                          <Send size={16} color={sendDisabled ? colors.muted : colors.canvas} strokeWidth={2.2} />
                        </Pressable>
                      ) : (
                        <Pressable accessibilityRole="button" accessibilityLabel="Record a voice message"
                          accessibilityState={{ disabled: !canReply }} onPress={() => { void startRecording(); }} disabled={!canReply}
                          style={({ pressed }) => [local.send, !canReply && local.sendDisabled, pressed && styles.dim]}>
                          <Mic size={17} color={canReply ? colors.canvas : colors.muted} strokeWidth={2.2} />
                          <Text style={[local.sendText, !canReply && local.sendTextDisabled]}>Record</Text>
                        </Pressable>
                      )}
                    </View>
                  </>
                )}
              </Glass>
            </View>
            ) : (
              <View style={[local.shadow, local.closedCard]}>
                <View style={local.closedHead}>
                  <View style={[local.closedIcon, waiting && local.waitingIcon]}>
                    {waiting
                      ? <Clock size={19} color={colors.amberText} strokeWidth={2.2} />
                      : <Lock size={19} color={colors.danger} strokeWidth={2.2} />}
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={local.closedTitle}>{waiting ? 'Template sent, waiting for a reply' : 'Reply window closed'}</Text>
                    <Text style={local.closedText}>
                      {waiting
                        ? `The chat opens again as soon as ${conversation.name || 'they'} ${conversation.name ? 'replies' : 'reply'}.`
                        : 'WhatsApp only allows free replies for 24 hours. Send an approved template to start the chat again.'}
                    </Text>
                  </View>
                </View>
                <Button compact={waiting} secondary={waiting} title={waiting ? 'Send another template' : 'Choose a template'}
                  onPress={() => setTemplateOpen(true)} />
              </View>
            )}
          </View>
        )}
      </View>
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
            <View style={local.sheetIcon}><Icon size={20} color={colors.tealText} strokeWidth={2} /></View>
            <View style={{ flex: 1 }}>
              <Text style={local.sheetLabel}>{label}</Text>
              <Text style={local.sheetHint}>{hint}</Text>
            </View>
          </Pressable>
        ))}
        {draft.trim() ? <Text style={local.sheetNote}>Your typed text will be sent as the caption.</Text> : null}
      </BottomSheet>
      <TemplatePicker visible={templateOpen} api={api} path={path} recipient={conversation?.name?.split(/\s+/)[0]}
        onClose={() => setTemplateOpen(false)} onSend={sendTemplate} />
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
  header: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8, gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  roundSpace: { width: 44 },
  identity: { flex: 1, alignItems: 'center', gap: 2 },
  title: { color: colors.ink, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  subtitle: { color: colors.muted, fontSize: 12.5 },
  windowCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.paper, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  windowText: { color: colors.ink, fontSize: 12.5, fontWeight: '600' },
  windowClosed: { color: colors.amberText },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.tile, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.teal },
  fillLow: { backgroundColor: colors.alert },
  list: { paddingHorizontal: 16, paddingBottom: 8 },
  item: { paddingVertical: 3 },
  day: { alignSelf: 'center', color: colors.muted, fontSize: 12, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  bubble: { maxWidth: '82%', borderRadius: 20, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8, gap: 3 },
  inbound: { alignSelf: 'flex-start', backgroundColor: colors.paper },
  outbound: { alignSelf: 'flex-end', backgroundColor: colors.bubbleOut },
  photoBubble: { paddingHorizontal: 4, paddingTop: 4, paddingBottom: 6 },
  message: { color: colors.ink, fontSize: 15, lineHeight: 21 },
  attachment: { fontStyle: 'italic', color: colors.muted },
  caption: { marginTop: 6, paddingHorizontal: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 4 },
  metaPhoto: { paddingHorizontal: 8 },
  metaText: { color: colors.chipText, fontSize: 11 },
  failed: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  below: { alignSelf: 'flex-end', marginTop: 4 },
  pendingActions: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 10, marginTop: 4 },
  action: { color: colors.tealText, fontSize: 12, fontWeight: '700' },
  unknown: { color: colors.amberText, fontSize: 12, fontWeight: '600' },
  quote: { backgroundColor: colors.canvas, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 4 },
  quoteAuthor: { color: colors.tealText, fontSize: 12, fontWeight: '700' },
  quoteText: { color: colors.muted, fontSize: 13, lineHeight: 17 },
  reactionRow: {
    flexDirection: 'row', gap: 2, marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  reactionIn: { alignSelf: 'flex-start', marginLeft: 10 },
  reactionOut: { alignSelf: 'flex-end', marginRight: 10 },
  reactionEmoji: { fontSize: 14 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 6, gap: 8 },
  closedCard: { backgroundColor: colors.paper, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.line },
  closedHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  closedIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.dangerWash, alignItems: 'center', justifyContent: 'center' },
  waitingIcon: { backgroundColor: colors.amberWash },
  closedTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  closedText: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  templateBubble: { width: '84%', maxWidth: '84%', paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0, overflow: 'hidden' },
  notice: { alignSelf: 'center', color: colors.ink, backgroundColor: colors.pill, fontSize: 12, fontWeight: '600', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
  shadow: {
    borderRadius: 24,
    ...Platform.select({ ios: { shadowColor: '#14273A', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }, default: {} }),
  },
  composer: { borderRadius: 24, borderWidth: 1, borderColor: colors.glassEdge, paddingTop: 10, paddingLeft: 16, paddingRight: 8, paddingBottom: 6, gap: 4 },
  replyBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.canvas,
    borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, marginRight: 8,
  },
  input: { minHeight: 36, maxHeight: 110, paddingTop: 6, paddingBottom: 6, paddingRight: 8, fontSize: 15, color: colors.ink },
  toolbar: { flexDirection: 'row', alignItems: 'center', marginLeft: -10 },
  tool: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  send: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.ink },
  sendDisabled: { backgroundColor: colors.pill },
  recordingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: -10, minHeight: 48 },
  recordingDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  recordingTime: { color: colors.ink, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  recordingHint: { color: colors.muted, fontSize: 13 },
  sendText: { color: colors.canvas, fontSize: 14, fontWeight: '700' },
  sendTextDisabled: { color: colors.muted },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 9, borderRadius: 12 },
  sheetIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  sheetLabel: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  sheetHint: { color: colors.muted, fontSize: 12 },
  sheetNote: { color: colors.muted, fontSize: 12, textAlign: 'center', paddingTop: 6 },
});
