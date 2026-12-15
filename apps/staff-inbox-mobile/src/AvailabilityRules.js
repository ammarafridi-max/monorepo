import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Copy, Trash2 } from 'lucide-react-native';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, InfoRows, Section, useRecord } from './Detail.js';
import { Button, ErrorNote, Loading, Pill, TextButton, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { Choices } from './travl.js';
import { useCatalog } from './PricingRules.js';
import {
  AddButton, confirmAction, Field, hasRole, idOf, Label, listOrEmpty, localPage, makeLocal, MultiPick, namesOf,
} from './limo.js';

const filterGroups = [
  { key: 'state', label: 'Status', options: [
    { key: 'any', label: 'Any' }, { key: 'active', label: 'Active' }, { key: 'paused', label: 'Paused' },
  ] },
];
const filterDefaults = { state: 'any' };
const vehicleStates = ['none', 'available', 'unavailable'];
const vehicleStateLabels = { none: 'Not listed', available: 'Available', unavailable: 'Unavailable' };

function RuleRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const vehicles = item.vehicles ?? [];
  const available = vehicles.filter((vehicle) => vehicle.available).length;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{item.name}</Text>
        </View>
        <View style={local.bottom}>
          <Text numberOfLines={1} style={local.detail}>
            {[namesOf(item.pickupZones), `${available} of ${vehicles.length} available`].filter(Boolean).join(' · ')}
          </Text>
          <Pill label={item.isActive ? 'Active' : 'Paused'} tone={item.isActive ? 'success' : 'muted'} />
        </View>
      </View>
    </Pressable>
  );
}

export default function AvailabilityRules({ api, openRecord, organization }) {
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const load = useCallback(async () => {
    const rules = (await listOrEmpty(() => api('/availability-rules')))
      .filter((rule) => values.state === 'any' || Boolean(rule.isActive) === (values.state === 'active'))
      .map((rule) => ({ ...rule, id: idOf(rule) }));
    return localPage(rules, term, (rule) => `${rule.name} ${namesOf(rule.pickupZones)} ${namesOf(rule.dropoffZones)}`);
  }, [api, values, term]);
  const list = usePagedList(load);
  return (
    <ListScreen
      inset={20} title="Availability" list={list} filterGroups={filterGroups} filterValues={values} filterDefaults={filterDefaults} setFilterValues={setValues}
      search={search} setSearch={setSearch} searchLabel="Search by rule or zone"
      emptyText={term ? 'No matching rules.' : 'No availability rules here.'}
      headerAction={hasRole(organization, 'admin') && <AddButton label="Add an availability rule" onPress={() => openRecord({ type: 'availabilityRule', id: 'new' })} />}
      renderItem={({ item }) => <RuleRow item={item} onPress={() => openRecord({ type: 'availabilityRule', id: item.id })} />}
    />
  );
}

function formOf(rule) {
  return {
    name: rule.name ?? '',
    isActive: rule.isActive ?? true,
    pickupZones: (rule.pickupZones ?? []).map(idOf),
    dropoffZones: (rule.dropoffZones ?? []).map(idOf),
    vehicles: Object.fromEntries((rule.vehicles ?? []).filter((vehicle) => vehicle._id)
      .map((vehicle) => [idOf(vehicle), vehicle.available ? 'available' : 'unavailable'])),
  };
}

