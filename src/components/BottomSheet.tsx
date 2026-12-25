import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { durations, easings } from '@/motion/motion';
import { strings } from '@/strings';
import { colors, radii } from '@/theme/tokens';

type Props = {
  visible: boolean;
  onClose: () => void;
  /**
   * Fixed height for sheets whose content scrolls (Log a job). Leave it out
   * and the sheet fits its content, up to the screen height.
   */
  height?: number;
  /** Horizontal padding of the content. */
  paddingHorizontal?: number;
  children: ReactNode;
};

const GRABBER_ZONE = 29;
const DISMISS_DISTANCE = 120;

/**
 * Opaque sheet that slides up over a scrim, with a grabber you can drag down.
 * The top edge stays plain paper as in the designs: Liquid Glass over an opaque
 * sheet drew a separate bar with grey corners on iOS 26.
 */
export function BottomSheet({ visible, onClose, height, paddingHorizontal = 24, children }: Props) {
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height: windowH } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  // Slide from below the screen, whatever the sheet's own height.
  const offscreen = windowH;
  const sizing = height != null ? { height: height + insets.bottom } : { maxHeight: windowH - insets.top - 24 };
  const y = useSharedValue(offscreen);
  const scrim = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      y.value = offscreen;
      const cfg = { duration: reduced ? 0 : durations.sheet, easing: easings.sheet };
      y.value = withTiming(0, cfg);
      scrim.value = withTiming(1, { duration: reduced ? 0 : 400 });
    }
  }, [visible, reduced, y, scrim, offscreen]);

  const finishClose = useCallback(() => {
    setMounted(false);
    onClose();
  }, [onClose]);

  const close = useCallback(() => {
    const d = reduced ? 0 : 320;
    scrim.value = withTiming(0, { duration: d });
    y.value = withTiming(offscreen, { duration: d, easing: easings.inOut }, (done) => {
      if (done) scheduleOnRN(finishClose);
    });
  }, [finishClose, offscreen, reduced, scrim, y]);

  useEffect(() => {
    if (!visible && mounted) close();
  }, [visible, mounted, close]);

  const pan = Gesture.Pan()
    .onChange((e) => {
      y.value = Math.max(0, y.value + e.changeY);
    })
    .onEnd((e) => {
      if (y.value > DISMISS_DISTANCE || e.velocityY > 900) {
        scheduleOnRN(close);
      } else {
        y.value = withTiming(0, { duration: 240, easing: easings.sheet });
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value }));

  if (!mounted) return null;

  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent onRequestClose={close} animationType="none">
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}>
          <Pressable
            style={styles.fill}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={strings.common.close}
          />
        </Animated.View>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[styles.sheet, sizing, sheetStyle]}
            accessibilityViewIsModal
          >
            <GestureDetector gesture={pan}>
              <View
                accessible
                accessibilityRole="button"
                accessibilityLabel={strings.common.sheetGrabber}
                onAccessibilityTap={close}
                onAccessibilityEscape={close}
                style={styles.edge}
              >
                <View style={styles.grabber} />
              </View>
            </GestureDetector>
            <View style={[height != null ? styles.fixed : styles.fit, { paddingHorizontal, paddingBottom: insets.bottom + 16 }]}>
              {children}
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: { backgroundColor: colors.scrim },
  sheet: {
    marginTop: 'auto',
    backgroundColor: colors.paper,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
  },
  edge: { height: GRABBER_ZONE, alignItems: 'center', paddingTop: 12 },
  grabber: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.hairline },
  fixed: { flex: 1, gap: 14 },
  fit: { flexShrink: 1, gap: 14 },
});
