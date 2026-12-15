import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import Svg, { Path } from 'react-native-svg';
import ListScreen, { useDebounced } from './ListScreen.js';
import { DetailHeader, formatDate, InfoRows, Section, useRecord } from './Detail.js';
import { Button, ErrorNote, Loading, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';
import { usePagedList } from './usePagedList.js';
import { Field, hasRole, listOrEmpty, localPage, makeLocal } from './limo.js';

const nativeMaps = Platform.OS !== 'android' || Constants.executionEnvironment === 'storeClient' || Boolean(Constants.expoConfig?.extra?.androidMaps);
const maps = nativeMaps ? require('react-native-maps') : null;

export function ringsOf(geometry) {
  if (geometry?.type === 'Polygon') return [geometry.coordinates ?? []];
  if (geometry?.type === 'MultiPolygon') return geometry.coordinates ?? [];
  return [];
}

export function boundsOf(geometry) {
  const points = ringsOf(geometry).flat(2).filter((point) => Array.isArray(point) && point.length >= 2);
  if (!points.length) return null;
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return { minLng: Math.min(...lngs), maxLng: Math.max(...lngs), minLat: Math.min(...lats), maxLat: Math.max(...lats), count: points.length };
}

function shapeText(zone) {
  const polygons = ringsOf(zone.geometry).length;
  if (!polygons) return 'No shape';
  return polygons > 1 ? `${polygons} areas` : 'One area';
}

function ZoneRow({ item, onPress }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [local.row, pressed && { backgroundColor: colors.wash }]}>
      <View style={local.body}>
        <Text numberOfLines={1} style={local.name}>{item.name}</Text>
        <Text numberOfLines={1} style={local.detail}>{shapeText(item)}</Text>
      </View>
    </Pressable>
  );
}

export default function Zones({ api, openRecord }) {
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const load = useCallback(async () => localPage(
    (await listOrEmpty(() => api('/zones'))).map((zone) => ({ ...zone, id: String(zone._id) })),
    term, (zone) => zone.name ?? '',
  ), [api, term]);
  const list = usePagedList(load);
  return (
    <ListScreen
      inset={20} title="Zones" list={list}
      search={search} setSearch={setSearch} searchLabel="Search by zone name"
      emptyText={term ? 'No matching zones.' : 'No zones here.'}
      renderItem={({ item }) => <ZoneRow item={item} onPress={() => openRecord({ type: 'zone', id: item.id })} />}
    />
  );
}

function Outline({ geometry }) {
  const { colors } = useTheme();
  const bounds = boundsOf(geometry);
  if (!bounds) return null;
  const size = 260;
  const span = Math.max(bounds.maxLng - bounds.minLng, bounds.maxLat - bounds.minLat) || 1;
  const x = (lng) => 10 + ((lng - bounds.minLng) / span) * (size - 20);
  const y = (lat) => 10 + ((bounds.maxLat - lat) / span) * (size - 20);
  const path = ringsOf(geometry).flatMap((polygon) => polygon.map((ring) => (
    `${ring.map(([lng, lat], index) => `${index ? 'L' : 'M'}${x(lng).toFixed(1)} ${y(lat).toFixed(1)}`).join(' ')} Z`
  ))).join(' ');
  return (
    <Svg width="100%" height={size} viewBox={`0 0 ${size} ${size}`} accessibilityLabel="Zone outline">
      <Path d={path} fill={colors.wash} stroke={colors.teal} strokeWidth={2} fillRule="evenodd" />
    </Svg>
  );
}

function ZoneMap({ geometry }) {
  const { colors } = useTheme();
  const local = useStyles(makeZones);
  const bounds = boundsOf(geometry);
  const region = useMemo(() => bounds && {
    latitude: (bounds.minLat + bounds.maxLat) / 2,
    longitude: (bounds.minLng + bounds.maxLng) / 2,
    latitudeDelta: Math.max((bounds.maxLat - bounds.minLat) * 1.4, 0.01),
    longitudeDelta: Math.max((bounds.maxLng - bounds.minLng) * 1.4, 0.01),
  }, [bounds?.minLat, bounds?.maxLat, bounds?.minLng, bounds?.maxLng]);
  if (!bounds) return <Text style={local.empty}>This zone has no shape.</Text>;
  if (!maps) return <View style={local.frame}><Outline geometry={geometry} /></View>;
  const MapView = maps.default;
  const { Polygon } = maps;
  const toPoints = (ring) => ring.map(([longitude, latitude]) => ({ latitude, longitude }));
  return (
    <View style={local.frame}>
      <MapView style={local.map} initialRegion={region} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}>
        {ringsOf(geometry).map((polygon, index) => (
          <Polygon key={index} coordinates={toPoints(polygon[0] ?? [])} holes={polygon.slice(1).map(toPoints)}
            strokeColor={colors.teal} fillColor={`${colors.teal}33`} strokeWidth={2} />
        ))}
      </MapView>
    </View>
  );
}

export function ZoneDetail({ api, id, goBack, organization }) {
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const editable = hasRole(organization, 'admin');
  const load = useCallback(async () => (await api(`/zones/${encodeURIComponent(id)}`)).data.zone, [api, id]);
  const { record: zone, setRecord, error, reload } = useRecord(load, goBack);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => { if (zone) setName(zone.name ?? ''); }, [zone]);

  async function rename() {
    setBusy(true);
    setSaveError(null);
    setNotice(null);
    try {
      const result = await api(`/zones/${encodeURIComponent(id)}`, { method: 'PATCH', body: { name: name.trim() } });
      setRecord(result.data.zone);
      setNotice('Renamed.');
    } catch (err) {
      setSaveError(err.status === 409 ? 'Another zone already has that name.' : err.message);
    } finally {
      setBusy(false);
    }
  }

  const changed = zone && name.trim() && name.trim() !== zone.name;
  const bounds = boundsOf(zone?.geometry);
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <DetailHeader avatar={false} title={zone?.name ?? 'Zone'} subtitle={zone ? shapeText(zone) : null} goBack={goBack} />
      {error ? <View style={{ padding: 16 }}><ErrorNote error={error.message} retry={error.status === 404 ? undefined : reload} /></View>
        : !zone ? <Loading /> : (
          <ScrollView contentContainerStyle={local.page} keyboardShouldPersistTaps="handled">
            <ZoneMap geometry={zone.geometry} />
            {editable && (
              <Section title="Name">
                <View style={local.form}>
                  <Field label="Zone name" value={name} onChangeText={setName} maxLength={100} editable={!busy} />
                  <View style={[local.actions, { justifyContent: 'flex-end' }]}>
                    <Button compact title="Rename" busy={busy} disabled={!changed} onPress={rename} />
                  </View>
                </View>
              </Section>
            )}
            <ErrorNote error={saveError} />
            {notice && <Text style={local.notice}>{notice}</Text>}
            <Section title="Shape">
              <InfoRows rows={[
                ['Areas', String(ringsOf(zone.geometry).length)],
                ['Points', bounds && String(bounds.count)],
                ['Created', formatDate(zone.createdAt)],
                ['Updated', formatDate(zone.updatedAt)],
              ]} />
            </Section>
            <Text style={local.hint}>Draw or reshape zones in the web admin.</Text>
          </ScrollView>
        )}
    </KeyboardAvoidingView>
  );
}

const makeZones = (colors) => ({
  frame: { borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  map: { width: '100%', height: 300 },
  empty: { color: colors.muted, fontSize: 13, textAlign: 'center', padding: 20 },
});
