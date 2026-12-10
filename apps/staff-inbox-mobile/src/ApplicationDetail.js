import React, { useCallback } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Activity, DetailHeader, formatDate, InfoRows, Notes, Section, useRecord } from './Detail.js';
import { applicationStatus, documentStatus, humanize } from './labels.js';
import { ErrorNote, Loading, Pill, Progress, useUiStyles } from './ui.js';
import { useStyles } from './theme.js';

function Completeness({ label, value }) {
  const local = useStyles(makeLocal);
  return (
    <View style={{ gap: 6, paddingVertical: 10 }}>
      <View style={local.completenessHead}>
        <Text style={local.completenessLabel}>{label}</Text>
        <Text style={local.completenessValue}>{value}%</Text>
      </View>
      <Progress value={value} />
    </View>
  );
}

function Applicant({ applicant }) {
  const local = useStyles(makeLocal);
  return (
    <Section title={applicant.isPrimary ? `${applicant.name} · Primary` : applicant.name}>
      {applicant.documents.length === 0 ? <Text style={local.none}>No documents on the checklist yet.</Text> : (
        applicant.documents.map((document, index) => {
          const status = documentStatus(document.status);
          return (
            <View key={document.id} style={[local.document, index > 0 && local.divider]}>
              <View style={local.documentRow}>
                <Text style={local.documentLabel}>{document.label}{document.optional ? ' (optional)' : ''}</Text>
                <Pill label={status.label} tone={status.tone} />
              </View>
              {document.status === 'REJECTED' && document.rejectionReason && (
                <Text style={local.reason}>{document.rejectionReason}</Text>
              )}
            </View>
          );
        })
      )}
    </Section>
  );
}

export default function ApplicationDetail({ api, id, goBack, openThread }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const load = useCallback(() => api(`/applications/${id}`), [api, id]);
  const { record: file, error, reload } = useRecord(load, goBack);
  const status = file && applicationStatus(file.status);
  const appointment = file?.appointment;
  const travel = file && [formatDate(file.travelDates.from), formatDate(file.travelDates.to)].filter(Boolean).join(' to ');

  return (
    <View style={styles.page}>
      <DetailHeader title={file?.customer.name ?? file?.ref ?? 'Application'} subtitle={file && `${file.ref} · ${file.country}`}
        goBack={goBack} phone={file?.customer.phone} conversationId={file?.conversationId} openThread={openThread} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !file ? <Loading /> : (
          <ScrollView contentContainerStyle={local.page}>
            <Section title="Progress" aside={<Pill label={status.label} tone={status.tone} />}>
              <Completeness label="Customer's part" value={file.customerCompleteness} />
              <View style={local.divider} />
              <Completeness label="Whole file" value={file.fileCompleteness} />
            </Section>
            <Section title="Details">
              <InfoRows rows={[
                ['Customer', file.customer.name],
                ['Email', file.customer.email],
                ['Phone', file.customer.phone],
                ['Destination', file.country],
                ['Package', file.packageName],
                ['Visa type', humanize(file.visaType)],
                ['Travel', travel],
                ['Appointment', [humanize(appointment.status), formatDate(appointment.date)].filter(Boolean).join(' · ')],
                ['VFS centre', appointment.center],
                ['Assigned to', file.assignedTo ?? 'Nobody yet'],
                ['Ready to submit', file.readyToSubmit ? 'Yes' : null],
              ]} />
            </Section>
            {file.applicants.map((applicant) => <Applicant key={applicant.id} applicant={applicant} />)}
            <Section title="Notes"><Notes notes={file.notes} /></Section>
            <Section title="Activity"><Activity entries={file.activity} /></Section>
          </ScrollView>
        )}
    </View>
  );
}

const makeLocal = (colors) => ({
  page: { padding: 16, gap: 18, paddingBottom: 40 },
  completenessHead: { flexDirection: 'row', justifyContent: 'space-between' },
  completenessLabel: { color: colors.ink, fontSize: 14, fontWeight: '500' },
  completenessValue: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  divider: { borderTopWidth: 1, borderColor: colors.line },
  document: { paddingVertical: 10, gap: 4 },
  documentRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  documentLabel: { flex: 1, color: colors.ink, fontSize: 14 },
  reason: { color: colors.danger, fontSize: 12 },
  none: { color: colors.muted, fontSize: 13, paddingVertical: 12 },
});
