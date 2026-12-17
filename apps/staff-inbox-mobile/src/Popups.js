import React, { useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MoreHorizontal } from 'lucide-react-native';
import { useStyles, useTheme } from './theme.js';

export function OptionsMenu({ label = 'More options', items }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const anchor = useRef(null);
  const [place, setPlace] = useState(null);
  const shown = items.filter(Boolean);
  if (!shown.length) return null;

  function open() {
    anchor.current?.measureInWindow((x, y, width, height) => {
      setPlace({ top: y + height + 8, right: Math.max(12, Dimensions.get('window').width - x - width) });
    });
  }

  function choose(item) {
    setPlace(null);
    item.onPress();
  }

  return (
    <View ref={anchor} collapsable={false}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={open}
        style={({ pressed }) => [local.trigger, pressed && { opacity: 0.5 }]}>
        <MoreHorizontal size={19} color={colors.tealText} strokeWidth={2.2} />
      </Pressable>
      <Modal visible={Boolean(place)} transparent animationType="fade" onRequestClose={() => setPlace(null)} statusBarTranslucent>
        <Pressable style={[StyleSheet.absoluteFill, local.dim]} onPress={() => setPlace(null)} accessibilityRole="button" accessibilityLabel="Close menu" />
        {place && (
          <View accessibilityRole="menu" style={[local.menu, place]}>
            {shown.map((item, index) => {
              const color = item.tone === 'danger' ? colors.danger : colors.ink;
              const Icon = item.icon;
              return (
                <Pressable key={item.label} accessibilityRole="menuitem" onPress={() => choose(item)}
                  style={({ pressed }) => [local.item, index > 0 && local.divider, pressed && { backgroundColor: colors.canvas }]}>
                  {Icon && <Icon size={19} color={color} strokeWidth={2.1} />}
                  <Text style={[local.itemText, { color }]}>{item.label}</Text>
                  {item.note && <Text style={local.note}>{item.note}</Text>}
                </Pressable>
              );
            })}
          </View>
        )}
      </Modal>
    </View>
  );
}

export function ConfirmDialog({ visible, icon: Icon, title, message, action, tone = 'danger', busy, error, onConfirm, onCancel }) {
  const { colors } = useTheme();
  const local = useStyles(makeLocal);
  const strong = tone === 'danger' ? colors.danger : colors.teal;
  const wash = tone === 'danger' ? colors.dangerWash : colors.wash;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={busy ? undefined : onCancel} statusBarTranslucent>
      <View style={local.center}>
        <Pressable style={StyleSheet.absoluteFill} onPress={busy ? undefined : onCancel} accessibilityRole="button" accessibilityLabel="Cancel" />
        <View accessibilityRole="alert" style={local.dialog}>
          {Icon && (
            <View style={[local.badge, { backgroundColor: wash }]}>
              <Icon size={22} color={strong} strokeWidth={2.2} />
            </View>
          )}
          <Text accessibilityRole="header" style={local.title}>{title}</Text>
          {message && <Text style={local.message}>{message}</Text>}
          {error && <Text accessibilityLiveRegion="polite" style={local.error}>{error}</Text>}
          <View style={local.buttons}>
            <Pressable accessibilityRole="button" onPress={onCancel} disabled={busy}
              style={({ pressed }) => [local.button, local.cancel, (pressed || busy) && { opacity: 0.6 }]}>
              <Text style={local.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ busy: Boolean(busy) }} onPress={onConfirm} disabled={busy}
              style={({ pressed }) => [local.button, { backgroundColor: strong }, pressed && { opacity: 0.8 }]}>
              {busy ? <ActivityIndicator color={colors.onTeal} /> : <Text style={local.actionText}>{action}</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const makeLocal = (colors) => ({
  trigger: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.wash, alignItems: 'center', justifyContent: 'center' },
  dim: { backgroundColor: 'rgba(0, 0, 0, 0.18)' },
  menu: {
    position: 'absolute', width: 220, backgroundColor: colors.paper, borderRadius: 18, overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 12,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderColor: colors.line },
  itemText: { flex: 1, fontSize: 15, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.shade },
  dialog: { width: '100%', maxWidth: 380, backgroundColor: colors.paper, borderRadius: 24, padding: 20, gap: 12 },
  badge: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.ink, fontSize: 20, fontWeight: '800' },
  message: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 6 },
  button: { flex: 1, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  cancel: { backgroundColor: colors.tile },
  cancelText: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  actionText: { color: colors.onTeal, fontSize: 15, fontWeight: '700' },
});
