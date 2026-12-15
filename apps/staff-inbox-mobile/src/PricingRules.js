import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Copy, Trash2 } from 'lucide-react-native';
import { withQuery } from './api.js';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, InfoRows, Section, useRecord } from './Detail.js';
import { Button, ErrorNote, Loading, TextButton, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { filterQuery } from './FilterModal.js';
import {
  AddButton, amount, confirmAction, Field, hasRole, idOf, listOrEmpty, localPage, makeLocal, MultiPick, namesOf, numberText, validNumber, vehicleName,
} from './limo.js';

export function useCatalog(api) {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(async () => {
    setError(null);
    try {
      const [zones, vehicles] = await Promise.all([listOrEmpty(() => api('/zones')), listOrEmpty(() => api('/vehicles'))]);
      setCatalog({
        zones: zones.map((zone) => ({ id: idOf(zone), label: zone.name })).sort((a, b) => a.label.localeCompare(b.label)),
        vehicles: vehicles.map((vehicle) => ({ id: idOf(vehicle), label: vehicleName(vehicle) })),
      });
    } catch (err) {
      setError(err);
    }
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  return { catalog, error, reload: load };
}

function groupsFor(catalog) {
  const any = { key: 'any', label: 'Any', query: {} };
  return [
    { key: 'vehicle', label: 'Vehicle', options: [any, ...(catalog?.vehicles ?? []).map(({ id, label }) => ({ key: id, label, query: { vehicleId: id } }))] },
    { key: 'pickup', label: 'Pickup zone', options: [any, ...(catalog?.zones ?? []).map(({ id, label }) => ({ key: id, label, query: { pickupZoneId: id } }))] },
    { key: 'dropoff', label: 'Drop-off zone', options: [any, ...(catalog?.zones ?? []).map(({ id, label }) => ({ key: id, label, query: { dropoffZoneId: id } }))] },
  ];
}
const filterDefaults = { vehicle: 'any', pickup: 'any', dropoff: 'any' };

function RuleRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{`${namesOf(item.pickupZones) || '?'} to ${namesOf(item.dropoffZones) || '?'}`}</Text>
          {amount(item.pricing?.oneWay) && <Text style={local.price}>{amount(item.pricing.oneWay)}</Text>}
        </View>
        <Text numberOfLines={1} style={local.detail}>{namesOf(item.vehicles, vehicleName) || 'No vehicles'}</Text>
      </View>
    </Pressable>
  );
}

export default function PricingRules({ api, openRecord, organization }) {
  const { catalog } = useCatalog(api);
  const filterGroups = useMemo(() => groupsFor(catalog), [catalog]);
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const query = JSON.stringify(filterQuery(groupsFor(catalog), values));
  const load = useCallback(async () => localPage(
    (await listOrEmpty(() => api(withQuery('/pricing-rules', JSON.parse(query))))).map((rule) => ({ ...rule, id: idOf(rule) })),
    term, (rule) => `${namesOf(rule.pickupZones)} ${namesOf(rule.dropoffZones)} ${namesOf(rule.vehicles, vehicleName)}`,
  ), [api, query, term]);
  const list = usePagedList(load);
  return (
    <ListScreen
      inset={20} title="Pricing" list={list} filterGroups={filterGroups} filterValues={values} filterDefaults={filterDefaults} setFilterValues={setValues}
      search={search} setSearch={setSearch} searchLabel="Search by zone or vehicle"
      emptyText={term ? 'No matching pricing rules.' : 'No pricing rules here.'}
      headerAction={hasRole(organization, 'admin', 'agent') && <AddButton label="Add a pricing rule" onPress={() => openRecord({ type: 'pricingRule', id: 'new' })} />}
      renderItem={({ item }) => <RuleRow item={item} onPress={() => openRecord({ type: 'pricingRule', id: item.id })} />}
    />
  );
}

function formOf(rule) {
  return {
    pickupZones: (rule.pickupZones ?? []).map(idOf),
    dropoffZones: (rule.dropoffZones ?? []).map(idOf),
    vehicles: (rule.vehicles ?? []).map(idOf),
    oneWay: numberText(rule.pricing?.oneWay),
    returnTrip: numberText(rule.pricing?.return),
  };
}

export function PricingRuleDetail({ api, id, goBack, organization, openRecord }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const creating = id === 'new';
  const editable = hasRole(organization, 'admin', 'agent');
  const deletable = hasRole(organization, 'admin');
  const { catalog, error: catalogError, reload: reloadCatalog } = useCatalog(api);
  const load = useCallback(async () => (creating ? {} : (await api(`/pricing-rules/${encodeURIComponent(id)}`)).data), [api, id, creating]);
  const { record: rule, setRecord, error, reload } = useRecord(load, goBack);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => { if (rule) setForm(formOf(rule)); }, [rule]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const valid = form && form.pickupZones.length && form.dropoffZones.length && form.vehicles.length
    && validNumber(form.oneWay) && validNumber(form.returnTrip);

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
      pickupZones: form.pickupZones, dropoffZones: form.dropoffZones, vehicles: form.vehicles,
      pricing: { oneWay: Number(form.oneWay), return: Number(form.returnTrip) },
    };
    const result = await api(creating ? '/pricing-rules' : `/pricing-rules/${encodeURIComponent(id)}`, { method: creating ? 'POST' : 'PATCH', body });
    if (creating) {
      openRecord({ type: 'pricingRule', id: idOf(result.data) });
      return;
    }
    setRecord(result.data);
    setNotice('Saved.');
  });

  const duplicate = () => run('duplicate', async () => {
    const result = await api(`/pricing-rules/${encodeURIComponent(id)}/duplicate`, { method: 'POST' });
    openRecord({ type: 'pricingRule', id: idOf(result.data) });
  });

  const remove = () => confirmAction({
    title: 'Delete this pricing rule?',
    message: 'Point-to-point trips between these zones in these vehicles cannot be paid for until another rule covers them.',
    onConfirm: () => run('delete', async () => {
      await api(`/pricing-rules/${encodeURIComponent(id)}`, { method: 'DELETE' });
      goBack();
    }),
  });

  const title = creating ? 'New pricing rule' : 'Pricing rule';
  const failure = error ?? catalogError;
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <DetailHeader avatar={false} title={title} subtitle={creating ? null : rule?.name} goBack={goBack}
        actions={editable && !creating && rule?._id ? [{ icon: Copy, label: 'Duplicate pricing rule', onPress: () => !busy && duplicate() }] : []} />
      {failure ? <View style={{ padding: 16 }}><ErrorNote error={failure.message} retry={error?.status === 404 ? undefined : () => { void reload(); void reloadCatalog(); }} /></View>
        : !rule || !form || !catalog ? <Loading /> : !editable ? (
          <ScrollView contentContainerStyle={local.page}>
            <Section title="Rule">
              <InfoRows rows={[
                ['Pickup', namesOf(rule.pickupZones)], ['Drop-off', namesOf(rule.dropoffZones)],
                ['Vehicles', namesOf(rule.vehicles, vehicleName)],
                ['One way', amount(rule.pricing?.oneWay)], ['Return', amount(rule.pricing?.return)],
              ]} />
            </Section>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={local.page} keyboardShouldPersistTaps="handled">
            <Section title="Where">
              <View style={local.form}>
                <MultiPick label="Pickup zones" options={catalog.zones} value={form.pickupZones} busy={Boolean(busy)} onChange={(pickupZones) => update({ pickupZones })} />
                <MultiPick label="Drop-off zones" options={catalog.zones} value={form.dropoffZones} busy={Boolean(busy)} onChange={(dropoffZones) => update({ dropoffZones })} />
              </View>
            </Section>
            <Section title="Vehicles">
              <View style={local.form}>
                <MultiPick label="Applies to" options={catalog.vehicles} value={form.vehicles} busy={Boolean(busy)} onChange={(vehicles) => update({ vehicles })} />
              </View>
            </Section>
            <Section title="Price">
              <View style={local.form}>
                <View style={local.pair}>
                  <Field half label="One way" value={form.oneWay} onChangeText={(oneWay) => update({ oneWay })} keyboardType="decimal-pad" maxLength={9} editable={!busy} />
                  <Field half label="Return" value={form.returnTrip} onChangeText={(returnTrip) => update({ returnTrip })} keyboardType="decimal-pad" maxLength={9} editable={!busy} />
                </View>
                <Text style={local.hint}>The booking flow quotes the one-way price.</Text>
              </View>
            </Section>
            <ErrorNote error={saveError} />
            {notice && <Text style={local.notice}>{notice}</Text>}
            <View style={local.actions}>
              {!creating && deletable && <TextButton compact tone="danger" icon={Trash2} title="Delete" disabled={Boolean(busy)} onPress={remove} />}
              <View style={{ flex: 1 }} />
              <Button compact title={creating ? 'Add rule' : 'Save'} busy={busy === 'save'} disabled={!valid || Boolean(busy)} onPress={save} />
            </View>
          </ScrollView>
        )}
    </KeyboardAvoidingView>
  );
}
