import React, { useCallback, useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Copy, ImagePlus, Trash2, X } from 'lucide-react-native';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, InfoRows, Section, useRecord } from './Detail.js';
import { Button, ErrorNote, Loading, TextButton, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { Choices } from './travl.js';
import {
  AddButton, amount, confirmAction, Field, hasRole, Label, listOrEmpty, localPage, makeLocal, numberText, validNumber, vehicleName,
} from './limo.js';

const types = ['Sedan', 'Crossover', 'SUV', 'Van'];
const classes = ['Standard', 'Premium', 'Business', 'Luxury'];
const fuels = ['Petrol', 'Diesel', 'Electric', 'Hybrid'];
const hours = [1, 2, 3, 4, 5, 6, 7, 8];
const maxPhotos = 10;

const optionsOf = (values) => [{ key: 'any', label: 'Any', value: null }, ...values.map((value) => ({ key: value, label: value, value }))];
const filterGroups = [
  { key: 'type', label: 'Type', options: optionsOf(types) },
  { key: 'class', label: 'Class', options: optionsOf(classes) },
  { key: 'fuel', label: 'Fuel', options: optionsOf(fuels) },
];
const filterDefaults = { type: 'any', class: 'any', fuel: 'any' };

function matches(vehicle, values) {
  return filterGroups.every(({ key }) => values[key] === 'any' || vehicle[key] === values[key]);
}

function VehicleRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      {item.featuredImage ? <Image source={{ uri: item.featuredImage }} style={local.thumb} resizeMode="cover" accessible={false} />
        : <View style={local.thumb} />}
      <View style={local.body}>
        <View style={local.top}>
          <Text numberOfLines={1} style={local.name}>{[vehicleName(item), item.year].filter(Boolean).join(' ')}</Text>
          {amount(item.pricing?.initialPrice) && <Text style={local.price}>{amount(item.pricing.initialPrice)}</Text>}
        </View>
        <Text numberOfLines={1} style={local.detail}>
          {[item.class, item.type, item.passengers && `${item.passengers} seats`, `${item.luggage ?? 0} bags`].filter(Boolean).join(' · ')}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Fleet({ api, openRecord, organization }) {
  const [values, setValues] = useState(filterDefaults);
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const load = useCallback(async () => {
    const vehicles = await listOrEmpty(() => api('/vehicles'));
    return localPage(vehicles.filter((vehicle) => matches(vehicle, values)).map((vehicle) => ({ ...vehicle, id: String(vehicle._id) })),
      term, (vehicle) => `${vehicle.brand} ${vehicle.model} ${vehicle.year}`);
  }, [api, values, term]);
  const list = usePagedList(load);
  return (
    <ListScreen
      inset={96} title="Fleet" list={list} filterGroups={filterGroups} filterValues={values} filterDefaults={filterDefaults} setFilterValues={setValues}
      search={search} setSearch={setSearch} searchLabel="Search by make, model or year"
      emptyText={term ? 'No matching vehicles.' : 'No vehicles here.'}
      headerAction={hasRole(organization, 'admin') && <AddButton label="Add a vehicle" onPress={() => openRecord({ type: 'vehicle', id: 'new' })} />}
      renderItem={({ item }) => <VehicleRow item={item} onPress={() => openRecord({ type: 'vehicle', id: item.id })} />}
    />
  );
}

function formOf(vehicle) {
  const rates = vehicle.pricing?.hourlyRates ?? {};
  return {
    brand: vehicle.brand ?? '', model: vehicle.model ?? '', year: numberText(vehicle.year), description: vehicle.description ?? '',
    passengers: numberText(vehicle.passengers), luggage: numberText(vehicle.luggage ?? 0),
    type: vehicle.type ?? null, class: vehicle.class ?? null, fuel: vehicle.fuel ?? null,
    initialPrice: numberText(vehicle.pricing?.initialPrice), pricePerKm: numberText(vehicle.pricing?.pricePerKm),
    hourly: Object.fromEntries(hours.map((hour) => [hour, numberText(rates[`hour${hour}`] ?? 0)])),
    featured: null, photos: [],
  };
}

function fileOf(asset, index) {
  const type = asset.mimeType?.startsWith('image/') ? asset.mimeType : 'image/jpeg';
  const extension = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  return { uri: asset.uri, name: asset.fileName || `photo-${Date.now()}-${index}.${extension}`, type };
}

async function pickPhotos(limit) {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: limit > 1, selectionLimit: limit,
  });
  return result.canceled ? [] : (result.assets ?? []).slice(0, limit).map(fileOf);
}

