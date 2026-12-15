import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { MapPin, Plus } from 'lucide-react-native';
import BottomSheet from './BottomSheet.js';
import { Button, ErrorNote, TextButton } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { parseCoordinates } from './coordinates.js';

const listHeight = Math.round(Dimensions.get('window').height * 0.55);

export default function Places({ visible, api, onPick, onClose }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems((await api('/places')).items);
    } catch (err) {
      setError(err.message);
    }
  }, [api]);

  useEffect(() => {
    if (!visible) return;
    setEditing(null);
    void load();
  }, [visible, load]);

  const editPlace = (place) => setEditing({
    ...place, address: place.address ?? '', coordinates: `${place.latitude}, ${place.longitude}`,
  });

  return (
    <BottomSheet visible={visible} title={editing ? (editing.id ? 'Edit place' : 'New place') : onPick ? 'Send a location' : 'Saved places'} onClose={onClose}>
      {editing ? (
        <PlaceForm api={api} place={editing} onDone={() => { setEditing(null); void load(); }} onCancel={() => setEditing(null)} />
      ) : (
        <View style={{ gap: 10 }}>
          <Pressable accessibilityRole="button" onPress={() => setEditing({ name: '', address: '', coordinates: '' })}
            style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
            <View style={[local.icon, { backgroundColor: colors.teal }]}><Plus size={19} color={colors.onTeal} strokeWidth={2.2} /></View>
            <Text style={local.rowTitle}>Save a new place</Text>
          </Pressable>
          <ErrorNote error={error} retry={load} />
          {!items && !error ? <ActivityIndicator color={colors.tealText} style={{ paddingVertical: 24 }} /> : (
            <ScrollView style={{ maxHeight: listHeight }}>
              {(items ?? []).map((place) => (
                <Pressable key={place.id} accessibilityRole="button" accessibilityHint={onPick ? 'Sends this location. Long press to edit.' : 'Edits this place.'}
                  onPress={() => (onPick ? onPick(place) : editPlace(place))} onLongPress={() => editPlace(place)}
                  style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
                  <View style={local.icon}><MapPin size={19} color={colors.tealText} strokeWidth={2} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={local.rowTitle} numberOfLines={1}>{place.name}</Text>
                    {place.address && <Text style={local.rowText} numberOfLines={1}>{place.address}</Text>}
                  </View>
                </Pressable>
              ))}
              {items && !items.length && (
                <Text style={local.empty}>No saved places yet. Save your office or a VFS centre to send it in one tap.</Text>
              )}
            </ScrollView>
          )}
          {items?.length > 0 && onPick && <Text style={local.hint}>Tap to send. Long press to edit.</Text>}
        </View>
      )}
    </BottomSheet>
  );
}

function PlaceForm({ api, place, onDone, onCancel }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [name, setName] = useState(place.name);
  const [address, setAddress] = useState(place.address);
  const [coordinates, setCoordinates] = useState(place.coordinates);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const point = parseCoordinates(coordinates);

  async function run(work) {
    setBusy(true);
    setError(null);
    try {
      await work();
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const save = () => run(() => api(place.id ? `/places/${place.id}` : '/places', {
    method: place.id ? 'PATCH' : 'POST', body: { name, address, ...point },
  }));
  const remove = () => run(() => api(`/places/${place.id}`, { method: 'DELETE' }));

  return (
    <View style={{ gap: 10 }}>
      <TextInput style={local.field} value={name} onChangeText={setName} placeholder="Name, like VisaWadi office"
        placeholderTextColor={colors.muted} maxLength={80} accessibilityLabel="Place name" autoFocus={!place.id} />
      <TextInput style={local.field} value={address} onChangeText={setAddress} placeholder="Address (optional)"
        placeholderTextColor={colors.muted} maxLength={200} accessibilityLabel="Address" />
      <TextInput style={local.field} value={coordinates} onChangeText={setCoordinates} placeholder="Coordinates or Google Maps link"
        placeholderTextColor={colors.muted} accessibilityLabel="Coordinates or Google Maps link" autoCapitalize="none" />
      <Text style={local.hint}>
        {coordinates && !point
          ? 'Paste coordinates like 25.1857, 55.2721, or a Google Maps link that contains them.'
          : 'In Google Maps, long press the spot, then copy the coordinates shown at the top.'}
      </Text>
      <ErrorNote error={error} />
      <View style={local.formActions}>
        {place.id && <TextButton compact title="Delete" tone="danger" onPress={remove} disabled={busy} />}
        <View style={local.spacer} />
        <TextButton compact title="Cancel" onPress={onCancel} disabled={busy} />
        <Button compact title="Save" busy={busy} disabled={!name.trim() || !point} onPress={save} />
      </View>
    </View>
  );
}

const makeLocal = (colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 9, borderRadius: 12 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  rowText: { color: colors.muted, fontSize: 13 },
  empty: { color: colors.muted, fontSize: 14, textAlign: 'center', paddingVertical: 24, paddingHorizontal: 12 },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center', paddingHorizontal: 8 },
  field: {
    backgroundColor: colors.canvas, borderWidth: 1.5, borderColor: colors.line, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: colors.ink,
  },
  formActions: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingLeft: 6 },
  spacer: { flex: 1 },
});
