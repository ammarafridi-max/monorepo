import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MessageSquareText, Plus, Reply, X } from 'lucide-react-native';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, formatDate, InfoRows, Section, useRecord } from './Detail.js';
import { Button, Chip, ErrorNote, Loading, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import {
  categoryLabels, fillLabels, insertVariable, languageLabels, placeholderNumbers, samplePreview, segmentsOf, sentWhen,
  templateStages, templateStatus, variableCount,
} from './templateParts.js';

export function useToneColor() {
  const { colors } = useTheme();
  return (tone) => ({
    success: colors.successText, orange: colors.orangeText, danger: colors.danger, amber: colors.amberText,
  }[tone] ?? colors.muted);
}

export function TemplateContent({ name, body, values, chips = false, footer, buttons = [], meta }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <>
      <View style={local.bubbleBody}>
        <View style={local.bubbleLabel}>
          <MessageSquareText size={13} color={colors.tealText} strokeWidth={2.2} />
          <Text style={local.bubbleLabelText} numberOfLines={1}>Template · {name}</Text>
        </View>
        <Text style={local.bubbleText}>
          {segmentsOf(body, values).map((part, index) => (
            part.variable && (chips || part.missing)
              ? <Text key={index} style={part.missing && !chips ? local.missingChip : local.variableChip}>{part.text}</Text>
              : <Text key={index}>{part.text}</Text>
          ))}
        </Text>
        {footer ? <Text style={local.bubbleFooter}>{footer}</Text> : null}
        {meta}
      </View>
      {buttons.map((label) => (
        <View key={label} style={local.bubbleButton}>
          <Reply size={14} color={colors.tealText} strokeWidth={2.2} />
          <Text style={local.bubbleButtonText}>{label}</Text>
        </View>
      ))}
    </>
  );
}

export function TemplatePreview(props) {
  const local = useStyles(makeLocal);
  return (
    <View style={local.previewTray}>
      <View style={local.previewBubble}><TemplateContent {...props} /></View>
    </View>
  );
}

function TemplateRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const toneColor = useToneColor();
  const status = templateStatus(item.status);
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.rowBody}>
        <Text numberOfLines={1} style={local.rowName}>{item.displayName}</Text>
        <Text numberOfLines={1} style={local.rowDetail}>{samplePreview(item)}</Text>
      </View>
      <View style={local.rowSide}>
        <Text style={local.rowDetailSmall}>{categoryLabels[item.category] ?? item.category}</Text>
        <Text style={[local.rowStatus, { color: toneColor(status.tone) }]}>{status.label}</Text>
      </View>
    </Pressable>
  );
}

export default function Templates({ api, openRecord }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [stage, setStage] = useState('all');
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim().toLowerCase());
  const load = useCallback(() => api('/templates'), [api]);
  const list = usePagedList(load);
  const all = list.data?.items ?? [];
  const items = useMemo(() => all.filter((item) => (stage === 'all' || templateStatus(item.status).stage === stage) &&
    (!term || `${item.displayName} ${item.name} ${item.body}`.toLowerCase().includes(term))), [all, stage, term]);
  const approved = all.filter((item) => item.status === 'APPROVED').length;
  const review = all.filter((item) => templateStatus(item.status).stage === 'review').length;
  const subtitle = list.data ? [`${approved} approved`, review ? `${review} in review` : null].filter(Boolean).join(', ') : '';

  return (
    <ListScreen
      inset={20} title="Templates" subtitle={subtitle} carded list={{ ...list, data: list.data && { ...list.data, items } }}
      headerAction={(
        <Pressable accessibilityRole="button" accessibilityLabel="New template" hitSlop={6}
          onPress={() => openRecord({ type: 'newTemplate', id: 'new' })}
          style={({ pressed }) => [local.addButton, pressed && { opacity: 0.6 }]}>
          <Plus size={20} color={colors.canvas} strokeWidth={2.4} />
        </Pressable>
      )}
      chips={templateStages.map((entry) => (
        <Chip key={entry.key} active={stage === entry.key} onPress={() => setStage(entry.key)} label={entry.label} />
      ))}
      search={search} setSearch={setSearch} searchLabel="Search templates"
      emptyText={term ? 'No matching templates.' : stage === 'all' ? 'No templates yet. Tap + to make one.' : 'No templates here.'}
      renderItem={({ item }) => <TemplateRow item={item} onPress={() => openRecord({ type: 'template', id: item.id })} />}
    />
  );
}

