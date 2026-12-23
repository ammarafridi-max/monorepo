import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Archive, FileText, Image as ImageIcon, Paperclip, Send, UserRound, X } from 'lucide-react-native';
import { createReplyRequestId } from './api.js';
import { DetailHeader, useRecord } from './Detail.js';
import { ErrorNote, Loading, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { listTime } from './time.js';
import BottomSheet from './BottomSheet.js';
import { attachmentLabel, collapsedLine, recipientsLine, senderLabel, threadPreview } from './mailParts.js';

const fileLimit = 16 * 1024 * 1024;
const Page = Platform.OS === 'ios' ? (props) => <KeyboardAvoidingView {...props} behavior="padding" /> : View;

function MessageCard({ message, mailbox, expanded, onToggle, openAttachment }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [quotedOpen, setQuotedOpen] = useState(false);
  const outbound = message.direction === 'outbound';
  const sender = outbound ? 'VisaWadi' : senderLabel(message.from ?? {});
  return (
    <View style={[local.card, outbound && local.cardOutbound]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={onToggle} style={local.cardHead}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={local.sender}>{sender}</Text>
          <Text numberOfLines={1} style={local.meta}>
            {expanded ? recipientsLine(message, mailbox) || message.from?.email : collapsedLine(message)}
          </Text>
        </View>
        {!expanded && message.attachments?.length > 0 && <Paperclip size={14} color={colors.muted} strokeWidth={2.2} />}
        <Text style={local.time}>{listTime(message.sentAt)}</Text>
      </Pressable>
      {expanded && (
        <View style={local.cardBody}>
          {message.text ? <Text selectable style={local.text}>{message.text}</Text> : null}
          {message.quoted ? (
            <>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: quotedOpen }} hitSlop={6}
                onPress={() => setQuotedOpen((open) => !open)}>
                <Text style={local.quotedToggle}>{quotedOpen ? 'Hide quoted text' : 'Show quoted text'}</Text>
              </Pressable>
              {quotedOpen && <Text selectable style={local.quoted}>{message.quoted}</Text>}
            </>
          ) : null}
          {message.attachments?.length > 0 && (
            <View style={local.files}>
              {message.attachments.map((file) => (
                <Pressable key={file.attachmentId} accessibilityRole="button" accessibilityLabel={`Open ${file.filename}`}
                  onPress={() => openAttachment(message, file)} style={({ pressed }) => [local.file, pressed && { opacity: 0.6 }]}>
                  <Paperclip size={15} color={colors.tealText} strokeWidth={2.2} />
                  <Text numberOfLines={1} style={local.fileText}>{attachmentLabel(file)}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

export default function MailThread({ api, id, origin, goBack, openRecord }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const insets = useSafeAreaInsets();
  const load = useCallback(() => api(`/mail/threads/${id}`), [api, id]);
  const { record, error, reload } = useRecord(load, goBack);
  const [expanded, setExpanded] = useState(() => new Set());
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState([]);
  const [attachOpen, setAttachOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState(null);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const requestId = useRef(createReplyRequestId());
  const sendingNow = useRef(false);
  const markedRead = useRef(false);
  const scroller = useRef(null);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardOpen(true);
      if (Platform.OS === 'android') setKeyboardInset(Math.max(0, Dimensions.get('screen').height - event.endCoordinates.screenY));
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardOpen(false);
      setKeyboardInset(0);
    });
    return () => { shown.remove(); hidden.remove(); };
  }, []);

  useEffect(() => {
    if (!record || markedRead.current || !record.thread.unread) return;
    markedRead.current = true;
    api(`/mail/threads/${id}/read`, { method: 'PATCH' }).catch(() => { markedRead.current = false; });
  }, [api, id, record]);

  const messages = record?.messages ?? [];
  const lastId = messages.at(-1)?.id;
  const isExpanded = (messageId) => messageId === lastId || expanded.has(messageId);
  const toggle = (messageId) => setExpanded((current) => {
    const next = new Set(current);
    if (next.has(messageId)) next.delete(messageId);
    else next.add(messageId);
    return next;
  });

  async function openAttachment(message, file) {
    setNote(null);
    try {
      const { path } = await api(`/mail/threads/${id}/messages/${message.id}/attachments/${encodeURIComponent(file.attachmentId)}`);
      await Linking.openURL(`${origin.replace(/\/$/, '')}${path}`);
    } catch (err) {
      setNote(err.message || 'The attachment could not be opened.');
    }
  }

  async function archive() {
    setNote(null);
    try {
      await api(`/mail/threads/${id}/archive`, { method: 'POST', body: {} });
      goBack();
    } catch (err) {
      setNote(err.message);
    }
  }

  function addFile(file) {
    const total = files.reduce((sum, item) => sum + (item.size ?? 0), 0) + (file.size ?? 0);
    if (total > fileLimit) {
      setNote('Attachments can be up to 16 MB in total.');
      return;
    }
    setNote(null);
    setFiles((current) => [...current, { ...file, key: createReplyRequestId() }]);
  }

  async function pickPhoto() {
    setAttachOpen(false);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return;
    const mimeType = asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
    addFile({ uri: asset.uri, name: asset.fileName || `photo.${mimeType === 'image/png' ? 'png' : 'jpg'}`, mimeType, size: asset.fileSize ?? 0 });
  }

  async function pickDocument() {
    setAttachOpen(false);
    const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return;
    addFile({ uri: asset.uri, name: asset.name || 'document', mimeType: asset.mimeType || 'application/octet-stream', size: asset.size ?? 0 });
  }

  async function send() {
    const text = draft.trim();
    if (!text || sendingNow.current) return;
    sendingNow.current = true;
    setSending(true);
    setNote(null);
    try {
      let body = { text, clientRequestId: requestId.current };
      if (files.length) {
        const form = new FormData();
        form.append('text', text);
        form.append('clientRequestId', requestId.current);
        for (const file of files) form.append('file', { uri: file.uri, name: file.name, type: file.mimeType });
        body = form;
      }
      await api(`/mail/threads/${id}/replies`, { method: 'POST', body });
      requestId.current = createReplyRequestId();
      setDraft('');
      setFiles([]);
      Keyboard.dismiss();
      await reload();
      setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
    } catch (err) {
      if (err.status && err.status < 500 && err.status !== 409) requestId.current = createReplyRequestId();
      setNote(err.message);
    } finally {
      sendingNow.current = false;
      setSending(false);
    }
  }

  if (!record) {
    return (
      <View style={styles.page}>
        <DetailHeader title="Email" goBack={goBack} avatar={false} />
        {error ? <View style={{ padding: 20 }}><ErrorNote error={error.message} retry={reload} /></View> : <Loading />}
      </View>
    );
  }

  const { subject } = threadPreview(record.thread);
  return (
    <Page style={[styles.page, { paddingBottom: keyboardInset }]}>
      <DetailHeader title={subject} subtitle={senderLabel(record.thread)} goBack={goBack} avatar={false}
        actions={[{ icon: Archive, label: 'Archive', onPress: () => { void archive(); } }]} />
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={local.content} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => { if (!expanded.size) scroller.current?.scrollToEnd({ animated: false }); }}>
        {record.lead && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Open lead ${record.lead.name}`}
            onPress={() => openRecord({ type: 'lead', id: record.lead.id })} style={({ pressed }) => [local.lead, pressed && { opacity: 0.6 }]}>
            <UserRound size={17} color={colors.tealText} strokeWidth={2.2} />
            <Text numberOfLines={1} style={local.leadText}>{[record.lead.name, record.lead.country].filter(Boolean).join(' · ')}</Text>
            <Text style={local.leadLink}>Lead</Text>
          </Pressable>
        )}
        {messages.map((message) => (
          <MessageCard key={message.id} message={message} mailbox={record.mailbox} expanded={isExpanded(message.id)}
            onToggle={() => toggle(message.id)} openAttachment={openAttachment} />
        ))}
      </ScrollView>
      <View style={[local.footer, { paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 12) }]}>
        <ErrorNote error={note} />
        {files.length > 0 && (
          <View style={local.files}>
            {files.map((file) => (
              <View key={file.key} style={local.file}>
                <Paperclip size={15} color={colors.tealText} strokeWidth={2.2} />
                <Text numberOfLines={1} style={local.fileText}>{attachmentLabel({ filename: file.name, bytes: file.size })}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${file.name}`} hitSlop={8}
                  onPress={() => setFiles((current) => current.filter((item) => item.key !== file.key))}>
                  <X size={16} color={colors.muted} strokeWidth={2} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
        <View style={local.composer}>
          <TextInput style={local.input} multiline maxLength={10_000} value={draft} onChangeText={setDraft}
            placeholder="Write a reply" placeholderTextColor={colors.muted} accessibilityLabel="Write a reply" />
          <View style={local.toolbar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Attach a file" hitSlop={4} onPress={() => setAttachOpen(true)}
              style={({ pressed }) => [local.tool, pressed && { opacity: 0.5 }]}>
              <Paperclip size={20} color={colors.ink} strokeWidth={2} />
            </Pressable>
            <View style={{ flex: 1 }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Send reply" disabled={!draft.trim() || sending} onPress={() => { void send(); }}
              style={({ pressed }) => [local.send, (!draft.trim() || sending) && { opacity: 0.4 }, pressed && { opacity: 0.6 }]}>
              <Text style={local.sendText}>{sending ? 'Sending' : 'Send'}</Text>
              <Send size={16} color={colors.canvas} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>
      </View>
      <BottomSheet visible={attachOpen} title="Attach" onClose={() => setAttachOpen(false)}>
        <Pressable accessibilityRole="button" onPress={() => { void pickPhoto(); }} style={({ pressed }) => [local.option, pressed && { backgroundColor: colors.wash }]}>
          <ImageIcon size={20} color={colors.ink} strokeWidth={2} />
          <Text style={local.optionText}>Photo</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => { void pickDocument(); }} style={({ pressed }) => [local.option, pressed && { backgroundColor: colors.wash }]}>
          <FileText size={20} color={colors.ink} strokeWidth={2} />
          <Text style={local.optionText}>Document</Text>
        </Pressable>
      </BottomSheet>
    </Page>
  );
}

const makeLocal = (colors) => ({
  content: { padding: 12, gap: 10, paddingBottom: 20 },
  lead: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12,
    borderRadius: 14, backgroundColor: colors.wash,
  },
  leadText: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: '600' },
  leadLink: { color: colors.tealText, fontSize: 13, fontWeight: '700' },
  card: { backgroundColor: colors.paper, borderRadius: 16, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
  cardOutbound: { borderColor: colors.wash },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  sender: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 13 },
  time: { color: colors.muted, fontSize: 12 },
  cardBody: { gap: 10, paddingBottom: 14 },
  text: { color: colors.ink, fontSize: 15, lineHeight: 21 },
  quotedToggle: { color: colors.tealText, fontSize: 13, fontWeight: '600' },
  quoted: { color: colors.muted, fontSize: 13.5, lineHeight: 19, borderLeftWidth: 2, borderColor: colors.line, paddingLeft: 10 },
  files: { gap: 6 },
  file: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9,
    borderRadius: 12, backgroundColor: colors.tile,
  },
  fileText: { flex: 1, color: colors.ink, fontSize: 13.5 },
  footer: { paddingHorizontal: 12, paddingTop: 8, gap: 8, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas },
  composer: { backgroundColor: colors.paper, borderRadius: 18, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
  input: { color: colors.ink, fontSize: 15, minHeight: 40, maxHeight: 160, paddingTop: 4, paddingBottom: 4, textAlignVertical: 'top' },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tool: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  send: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.ink },
  sendText: { color: colors.canvas, fontSize: 14, fontWeight: '700' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 4, borderRadius: 12 },
  optionText: { color: colors.ink, fontSize: 16, fontWeight: '600' },
});