export function AvailabilityRuleDetail({ api, id, goBack, organization, openRecord }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const creating = id === 'new';
  const editable = hasRole(organization, 'admin');
  const { catalog, error: catalogError, reload: reloadCatalog } = useCatalog(api);
  const load = useCallback(async () => (creating ? {} : (await api(`/availability-rules/${encodeURIComponent(id)}`)).data), [api, id, creating]);
  const { record: rule, setRecord, error, reload } = useRecord(load, goBack);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => { if (rule) setForm(formOf(rule)); }, [rule]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const listed = form ? Object.entries(form.vehicles).filter(([, state]) => state !== 'none') : [];
  const valid = form && form.name.trim().length >= 2 && form.pickupZones.length && listed.length;

  async function run(kind, task) {
    setBusy(kind);
    setSaveError(null);
    setNotice(null);
    try {
      await task();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setBusy(null);
    }
  }

  const save = () => run('save', async () => {
    const body = {
      name: form.name.trim(), isActive: form.isActive, pickupZones: form.pickupZones, dropoffZones: form.dropoffZones,
      vehicles: listed.map(([vehicle, state]) => ({ vehicle, available: state === 'available' })),
    };
    const result = await api(creating ? '/availability-rules' : `/availability-rules/${encodeURIComponent(id)}`, { method: creating ? 'POST' : 'PATCH', body });
    if (creating) {
      openRecord({ type: 'availabilityRule', id: idOf(result.data) });
      return;
    }
    setRecord(result.data);
    setNotice('Saved.');
  });

  const duplicate = () => run('duplicate', async () => {
    const result = await api(`/availability-rules/${encodeURIComponent(id)}/duplicate`, { method: 'POST' });
    openRecord({ type: 'availabilityRule', id: idOf(result.data) });
  });

  const remove = () => confirmAction({
    title: `Delete ${rule?.name ?? 'this rule'}?`,
    message: 'Customers cannot book trips from these pickup zones until another active rule covers them.',
    onConfirm: () => run('delete', async () => {
      await api(`/availability-rules/${encodeURIComponent(id)}`, { method: 'DELETE' });
      goBack();
    }),
  });

  const title = creating ? 'New availability rule' : rule?.name ?? 'Availability rule';
  const failure = error ?? catalogError;
  const extra = form && catalog ? Object.keys(form.vehicles).filter((key) => !catalog.vehicles.some(({ id: vehicleId }) => vehicleId === key)) : [];
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <DetailHeader avatar={false} title={title} subtitle={creating ? null : rule?.isActive ? 'Active' : 'Paused'} goBack={goBack}
        actions={editable && !creating && rule?._id ? [{ icon: Copy, label: 'Duplicate availability rule', onPress: () => !busy && duplicate() }] : []} />
      {failure ? <View style={{ padding: 16 }}><ErrorNote error={failure.message} retry={error?.status === 404 ? undefined : () => { void reload(); void reloadCatalog(); }} /></View>
        : !rule || !form || !catalog ? <Loading /> : !editable ? (
          <ScrollView contentContainerStyle={local.page}>
            <Section title="Rule">
              <InfoRows rows={[
                ['Status', rule.isActive ? 'Active' : 'Paused'],
                ['Pickup', namesOf(rule.pickupZones)],
                ['Drop-off', namesOf(rule.dropoffZones) || 'Any zone'],
              ]} />
            </Section>
            <Section title="Vehicles">
              <InfoRows rows={(rule.vehicles ?? []).map((vehicle) => [vehicle.name, vehicle.available ? 'Available' : 'Unavailable'])} />
            </Section>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={local.page} keyboardShouldPersistTaps="handled">
            <Section title="Rule">
              <View style={local.form}>
                <Field label="Name" value={form.name} onChangeText={(name) => update({ name })} maxLength={120} editable={!busy} />
                <View style={{ gap: 6 }}>
                  <Label>Status</Label>
                  <Choices options={[true, false]} value={form.isActive} busy={Boolean(busy)} labelOf={(value) => (value ? 'Active' : 'Paused')}
                    onChange={(isActive) => update({ isActive })} />
                </View>
              </View>
            </Section>
            <Section title="Where">
              <View style={local.form}>
                <MultiPick label="Pickup zones" options={catalog.zones} value={form.pickupZones} busy={Boolean(busy)} onChange={(pickupZones) => update({ pickupZones })} />
                <MultiPick label="Drop-off zones" hint="Leave empty to cover any drop-off." options={catalog.zones} value={form.dropoffZones} busy={Boolean(busy)}
                  onChange={(dropoffZones) => update({ dropoffZones })} />
              </View>
            </Section>
            <Section title="Vehicles">
              <View style={local.form}>
                {catalog.vehicles.map(({ id: vehicleId, label }) => (
                  <View key={vehicleId} style={{ gap: 6 }}>
                    <Label>{label}</Label>
                    <Choices options={vehicleStates} value={form.vehicles[vehicleId] ?? 'none'} busy={Boolean(busy)} labelOf={(state) => vehicleStateLabels[state]}
                      onChange={(state) => update({ vehicles: { ...form.vehicles, [vehicleId]: state } })} />
                  </View>
                ))}
                {extra.length > 0 && <Text style={local.hint}>{`${extra.length} listed vehicle${extra.length > 1 ? 's' : ''} no longer in the fleet stay${extra.length > 1 ? '' : 's'} on the rule.`}</Text>}
              </View>
            </Section>
            <Text style={local.hint}>When several active rules match a pickup, only one of them is used. Keep active rules from overlapping.</Text>
            <ErrorNote error={saveError} />
            {notice && <Text style={local.notice}>{notice}</Text>}
            <View style={local.actions}>
              {!creating && <TextButton compact tone="danger" icon={Trash2} title="Delete" disabled={Boolean(busy)} onPress={remove} />}
              <View style={{ flex: 1 }} />
              <Button compact title={creating ? 'Add rule' : 'Save'} busy={busy === 'save'} disabled={!valid || Boolean(busy)} onPress={save} />
            </View>
          </ScrollView>
        )}
    </KeyboardAvoidingView>
  );
}
