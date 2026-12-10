import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

export const colors = {
  ink: '#14273A', muted: '#526477', accent: '#08644E', canvas: '#F4F7F8',
  paper: '#FFFFFF', line: '#DCE4E8', mint: '#E2F3ED', danger: '#A12822',
};

export function Button({ title, onPress, disabled, secondary = false }) {
  return (
    <Pressable
      accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.button, secondary && styles.secondary, (pressed || disabled) && styles.dim]}
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{title}</Text>
    </Pressable>
  );
}

export function ErrorNote({ error, retry }) {
  if (!error) return null;
  return (
    <View style={styles.error}>
      <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{error}</Text>
      {retry && <Button title="Try again" onPress={retry} secondary />}
    </View>
  );
}

export function Loading() {
  return <ActivityIndicator size="large" color={colors.accent} style={{ margin: 30 }} accessibilityLabel="Loading" />;
}

export const styles = StyleSheet.create({
  input: {
    backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.ink,
  },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 14, color: colors.muted },
  button: { backgroundColor: colors.accent, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, minHeight: 44, justifyContent: 'center' },
  secondary: { backgroundColor: colors.mint },
  dim: { opacity: 0.55 },
  buttonText: { color: colors.paper, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  secondaryText: { color: colors.accent },
  error: { gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#FFF2EF' },
  page: { flex: 1, backgroundColor: colors.canvas },
  header: { padding: 18, gap: 12, backgroundColor: colors.paper, borderBottomColor: colors.line, borderBottomWidth: 1 },
  empty: { textAlign: 'center', color: colors.muted, padding: 24 },
});
