import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, Text, View } from 'react-native';
import { FileText, Image as ImageIcon, MapPin, Video } from 'lucide-react-native';
import { useStyles, useTheme } from './theme.js';
import { fileSize, mapsUrl } from './coordinates.js';
import VoiceNote from './VoiceNote.js';
import ImageViewer from './ImageViewer.js';

const links = new Map();

async function linkFor(api, path, messageId) {
  const cached = links.get(messageId);
  if (cached && cached.expires > Date.now()) return cached.url;
  const { url, expiresInSeconds } = await api(`${path}/messages/${messageId}/media`);
  links.set(messageId, { url, expires: Date.now() + (expiresInSeconds - 30) * 1000 });
  return url;
}

export default function MessageMedia({ item, api, path, outbound, onError }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const tint = outbound ? colors.onTeal : colors.ink;
  const subtle = outbound ? 'rgba(255,255,255,0.85)' : colors.muted;
  const [opening, setOpening] = useState(false);

  async function open() {
    if (item.pending) return;
    setOpening(true);
    try {
      await Linking.openURL(await linkFor(api, path, item.id));
    } catch (err) {
      onError(err.message);
    } finally {
      setOpening(false);
    }
  }

  if (item.type === 'location' && item.location) {
    const { name, address } = item.location;
    return (
      <Pressable accessibilityRole="link" accessibilityLabel={`Open ${name || 'location'} in maps`}
        onPress={() => { void Linking.openURL(mapsUrl(item.location)).catch(() => {}); }} style={local.card}>
        <View style={[local.badge, outbound && local.badgeOut]}><MapPin size={20} color={outbound ? colors.onTeal : colors.tealText} strokeWidth={2} /></View>
        <View style={{ flex: 1 }}>
          <Text style={[local.name, { color: tint }]} numberOfLines={1}>{name || 'Shared location'}</Text>
          <Text style={[local.detail, { color: subtle }]} numberOfLines={2}>{address || 'Open in Maps'}</Text>
        </View>
      </Pressable>
    );
  }

  if (!item.media) return null;
  if (item.type === 'audio') {
    return <VoiceNote item={item} link={() => linkFor(api, path, item.id)} onError={onError} />;
  }
  if (item.type === 'image' || item.type === 'sticker') {
    return <Photo item={item} api={api} path={path} />;
  }
  const Icon = item.type === 'video' ? Video : FileText;
  const label = item.media.filename || { video: 'Video' }[item.type] || 'Document';
  const size = fileSize(item.media.bytes);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${label}`} onPress={open} disabled={item.pending} style={local.card}>
      <View style={[local.badge, outbound && local.badgeOut]}>
        {opening ? <ActivityIndicator color={outbound ? colors.onTeal : colors.tealText} />
          : <Icon size={20} color={outbound ? colors.onTeal : colors.tealText} strokeWidth={2} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[local.name, { color: tint }]} numberOfLines={2}>{label}</Text>
        <Text style={[local.detail, { color: subtle }]}>{[size, item.pending ? 'Uploading' : 'Tap to open'].filter(Boolean).join(' · ')}</Text>
      </View>
    </Pressable>
  );
}

function Photo({ item, api, path }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const [uri, setUri] = useState(item.localUri ?? null);
  const [failed, setFailed] = useState(false);
  const [viewing, setViewing] = useState(null);

  async function view() {
    try {
      setViewing(item.localUri ?? await linkFor(api, path, item.id));
    } catch {
      setViewing(uri);
    }
  }

  useEffect(() => {
    if (item.localUri || item.pending) return undefined;
    let active = true;
    linkFor(api, path, item.id).then((url) => { if (active) setUri(url); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [api, path, item.id, item.localUri, item.pending]);

  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel="Open photo" onPress={() => { void view(); }} disabled={!uri || failed}>
      {uri && !failed ? (
        <Image source={{ uri }} style={local.photo} resizeMode="cover" onError={() => setFailed(true)} />
      ) : (
        <View style={[local.photo, local.photoEmpty]}>
          {failed ? <ImageIcon size={28} color={colors.mountain} strokeWidth={1.8} /> : <ActivityIndicator color={colors.tealText} />}
          {failed && <Text style={local.unavailable}>Photo unavailable</Text>}
        </View>
      )}
      {viewing && <ImageViewer uri={viewing} visible onClose={() => setViewing(null)} />}
    </Pressable>
  );
}

const makeLocal = (colors) => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 210, paddingVertical: 2 },
  badge: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  badgeOut: { backgroundColor: 'rgba(255,255,255,0.18)' },
  name: { fontSize: 14, fontWeight: '700' },
  detail: { fontSize: 12, marginTop: 1 },
  photo: { width: 220, height: 220, borderRadius: 12 },
  photoEmpty: { backgroundColor: colors.pill, alignItems: 'center', justifyContent: 'center', gap: 6 },
  unavailable: { color: colors.muted, fontSize: 12 },
});
