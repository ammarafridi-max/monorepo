import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Activity, DetailHeader, formatDate, InfoRows, Notes, Section, useRecord } from './Detail.js';
import { humanize, leadStatuses } from './labels.js';
import { Button, ErrorNote, Loading, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';

function StatusPicker({ value, busy, onChange }) {
  const local = useStyles(makeLocal);
  return (
    <View style={local.statuses} accessibilityRole="radiogroup">
      {leadStatuses.map((status) => {
        const selected = status.key === value;
        return (
          <Pressable key={status.key} accessibilityRole="radio" accessibilityState={{ selected, disabled: busy }}
            disabled={busy || selected} onPress={() => onChange(status.key)}
            style={[local.status, selected && local.statusSelected, busy && !selected && { opacity: 0.5 }]}>
            <Text style={[local.statusText, selected && local.statusTextSelected]}>{status.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function LeadDetail({ api, id, goBack, openThread }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const load = useCallback(() => api(`/leads/${id}`), [api, id]);
  const { record: lead, setRecord, error, reload } = useRecord(load, goBack);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [note, setNote] = useState('');

  async function act(path, options, after) {
    setBusy(true);
    setActionError(null);
    try {
      setRecord(await api(path, options));
      after?.();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const people = lead && (lead.applicantCount === 1 ? '1 person' : `${lead.applicantCount} people`);
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <DetailHeader title={lead?.name ?? 'Lead'} subtitle={lead?.phone} goBack={goBack}
        phone={lead?.phone} conversationId={lead?.conversationId} openThread={openThread} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !lead ? <Loading /> : (
          <ScrollView contentContainerStyle={local.page} keyboardShouldPersistTaps="handled">
            <Section title="Status">
              <View style={{ paddingVertical: 12 }}>
                <StatusPicker value={lead.status} busy={busy}
                  onChange={(status) => act(`/leads/${id}/status`, { method: 'PATCH', body: { status } })} />
              </View>
            </Section>
            <ErrorNote error={actionError} />
            <Section title="Request">
              <InfoRows rows={[
                ['Visa', lead.country],
                ['Package', lead.packageName],
                ['Applicants', people],
                ['Nationality', lead.nationality],
                ['Email', lead.email],
                ['Phone', lead.phone],
                ['Received', formatDate(lead.createdAt)],
                ['From', humanize(lead.source)],
                ['Assigned to', lead.assignedTo ?? 'Nobody yet'],
              ]} />
            </Section>
            <Section title="Notes">
              <View style={local.noteForm}>
                <TextInput style={local.noteInput} value={note} onChangeText={setNote} multiline maxLength={2000}
                  placeholder="Add a note" placeholderTextColor={colors.muted} accessibilityLabel="Add a note" editable={!busy} />
                <Button title="Save note" secondary busy={busy && Boolean(note.trim())} disabled={!note.trim() || busy}
                  onPress={() => act(`/leads/${id}/notes`, { method: 'POST', body: { text: note.trim() } }, () => setNote(''))} />
              </View>
              <Notes notes={lead.notes} />
            </Section>
            <Section title="Activity">
              <Activity entries={lead.activity} />
            </Section>
          </ScrollView>
        )}
    </KeyboardAvoidingView>
  );
}

const makeLocal = (colors) => ({
  page: { padding: 16, gap: 18, paddingBottom: 40 },
  statuses: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  status: {
    borderRadius: 16, paddingHorizontal: 12, height: 30, justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.canvas,
  },
  statusSelected: { backgroundColor: colors.teal, borderColor: colors.teal },
  statusText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  statusTextSelected: { color: colors.onTeal, fontWeight: '700' },
  noteForm: { paddingVertical: 12, gap: 10 },
  noteInput: {
    minHeight: 64, maxHeight: 140, borderWidth: 1.5, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.canvas,
    paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, fontSize: 14, color: colors.ink, textAlignVertical: 'top',
  },
});