function Photo({ uri, label, onRemove, busy }) {
  const { colors } = useTheme();
  const local = useStyles(makeFleet);
  return (
    <View style={local.photo}>
      <Image source={{ uri }} style={local.photoImage} resizeMode="cover" accessibilityLabel={label} />
      {onRemove && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${label}`} hitSlop={6} disabled={busy} onPress={onRemove} style={local.remove}>
          <X size={14} color={colors.onTeal} strokeWidth={2.6} />
        </Pressable>
      )}
    </View>
  );
}

export function VehicleDetail({ api, id, goBack, organization, openRecord }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const fleet = useStyles(makeFleet);
  const creating = id === 'new';
  const editable = hasRole(organization, 'admin');
  const load = useCallback(async () => (creating ? {} : (await api(`/vehicles/${encodeURIComponent(id)}`)).data), [api, id, creating]);
  const { record: vehicle, setRecord, error, reload } = useRecord(load, goBack);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => { if (vehicle) setForm(formOf(vehicle)); }, [vehicle]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const gallery = vehicle?.images ?? [];
  const room = maxPhotos - gallery.length - (form?.photos.length ?? 0);
  const valid = form && form.brand.trim() && form.model.trim() && form.type && form.class && form.fuel
    && validNumber(form.year, { min: 1900, integer: true }) && Number(form.year) <= new Date().getFullYear() + 1
    && validNumber(form.passengers, { min: 1, integer: true }) && validNumber(form.luggage, { integer: true })
    && validNumber(form.initialPrice) && validNumber(form.pricePerKm) && hours.every((hour) => validNumber(form.hourly[hour]))
    && (!creating || form.featured);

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
    const body = new FormData();
    ['brand', 'model', 'description'].forEach((key) => body.append(key, form[key].trim()));
    ['year', 'passengers', 'luggage', 'type', 'class', 'fuel'].forEach((key) => body.append(key, String(form[key])));
    body.append('pricing', JSON.stringify({
      initialPrice: Number(form.initialPrice), pricePerKm: Number(form.pricePerKm),
      hourlyRates: Object.fromEntries(hours.map((hour) => [`hour${hour}`, Number(form.hourly[hour])])),
    }));
    if (form.featured) body.append('featuredImage', form.featured);
    form.photos.forEach((photo) => body.append('images', photo));
    const result = await api(creating ? '/vehicles' : `/vehicles/${encodeURIComponent(id)}`, { method: creating ? 'POST' : 'PATCH', body });
    if (creating) {
      openRecord({ type: 'vehicle', id: String(result.data._id) });
      return;
    }
    setRecord(result.data);
    setNotice('Saved.');
  });

  const removePhoto = (url) => confirmAction({
    title: 'Delete this photo?', message: 'It is removed from the vehicle and from storage.',
    onConfirm: () => run('photo', async () => {
      const result = await api(`/vehicles/${encodeURIComponent(id)}/images`, { method: 'DELETE', body: { imageUrl: url } });
      setRecord((current) => ({ ...current, images: result.data.images }));
    }),
  });

  const duplicate = () => run('duplicate', async () => {
    const result = await api(`/vehicles/${encodeURIComponent(id)}/duplicate`, { method: 'POST' });
    openRecord({ type: 'vehicle', id: String(result.data._id) });
  });

  const remove = () => confirmAction({
    title: `Delete ${vehicleName(vehicle)}?`,
    message: 'The vehicle and its photos are deleted. Pricing and availability rules that list it keep pointing at it, so check those afterwards.',
    onConfirm: () => run('delete', async () => {
      await api(`/vehicles/${encodeURIComponent(id)}`, { method: 'DELETE' });
      goBack();
    }),
  });

  const title = creating ? 'New vehicle' : vehicle?.brand ? vehicleName(vehicle) : 'Vehicle';
  const rates = vehicle?.pricing?.hourlyRates ?? {};
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <DetailHeader avatar={false} title={title} subtitle={creating ? null : vehicle?.class} goBack={goBack}
        actions={editable && !creating && vehicle?._id ? [{ icon: Copy, label: 'Duplicate vehicle', onPress: () => !busy && duplicate() }] : []} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !vehicle || !form ? <Loading /> : !editable ? (
          <ScrollView contentContainerStyle={local.page}>
            {vehicle.featuredImage && <Image source={{ uri: vehicle.featuredImage }} style={fleet.hero} resizeMode="cover" accessibilityLabel={title} />}
            <Section title="Vehicle">
              <InfoRows rows={[
                ['Year', vehicle.year], ['Type', vehicle.type], ['Class', vehicle.class], ['Fuel', vehicle.fuel],
                ['Seats', vehicle.passengers], ['Bags', vehicle.luggage], ['About', vehicle.description],
              ]} />
            </Section>
            <Section title="Pricing">
              <InfoRows rows={[
                ['Base fare', amount(vehicle.pricing?.initialPrice)], ['Per km', amount(vehicle.pricing?.pricePerKm)],
                ...hours.map((hour) => [`${hour} hour${hour > 1 ? 's' : ''}`, amount(rates[`hour${hour}`])]),
              ]} />
            </Section>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={local.page} keyboardShouldPersistTaps="handled">
            <Section title="Photos">
              <View style={local.form}>
                <Label>Main photo{creating ? ' (required)' : ''}</Label>
                <View style={fleet.photos}>
                  {(form.featured?.uri ?? vehicle.featuredImage) && (
                    <Photo uri={form.featured?.uri ?? vehicle.featuredImage} label="Main photo" busy={Boolean(busy)}
                      onRemove={form.featured ? () => update({ featured: null }) : null} />
                  )}
                  <TextButton compact icon={ImagePlus} title={form.featured || vehicle.featuredImage ? 'Replace' : 'Choose'} disabled={Boolean(busy)}
                    onPress={async () => { const [photo] = await pickPhotos(1); if (photo) update({ featured: photo }); }} />
                </View>
                <Label>Gallery</Label>
                <View style={fleet.photos}>
                  {gallery.map((url, index) => (
                    <Photo key={url} uri={url} label={`Photo ${index + 1}`} busy={Boolean(busy)} onRemove={() => removePhoto(url)} />
                  ))}
                  {form.photos.map((photo, index) => (
                    <Photo key={photo.uri} uri={photo.uri} label={`New photo ${index + 1}`} busy={Boolean(busy)}
                      onRemove={() => update({ photos: form.photos.filter((entry) => entry !== photo) })} />
                  ))}
                  {room > 0 && (
                    <TextButton compact icon={ImagePlus} title="Add" disabled={Boolean(busy)}
                      onPress={async () => { const picked = await pickPhotos(room); if (picked.length) update({ photos: [...form.photos, ...picked] }); }} />
                  )}
                </View>
                {creating ? null : form.featured || form.photos.length ? <Text style={local.hint}>New photos upload when you save.</Text> : null}
              </View>
            </Section>
            <Section title="Vehicle">
              <View style={local.form}>
                <View style={local.pair}>
                  <Field half label="Make" value={form.brand} onChangeText={(brand) => update({ brand })} maxLength={60} editable={!busy} />
                  <Field half label="Model" value={form.model} onChangeText={(model) => update({ model })} maxLength={60} editable={!busy} />
                </View>
                <View style={local.pair}>
                  <Field half label="Year" value={form.year} onChangeText={(year) => update({ year })} keyboardType="number-pad" maxLength={4} editable={!busy} />
                  <Field half label="Seats" value={form.passengers} onChangeText={(passengers) => update({ passengers })} keyboardType="number-pad" maxLength={2} editable={!busy} />
                  <Field half label="Bags" value={form.luggage} onChangeText={(luggage) => update({ luggage })} keyboardType="number-pad" maxLength={2} editable={!busy} />
                </View>
                {[['Type', 'type', types], ['Class', 'class', classes], ['Fuel', 'fuel', fuels]].map(([name, key, options]) => (
                  <View key={key} style={{ gap: 6 }}>
                    <Label>{name}</Label>
                    <Choices options={options} value={form[key]} busy={Boolean(busy)} labelOf={(value) => value} onChange={(value) => update({ [key]: value })} />
                  </View>
                ))}
                <Field label="Description" value={form.description} onChangeText={(description) => update({ description })} multiline maxLength={2000} editable={!busy} />
              </View>
            </Section>
            <Section title="Pricing">
              <View style={local.form}>
                <View style={local.pair}>
                  <Field half label="Base fare" value={form.initialPrice} onChangeText={(initialPrice) => update({ initialPrice })} keyboardType="decimal-pad" maxLength={9} editable={!busy} />
                  <Field half label="Per km" value={form.pricePerKm} onChangeText={(pricePerKm) => update({ pricePerKm })} keyboardType="decimal-pad" maxLength={9} editable={!busy} />
                </View>
                <Label>Hourly rates</Label>
                {[0, 2, 4, 6].map((start) => (
                  <View key={start} style={local.pair}>
                    {hours.slice(start, start + 2).map((hour) => (
                      <Field key={hour} half label={`${hour} hour${hour > 1 ? 's' : ''}`} value={form.hourly[hour]} keyboardType="decimal-pad" maxLength={9} editable={!busy}
                        onChangeText={(value) => update({ hourly: { ...form.hourly, [hour]: value } })} />
                    ))}
                  </View>
                ))}
              </View>
            </Section>
            <ErrorNote error={saveError} />
            {notice && <Text style={local.notice}>{notice}</Text>}
            <View style={[local.actions, { justifyContent: 'flex-end' }]}>
              {!creating && <TextButton compact tone="danger" icon={Trash2} title="Delete" disabled={Boolean(busy)} onPress={remove} />}
              <View style={{ flex: 1 }} />
              <Button compact title={creating ? 'Add vehicle' : 'Save'} busy={busy === 'save'} disabled={!valid || Boolean(busy)} onPress={save} />
            </View>
            {busy && busy !== 'save' && <Loading />}
          </ScrollView>
        )}
    </KeyboardAvoidingView>
  );
}

const makeFleet = (colors) => ({
  hero: { width: '100%', height: 180, borderRadius: 14, backgroundColor: colors.pill },
  photos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  photo: { width: 84, height: 60 },
  photoImage: { width: 84, height: 60, borderRadius: 8, backgroundColor: colors.pill },
  remove: {
    position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10,
    backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center',
  },
});
