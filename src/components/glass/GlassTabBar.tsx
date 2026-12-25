import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fontScale, type } from '@/theme/typography';
import { Icon, type IconName } from '../Icon';
import { GlassSurface, type GlassMode } from './Glass';

export type TabKey = 'home' | 'pretrip' | 'history' | 'rig';

const TABS: { key: TabKey; icon: IconName }[] = [
  { key: 'home', icon: 'home' },
  { key: 'pretrip', icon: 'checklist' },
  { key: 'history', icon: 'chart' },
  { key: 'rig', icon: 'rig' },
];

/** Critically damped glide, close to the iOS 26 tab selection. */
const GLIDE = { damping: 26, stiffness: 260, mass: 1 } as const;

type Props = {
  active: TabKey;
  onSelect: (key: TabKey) => void;
  /** Render in normal flow instead of floating at the bottom (gallery). */
  inline?: boolean;
  mode?: GlassMode;
  style?: StyleProp<ViewStyle>;
};

export const TAB_BAR_HEIGHT = 64;

/** Floating glass tab bar: Home, Pre-trip, History, Rig, with a gliding highlight. */
export function GlassTabBar({ active, onSelect, inline = false, mode, style }: Props) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [rowWidth, setRowWidth] = useState(0);
  const index = TABS.findIndex((t) => t.key === active);
  const itemWidth = rowWidth / TABS.length;
  const x = useSharedValue(0);
  const placed = useRef(false);

  useEffect(() => {
    if (itemWidth === 0) return;
    const target = index * itemWidth;
    // Snap on first layout and under Reduce Motion; glide on every later change.
    x.value = reduced || !placed.current ? target : withSpring(target, GLIDE);
    placed.current = true;
  }, [index, itemWidth, reduced, x]);

  const highlight = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const position: ViewStyle = inline
    ? {}
    : { position: 'absolute', left: 16, right: 16, bottom: Math.max(22, insets.bottom) };

  return (
    <View style={[position, style]} accessibilityRole="tablist">
      <GlassSurface radius={32} strong mode={mode} style={styles.bar}>
        <View style={styles.row} onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
          {itemWidth > 0 && (
            <Animated.View pointerEvents="none" style={[styles.highlight, { width: itemWidth }, highlight]} />
          )}
          {TABS.map((t) => {
            const on = t.key === active;
            const label = strings.tabs[t.key];
            return (
              <Pressable
                key={t.key}
                onPress={() => onSelect(t.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={label}
                style={styles.item}
              >
                <Icon name={t.icon} size={21} color={on ? colors.white : colors.ink} />
                <Text style={[type.tab, { color: on ? colors.white : colors.ink }]} maxFontSizeMultiplier={fontScale.tab} numberOfLines={1}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: TAB_BAR_HEIGHT, padding: 5, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  highlight: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.pine,
  },
  item: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
});