export function TemplateDetail({ api, id, goBack }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const toneColor = useToneColor();
  const load = useCallback(() => api(`/templates/${encodeURIComponent(id)}`), [api, id]);
  const { record: template, error, reload } = useRecord(load, goBack);
  const status = templateStatus(template?.status);
  const rate = template?.stats.sent ? `${Math.round((template.stats.replied / template.stats.sent) * 100)}%` : '–';

  return (
    <View style={styles.page}>
      <DetailHeader avatar={false} title={template?.displayName ?? 'Template'} goBack={goBack} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !template ? <Loading /> : (
          <ScrollView contentContainerStyle={local.page}>
            <Text style={[local.statusLine, { color: toneColor(status.tone) }]}>{status.label}</Text>
            {template.status === 'REJECTED' && (
              <View style={local.rejected}>
                <Text style={local.rejectedTitle}>WhatsApp rejected this template</Text>
                <Text style={local.rejectedText}>
                  {template.rejectedReason ? `Reason: ${template.rejectedReason.replace(/_/g, ' ').toLowerCase()}. ` : ''}
                  Make a new one with clearer wording, or check the category.
                </Text>
              </View>
            )}
            <TemplatePreview name={template.displayName} body={template.body} chips footer={template.footer} buttons={template.buttons} />
            <View style={local.stats}>
              {[['Sent, 30 days', template.stats.sent], ['Replied', template.stats.replied], ['Reply rate', rate]].map(([label, value]) => (
                <View key={label} style={local.stat}>
                  <Text style={local.statValue}>{value}</Text>
                  <Text style={local.statLabel}>{label}</Text>
                </View>
              ))}
            </View>
            <Section title="Details">
              <InfoRows rows={[
                ['Category', categoryLabels[template.category] ?? template.category],
                ['Language', languageLabels[template.language] ?? template.language],
                ['Name in WhatsApp', template.name],
                ['Variables', template.variables.map((variable, index) => (
                  `{{${index + 1}}} ${variable.label}${variable.fill ? ` (${fillLabels[variable.fill].toLowerCase()})` : ''}`
                )).join('\n')],
                ['Last sent', sentWhen(template.stats.lastSentAt)],
                ['Created', formatDate(template.createdAt)],
              ]} />
            </Section>
          </ScrollView>
        )}
    </View>
  );
}

