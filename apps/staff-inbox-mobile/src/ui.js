import React from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { ChevronLeft, Phone, Search, SendHorizontal } from 'lucide-react-native';
import { useStyles, useTheme } from './theme.js';


export function Button({ title, onPress, disabled, busy, secondary = false, compact = false }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: Boolean(disabled), busy: Boolean(busy) }}
      onPress={onPress} disabled={disabled || busy}
      style={({ pressed }) => [styles.button, compact && styles.compact, secondary && styles.secondary, (pressed || disabled) && styles.dim]}
    >
      {busy ? <ActivityIndicator color={secondary ? colors.tealText : colors.onTeal} /> : (
        <Text style={[styles.buttonText, compact && styles.compactText, secondary && styles.secondaryText]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function TextButton({ title, onPress, disabled, tone = 'teal', compact = false, icon: Icon }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const color = tone === 'danger' ? colors.danger : colors.tealText;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} disabled={disabled} hitSlop={10}
      style={({ pressed }) => [styles.textButtonRow, (pressed || disabled) && styles.dim]}>
      {Icon && <Icon size={compact ? 15 : 17} color={color} strokeWidth={2.2} />}
      <Text style={[styles.textButton, compact && styles.compactText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function ErrorNote({ error, retry }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  if (!error) return null;
  return (
    <View style={styles.error}>
      <Text accessibilityLiveRegion="polite" style={styles.errorText}>{error}</Text>
      {retry && <TextButton title="Try again" onPress={retry} />}
    </View>
  );
}

export function Loading() {
  const { colors } = useTheme();
  const styles = useUiStyles();
  return <ActivityIndicator size="large" color={colors.teal} style={{ margin: 30 }} accessibilityLabel="Loading" />;
}

export function initialsOf(value) {
  const words = value?.trim().split(/\s+/).filter(Boolean) ?? [];
  return (words.length > 1 ? [words[0], words.at(-1)] : words)
    .map((word) => Array.from(word)[0]).join('').toUpperCase() || '?';
}

export function Avatar({ label, size = 48 }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.38 }]} accessible={false}>{label}</Text>
    </View>
  );
}

const organizationIcons = {
  travl: require('../assets/organizations/travl.png'),
  visawadi: require('../assets/organizations/visawadi.png'),
  emirateslimo: require('../assets/organizations/emirateslimo.png'),
  mdt: require('../assets/organizations/mdt.png'),
  dt365: require('../assets/organizations/dt365.png'),
};

export function OrganizationTile({ organizationKey, name, active, size = 44 }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const icon = organizationIcons[organizationKey];
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (icon) {
    return (
      <View style={[styles.iconFrame, round, active && styles.iconFrameActive]}>
        <Image source={icon} style={round} resizeMode="cover" accessible={false} />
      </View>
    );
  }
  return (
    <View style={[styles.tile, round, active && { backgroundColor: colors.teal }]}>
      <Text style={[styles.tileText, { fontSize: size * 0.42 }, active && { color: colors.onTeal }]} accessible={false}>
        {Array.from(name ?? '?')[0].toUpperCase()}
      </Text>
    </View>
  );
}

const toneColors = (colors, tone) => ({
  teal: [colors.wash, colors.tealText],
  amber: [colors.amberWash, colors.amberText],
  danger: [colors.dangerWash, colors.danger],
  success: [colors.successWash, colors.successText],
  muted: [colors.pill, colors.muted],
}[tone] ?? [colors.pill, colors.muted]);

export function Pill({ label, tone = 'muted' }) {
  const { colors } = useTheme();
  const [background, color] = toneColors(colors, tone);
  return (
    <View style={{ backgroundColor: background, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' }}>
      <Text style={{ color, fontSize: 11, fontWeight: '700' }} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function Progress({ value }) {
  const { colors } = useTheme();
  const percent = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <View style={{ height: 5, borderRadius: 3, backgroundColor: colors.pill, overflow: 'hidden' }}>
      <View style={{ width: `${percent}%`, height: '100%', borderRadius: 3, backgroundColor: percent === 100 ? colors.successText : colors.teal }} />
    </View>
  );
}

export function CardCell({ index, count, children }) {
  const { colors } = useTheme();
  const first = index === 0;
  const last = index === count - 1;
  return (
    <View style={{
      backgroundColor: colors.paper, overflow: 'hidden',
      ...(first && { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 4 }),
      ...(last && { borderBottomLeftRadius: 20, borderBottomRightRadius: 20, paddingBottom: 4 }),
    }}>
      {children}
    </View>
  );
}

export function Chip({ label, active, onPress }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
      style={{ borderRadius: 15, paddingHorizontal: 12, height: 30, justifyContent: 'center', backgroundColor: active ? colors.ink : colors.tile }}>
      <Text style={{ color: active ? colors.canvas : colors.chipText, fontSize: 12.5, fontWeight: active ? '700' : '500' }}>{label}</Text>
    </Pressable>
  );
}

export function RoundButton({ icon: Icon, label, onPress }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress}
      style={({ pressed }) => ({
        width: 38, height: 38, borderRadius: 19, backgroundColor: colors.wash,
        alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1,
      })}>
      <Icon size={18} color={colors.tealText} strokeWidth={2} />
    </Pressable>
  );
}

export function SearchIcon({ color, size = 22 }) {
  const { colors } = useTheme();
  return <Search size={size} color={color ?? colors.ink} strokeWidth={2} />;
}

export function SendArrow({ color, size = 20 }) {
  const { colors } = useTheme();
  return <SendHorizontal size={size} color={color ?? colors.onTeal} strokeWidth={2.2} style={{ marginLeft: 2 }} />;
}

export function PhoneIcon({ color, size = 18 }) {
  const { colors } = useTheme();
  return <Phone size={size} color={color ?? colors.tealText} strokeWidth={2} />;
}

export function Chevron({ color, size = 26 }) {
  const { colors } = useTheme();
  return <ChevronLeft size={size} color={color ?? colors.ink} strokeWidth={2.2} />;
}

export function useUiStyles() {
  return useStyles(makeStyles);
}

const makeStyles = (colors) => ({
  page: { flex: 1, backgroundColor: colors.canvas },
  input: {
    backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1.5,
    borderRadius: 16, paddingHorizontal: 20, height: 58, fontSize: 17, color: colors.ink,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  muted: { fontSize: 15, color: colors.muted },
  button: { backgroundColor: colors.teal, borderRadius: 16, height: 60, justifyContent: 'center', paddingHorizontal: 20 },
  compact: { height: 36, borderRadius: 10, paddingHorizontal: 14, minWidth: 70 },
  compactText: { fontSize: 14 },
  secondary: { backgroundColor: colors.wash },
  dim: { opacity: 0.5 },
  buttonText: { color: colors.onTeal, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  secondaryText: { color: colors.tealText },
  textButtonRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  textButton: { color: colors.tealText, fontSize: 16, fontWeight: '700' },
  error: { gap: 8, padding: 14, borderRadius: 14, backgroundColor: colors.dangerWash, alignItems: 'flex-start' },
  errorText: { color: colors.danger, fontSize: 15, lineHeight: 21 },
  empty: { textAlign: 'center', color: colors.muted, padding: 32, fontSize: 15, lineHeight: 22 },
  avatar: { backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: colors.tealText, fontWeight: '700' },
  tile: { backgroundColor: colors.tile, alignItems: 'center', justifyContent: 'center' },
  tileText: { color: colors.ink, fontWeight: '800' },
  iconFrame: { overflow: 'hidden', backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line },
  iconFrameActive: { borderWidth: 2, borderColor: colors.teal },
});
