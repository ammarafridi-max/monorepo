import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Dimensions, Image, Modal, PanResponder, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';

const maxScale = 4;
const doubleTapScale = 2.5;
const doubleTapMillis = 260;
const closeDistance = 120;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const distance = ([a, b]) => Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);

export default function ImageViewer({ uri, visible, onClose }) {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;
  const offsetX = useRef(new Animated.Value(0)).current;
  const offsetY = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const current = useRef({ scale: 1, x: 0, y: 0 });
  const gesture = useRef({ pinchFrom: null, scaleFrom: 1, xFrom: 0, yFrom: 0, lastTap: 0, moved: false });

  const bounds = (nextScale) => {
    const { width, height } = Dimensions.get('window');
    return { x: (width * (nextScale - 1)) / 2, y: (height * (nextScale - 1)) / 2 };
  };

  const settle = (next) => {
    const limit = bounds(next.scale);
    current.current = { scale: next.scale, x: clamp(next.x, -limit.x, limit.x), y: clamp(next.y, -limit.y, limit.y) };
    Animated.parallel([
      Animated.spring(scale, { toValue: current.current.scale, useNativeDriver: true, friction: 7 }),
      Animated.spring(offsetX, { toValue: current.current.x, useNativeDriver: true, friction: 7 }),
      Animated.spring(offsetY, { toValue: current.current.y, useNativeDriver: true, friction: 7 }),
      Animated.timing(fade, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start();
  };

  const reset = () => {
    current.current = { scale: 1, x: 0, y: 0 };
    scale.setValue(1);
    offsetX.setValue(0);
    offsetY.setValue(0);
    fade.setValue(1);
  };

  const close = () => {
    reset();
    onClose();
  };

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      gesture.current = { ...gesture.current, pinchFrom: null, scaleFrom: current.current.scale, xFrom: current.current.x, yFrom: current.current.y, moved: false };
    },
    onPanResponderMove: (event, state) => {
      const touches = event.nativeEvent.touches;
      if (Math.abs(state.dx) > 6 || Math.abs(state.dy) > 6) gesture.current.moved = true;
      if (touches.length >= 2) {
        gesture.current.moved = true;
        if (!gesture.current.pinchFrom) {
          gesture.current.pinchFrom = distance(touches);
          gesture.current.scaleFrom = current.current.scale;
        }
        const next = clamp(gesture.current.scaleFrom * (distance(touches) / gesture.current.pinchFrom), 0.8, maxScale);
        current.current.scale = next;
        scale.setValue(next);
        return;
      }
      if (gesture.current.pinchFrom) return;
      if (current.current.scale > 1.01) {
        current.current.x = gesture.current.xFrom + state.dx;
        current.current.y = gesture.current.yFrom + state.dy;
        offsetX.setValue(current.current.x);
        offsetY.setValue(current.current.y);
      } else {
        current.current.y = state.dy;
        offsetY.setValue(state.dy);
        fade.setValue(1 - Math.min(0.6, Math.abs(state.dy) / 400));
      }
    },
    onPanResponderRelease: (_event, state) => {
      const zoomed = current.current.scale > 1.01;
      if (!gesture.current.moved) {
        const now = Date.now();
        if (now - gesture.current.lastTap < doubleTapMillis) {
          gesture.current.lastTap = 0;
          settle(zoomed ? { scale: 1, x: 0, y: 0 } : { scale: doubleTapScale, x: 0, y: 0 });
        } else {
          gesture.current.lastTap = now;
        }
        return;
      }
      if (!zoomed && !gesture.current.pinchFrom && Math.abs(state.dy) > closeDistance) {
        close();
        return;
      }
      settle(current.current.scale < 1.05 ? { scale: 1, x: 0, y: 0 } : current.current);
    },
    onPanResponderTerminate: () => settle(current.current.scale < 1.05 ? { scale: 1, x: 0, y: 0 } : current.current),
  }), []);

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={close} statusBarTranslucent supportedOrientations={['portrait']}>
      <StatusBar barStyle="light-content" />
      <Animated.View style={[look.page, { opacity: fade }]}>
        <Animated.View {...responder.panHandlers} style={[StyleSheet.absoluteFill, {
          transform: [{ translateX: offsetX }, { translateY: offsetY }, { scale }],
        }]}>
          {!failed && (
            <Image source={{ uri }} style={look.image} resizeMode="contain" accessibilityLabel="Photo, pinch or double tap to zoom"
              onLoadEnd={() => setLoading(false)} onError={() => { setFailed(true); setLoading(false); }} />
          )}
        </Animated.View>
        {loading && <ActivityIndicator style={look.center} color="#FFFFFF" size="large" />}
        {failed && <Text style={[look.center, look.failed]}>This photo could not be loaded.</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel="Close photo" onPress={close} hitSlop={10}
          style={({ pressed }) => [look.close, { top: insets.top + 12 }, pressed && { opacity: 0.7 }]}>
          <X size={22} color="#FFFFFF" strokeWidth={2.2} />
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const look = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#000000' },
  image: { width: '100%', height: '100%' },
  center: { position: 'absolute', alignSelf: 'center', top: '50%' },
  failed: { color: '#FFFFFF', fontSize: 15, marginTop: -10 },
  close: {
    position: 'absolute', right: 16, width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.16)', alignItems: 'center', justifyContent: 'center',
  },
});