function Segmented({ options, value, onChange }) {
  const local = useStyles(makeLocal);
  return (
    <View style={local.segmented}>
      {options.map(([key, label]) => (
        <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: value === key }} onPress={() => onChange(key)}
          style={[local.segment, value === key && local.segmentOn]}>
          <Text style={[local.segmentText, value === key && local.segmentTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Field({ label, aside, children }) {
  const local = useStyles(makeLocal);
  return (
    <View style={{ gap: 6 }}>
      <View style={local.fieldHead}>
        <Text style={local.fieldLabel}>{label}</Text>
        {aside}
      </View>
      {children}
    </View>
  );
}

const fillOptions = [[null, 'Type it in'], ['name', 'Customer name'], ['visa', 'Visa']];

export function NewTemplate({ api, goBack, openRecord }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const insets = useSafeAreaInsets();
  const [displayName, setDisplayName] = useState('');
  const [category, setCategory] = useState('UTILITY');
  const [language, setLanguage] = useState('en');
  const [body, setBody] = useState('');
  const cursor = useRef(null);
  const [details, setDetails] = useState({});
  const [buttons, setButtons] = useState([]);
  const [buttonDraft, setButtonDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { goBack(); return true; });
    return () => listener.remove();
  }, [goBack]);

  const count = variableCount(body);
  const numbers = Array.from({ length: count }, (_, index) => index + 1);
  const detailOf = (number) => details[number] ?? { label: '', example: '', fill: null };
  const setDetail = (number, change) => setDetails((current) => ({ ...current, [number]: { ...detailOf(number), ...change } }));
  const gaps = numbers.filter((number) => !placeholderNumbers(body).includes(number));

  function addVariable() {
    const next = insertVariable(body, Math.min(cursor.current ?? body.length, body.length));
    setBody(next.body);
    cursor.current = next.cursor;
  }

  function addButton() {
    const label = buttonDraft.trim();
    if (!label || buttons.length >= 3 || buttons.some((button) => button.toLowerCase() === label.toLowerCase())) return;
    setButtons([...buttons, label]);
    setButtonDraft('');
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const created = await api('/templates', {
        method: 'POST',
        body: {
          displayName, category, language, body,
          variables: numbers.map((number) => {
            const detail = detailOf(number);
            return { label: detail.label || fillLabels[detail.fill] || '', example: detail.example, fill: detail.fill };
          }),
          buttons,
        },
      });
      openRecord({ type: 'template', id: created.id });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const ready = displayName.trim() && body.trim() && !gaps.length &&
    numbers.every((number) => detailOf(number).example.trim() && (detailOf(number).label.trim() || detailOf(number).fill));
  const Wrapper = Platform.OS === 'ios' ? KeyboardAvoidingView : View;

  return (
    <Wrapper style={styles.page} {...(Platform.OS === 'ios' && { behavior: 'padding' })}>
      <View style={local.formHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={goBack} hitSlop={8} style={local.closeButton}>
          <X size={20} color={colors.ink} strokeWidth={2.2} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text accessibilityRole="header" style={local.formTitle}>New template</Text>
          <Text style={local.formSubtitle}>WhatsApp reviews it before use</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={local.form} keyboardShouldPersistTaps="handled">
        <View style={local.card}>
          <Field label="Name">
            <TextInput style={local.input} value={displayName} onChangeText={setDisplayName} maxLength={60}
              placeholder="For example, Document reminder" placeholderTextColor={colors.muted} accessibilityLabel="Template name" />
          </Field>
          <Field label="Category">
            <Segmented options={[['UTILITY', 'Utility'], ['MARKETING', 'Marketing']]} value={category} onChange={setCategory} />
            <Text style={local.hint}>
              {category === 'UTILITY' ? 'Updates about a lead or an application they started.' : 'Offers, promotions and general follow-ups.'}
            </Text>
          </Field>
          <Field label="Language">
            <Segmented options={[['en', 'English'], ['ar', 'Arabic']]} value={language} onChange={setLanguage} />
          </Field>
        </View>

        <View style={local.card}>
          <Field label="Message" aside={(
            <Pressable accessibilityRole="button" onPress={addVariable} hitSlop={8} disabled={count >= 10} style={local.inlineAction}>
              <Plus size={15} color={colors.tealText} strokeWidth={2.4} />
              <Text style={local.inlineActionText}>Variable</Text>
            </Pressable>
          )}>
            <TextInput style={[local.input, local.multiline]} value={body} onChangeText={setBody} multiline maxLength={1024}
              onSelectionChange={(event) => { cursor.current = event.nativeEvent.selection.start; }}
              textAlignVertical="top" placeholder="Hi {{1}}, we are still waiting for your passport copy."
              placeholderTextColor={colors.muted} accessibilityLabel="Message" />
            <Text style={local.hint}>Tap Variable to add a blank you fill in when sending. A message cannot start or end with one.</Text>
            {gaps.length > 0 && <Text style={local.warning}>Add {gaps.map((number) => `{{${number}}}`).join(', ')} back or renumber the others.</Text>}
          </Field>
          {numbers.map((number) => {
            const detail = detailOf(number);
            return (
              <View key={number} style={local.variable}>
                <Text style={local.variableTitle}>{`{{${number}}}`}</Text>
                <View style={local.fillRow}>
                  {fillOptions.map(([key, label]) => (
                    <Chip key={label} label={label} active={detail.fill === key} onPress={() => setDetail(number, { fill: key })} />
                  ))}
                </View>
                {!detail.fill && (
                  <TextInput style={local.smallInput} value={detail.label} onChangeText={(label) => setDetail(number, { label })} maxLength={40}
                    placeholder="What goes here, for example Missing document" placeholderTextColor={colors.muted}
                    accessibilityLabel={`Label for variable ${number}`} />
                )}
                <TextInput style={local.smallInput} value={detail.example} onChangeText={(example) => setDetail(number, { example })} maxLength={200}
                  placeholder={detail.fill === 'name' ? 'Example, Omar' : detail.fill === 'visa' ? 'Example, Schengen' : 'Example, bank statement'}
                  placeholderTextColor={colors.muted} accessibilityLabel={`Example for variable ${number}`} />
              </View>
            );
          })}
          {count > 0 && <Text style={local.hint}>WhatsApp asks for an example of each variable when it reviews the template.</Text>}
        </View>

        <View style={local.card}>
          <Field label="Quick reply buttons" aside={<Text style={local.hint}>Up to 3</Text>}>
            {buttons.length > 0 && (
              <View style={local.fillRow}>
                {buttons.map((label) => (
                  <Pressable key={label} accessibilityRole="button" accessibilityLabel={`Remove ${label}`}
                    onPress={() => setButtons(buttons.filter((button) => button !== label))} style={local.buttonChip}>
                    <Text style={local.buttonChipText}>{label}</Text>
                    <X size={14} color={colors.muted} strokeWidth={2.2} />
                  </Pressable>
                ))}
              </View>
            )}
            {buttons.length < 3 && (
              <View style={local.addRow}>
                <TextInput style={[local.smallInput, { flex: 1 }]} value={buttonDraft} onChangeText={setButtonDraft} maxLength={25}
                  placeholder="For example, Send it now" placeholderTextColor={colors.muted} onSubmitEditing={addButton}
                  returnKeyType="done" accessibilityLabel="Quick reply button label" />
                <Button compact secondary title="Add" disabled={!buttonDraft.trim()} onPress={addButton} />
              </View>
            )}
          </Field>
        </View>

        {body.trim() ? (
          <View style={{ gap: 8 }}>
            <Text style={local.sectionLabel}>Preview</Text>
            <TemplatePreview name={displayName.trim() || 'New template'} body={body}
              values={numbers.map((number) => detailOf(number).example)} footer="VisaWadi · visawadi.com" buttons={buttons} />
          </View>
        ) : null}
        <ErrorNote error={error} />
      </ScrollView>
      <View style={[local.formFooter, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Button title="Submit for review" busy={busy} disabled={!ready || busy} onPress={submit} />
      </View>
    </Wrapper>
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  rowBody: { flex: 1, gap: 3 },
  rowName: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  rowDetail: { color: colors.muted, fontSize: 13 },
  rowSide: { alignItems: 'flex-end', gap: 3, flexShrink: 0 },
  rowDetailSmall: { color: colors.muted, fontSize: 13 },
  rowStatus: { fontSize: 12, fontWeight: '700' },
  addButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  bubbleBody: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8 },
  bubbleLabel: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  bubbleLabelText: { color: colors.tealText, fontSize: 11.5, fontWeight: '700', flexShrink: 1 },
  bubbleText: { color: colors.ink, fontSize: 15, lineHeight: 21 },
  variableChip: { color: colors.tealText, backgroundColor: colors.wash, fontWeight: '700' },
  missingChip: { color: colors.amberText, backgroundColor: colors.amberWash, fontWeight: '700' },
  bubbleFooter: { color: colors.muted, fontSize: 12, marginTop: 6 },
  bubbleButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38,
    borderTopWidth: 1, borderColor: colors.line,
  },
  bubbleButtonText: { color: colors.tealText, fontSize: 14, fontWeight: '700' },
  previewTray: { backgroundColor: colors.tile, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 14 },
  previewBubble: { alignSelf: 'flex-end', width: '92%', backgroundColor: colors.bubbleOut, borderRadius: 20, overflow: 'hidden' },
  page: { padding: 16, gap: 14, paddingBottom: 40 },
  statusLine: { fontSize: 14, fontWeight: '700', paddingHorizontal: 4 },
  rejected: { backgroundColor: colors.dangerWash, borderRadius: 14, padding: 12, gap: 4 },
  rejectedTitle: { color: colors.danger, fontSize: 15, fontWeight: '800' },
  rejectedText: { color: colors.ink, fontSize: 13, lineHeight: 18 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.paper, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, gap: 2 },
  statValue: { color: colors.ink, fontSize: 22, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: 12 },
  formHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8,
    borderBottomWidth: 1, borderColor: colors.line,
  },
  closeButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
  formTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  formSubtitle: { color: colors.muted, fontSize: 12.5 },
  form: { padding: 16, gap: 12, paddingBottom: 24 },
  card: { backgroundColor: colors.paper, borderRadius: 20, padding: 16, gap: 14 },
  fieldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fieldLabel: { color: colors.chipText, fontSize: 12.5, fontWeight: '700' },
  input: {
    borderWidth: 1.5, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12, minHeight: 44,
    fontSize: 15, color: colors.ink, backgroundColor: colors.paper,
  },
  multiline: { minHeight: 110, paddingTop: 10, paddingBottom: 10, lineHeight: 21 },
  smallInput: {
    borderWidth: 1.5, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12, height: 42,
    fontSize: 14, color: colors.ink, backgroundColor: colors.paper,
  },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  warning: { color: colors.amberText, fontSize: 12.5, fontWeight: '600' },
  inlineAction: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  inlineActionText: { color: colors.tealText, fontSize: 13, fontWeight: '700' },
  variable: { gap: 8, backgroundColor: colors.canvas, borderRadius: 14, padding: 12 },
  variableTitle: { color: colors.tealText, fontSize: 14, fontWeight: '800' },
  fillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  segmented: { flexDirection: 'row', backgroundColor: colors.canvas, borderRadius: 20, padding: 3 },
  segment: { flex: 1, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: colors.ink },
  segmentText: { color: colors.chipText, fontSize: 13, fontWeight: '700' },
  segmentTextOn: { color: colors.canvas },
  buttonChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: colors.line,
    borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6,
  },
  buttonChipText: { color: colors.ink, fontSize: 13.5, fontWeight: '600' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionLabel: { color: colors.muted, fontSize: 13, fontWeight: '700', paddingHorizontal: 4 },
  formFooter: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas },
});
