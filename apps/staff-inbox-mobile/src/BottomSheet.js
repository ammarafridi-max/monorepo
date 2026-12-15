import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Keyboard, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStyles } from './theme.js';

const offscreen = Dimensions.get('window').height;

export default function BottomSheet({ visible, title, onClose, children }) {
  const local = useStyles(makeLocal);
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const drag = useRef(new Animated.Value(offscreen)).current;
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (visible) setMounted(true);
    else if (mounted) {
      Animated.timing(drag, { toValue: offscreen, duration: 220, useNativeDriver: true }).start(() => setMounted(false));
    }
  }, [visible]);

  useEffect(() => {
    if (mounted && visible) {
      drag.setValue(offscreen);
      Animated.spring(drag, { toValue: 0, damping: 22, stiffness: 220, mass: 0.8, useNativeDriver: true }).start();
    }
  }, [mounted, visible]);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardInset(Math.max(0, Dimensions.get('screen').height - event.endCoordinates.screenY));
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardInset(0));
    return () => { shown.remove(); hidden.remove(); };
  }, []);

  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_event, { dx, dy }) => dy > 4 && Math.abs(dy) > Math.abs(dx),
    onPanResponderMove: (_event, { dy }) => drag.setValue(Math.max(0, dy)),
    onPanResponderRelease: (_event, { dy, vy }) => {
      if (dy > 90 || vy > 0.9) close.current();
      else Animated.spring(drag, { toValue: 0, damping: 22, stiffness: 260, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => {
      Animated.spring(drag, { toValue: 0, damping: 22, stiffness: 260, useNativeDriver: true }).start();
    },
  })).current;

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={local.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <Animated.View {...pan.panHandlers}
          style={[local.sheet, {
            paddingBottom: keyboardInset ? keyboardInset + 12 : Math.max(insets.bottom, 12) + 6,
            transform: [{ translateY: drag }],
          }]}>
          <View style={local.handleArea}><View style={local.handle} /></View>
          {title && <Text accessibilityRole="header" style={local.title}>{title}</Text>}
          <View style={[local.list, !title && { paddingTop: 0 }]}>{children}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const makeLocal = (colors) => ({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.shade },
  sheet: { backgroundColor: colors.paper, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16 },
  handleArea: { alignItems: 'center', paddingTop: 8, paddingBottom: 14 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.line },
  title: { color: colors.ink, fontSize: 18, fontWeight: '800', paddingHorizontal: 6 },
  list: { paddingTop: 10, gap: 2 },
});
