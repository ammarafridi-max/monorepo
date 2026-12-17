import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const light = {
  canvas: '#F4F7F8', paper: '#FFFFFF', line: '#DCE4E8', ink: '#14273A', muted: '#5F7286',
  teal: '#14948F', tealText: '#0E7C77', onTeal: '#FFFFFF', wash: '#E2F3F1',
  glowOuter: '#E1EFEE', glowInner: '#CDE6E5', pill: '#E3E9EC', tile: '#E8EEF1', mountain: '#A5B1BC',
  amberText: '#8A5A00', amberWash: '#FFF6E0', amberLine: '#EBCB7E',
  danger: '#C2362B', dangerWash: '#FDECEA', successText: '#1E7B45', successWash: '#E3F4E9', shade: 'rgba(0, 0, 0, 0.6)',
  alert: '#E8A317', chipText: '#3F5266', orangeText: '#B85400', blueText: '#2C5F94',
  glass: 'rgba(255, 255, 255, 0.45)', glassEdge: 'rgba(255, 255, 255, 0.8)', bubbleOut: '#D3EEEB',
};

const dark = {
  canvas: '#0D1A24', paper: '#152634', line: '#26394A', ink: '#E6EEF3', muted: '#8FA3B3',
  teal: '#14948F', tealText: '#3FC1B9', onTeal: '#FFFFFF', wash: '#133A3D',
  glowOuter: '#11303A', glowInner: '#174548', pill: '#1F3343', tile: '#1F3343', mountain: '#4E6475',
  amberText: '#F0C46A', amberWash: '#2B2414', amberLine: '#6E5622',
  danger: '#FF7A6E', dangerWash: '#3A1F22', successText: '#62D394', successWash: '#173826', shade: 'rgba(0, 0, 0, 0.7)',
  alert: '#F0B429', chipText: '#B8C7D3', orangeText: '#FFA552', blueText: '#7FB2EA',
  glass: 'rgba(21, 38, 52, 0.5)', glassEdge: 'rgba(143, 163, 179, 0.25)', bubbleOut: '#1C4544',
};

export const appearances = ['system', 'light', 'dark'];
const storageKey = 'travl.staff.appearance';

const ThemeContext = createContext({ colors: light, dark: false, appearance: 'system', setAppearance: () => {} });

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [appearance, setStoredAppearance] = useState('system');

  useEffect(() => {
    SecureStore.getItemAsync(storageKey).then((value) => {
      if (appearances.includes(value)) setStoredAppearance(value);
    }).catch(() => {});
  }, []);

  const setAppearance = useCallback((value) => {
    setStoredAppearance(value);
    SecureStore.setItemAsync(storageKey, value).catch(() => {});
  }, []);

  const isDark = appearance === 'dark' || (appearance === 'system' && system === 'dark');
  const value = useMemo(() => ({ colors: isDark ? dark : light, dark: isDark, appearance, setAppearance }),
    [isDark, appearance, setAppearance]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function useStyles(factory) {
  const { colors } = useTheme();
  return useMemo(() => StyleSheet.create(factory(colors)), [factory, colors]);
}
