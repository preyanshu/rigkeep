import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import {
  GlassContainer,
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from 'expo-glass-effect';
import { glassFallback, shadows } from '@/theme/tokens';

export type GlassMode = 'glass' | 'blur' | 'solid';
export type GlassTone = 'light' | 'dark';

const liquidGlass = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/** Tracks the iOS Reduce Transparency setting. */
export function useReduceTransparency(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceTransparencyEnabled().then((v) => alive && setOn(v));
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setOn);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return on;
}

/** Liquid Glass on iOS 26+, blur fallback elsewhere, solid under Reduce Transparency. */
export function useGlassMode(override?: GlassMode): GlassMode {
  const reduce = useReduceTransparency();
  if (override) return override;
  if (reduce) return 'solid';
  return liquidGlass ? 'glass' : 'blur';
}

type SurfaceProps = {
  tone?: GlassTone;
  /** Denser fallback fill, e.g. the tab bar. */
  strong?: boolean;
  /** Pressable glass (iOS 26 interactive highlight). */
  interactive?: boolean;
  radius: number;
  /** Drop shadow under the fallback surfaces. */
  shadow?: boolean;
  /** Force a rendering mode (gallery comparisons). */
  mode?: GlassMode;
  /**
   * Fill/tint for text-heavy glass, so text keeps AA contrast over busy
   * backgrounds (labels, tab bar). Defaults to the tone's light tint.
   */
  tint?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * A floating/navigation surface. Never fade a GlassSurface (or its parents)
 * to opacity 0; animate transforms instead.
 */
export function GlassSurface({
  tone = 'light',
  strong = false,
  interactive = false,
  radius,
  shadow = true,
  mode: modeOverride,
  tint,
  style,
  children,
}: SurfaceProps) {
  const mode = useGlassMode(modeOverride);
  const f = glassFallback[tone];
  const fill = tint ?? (strong ? f.fillStrong : f.fill);

  if (mode === 'glass') {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme={tone}
        tintColor={tint ?? (strong ? f.fillStrong : f.tint)}
        isInteractive={interactive}
        style={[{ borderRadius: radius }, style]}
      >
        {children}
      </GlassView>
    );
  }

  const outer: ViewStyle = {
    borderRadius: radius,
    boxShadow: shadow ? shadows.glass : undefined,
  };
  const clip: ViewStyle = {
    borderRadius: radius,
    borderWidth: 1,
    borderColor: f.hairline,
    overflow: 'hidden',
  };

  if (mode === 'solid') {
    return (
      <View style={[outer, clip, { backgroundColor: f.solid }, style]}>{children}</View>
    );
  }

  return (
    <View style={[outer, style]}>
      <View style={[StyleSheet.absoluteFill, clip]} pointerEvents="none">
        <BlurView intensity={40} tint={tone} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
      </View>
      {children}
    </View>
  );
}

/** Groups adjacent glass elements so they merge on iOS 26. */
export function GlassGroup({
  spacing = 12,
  style,
  children,
}: {
  spacing?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const mode = useGlassMode();
  if (mode === 'glass') {
    return (
      <GlassContainer spacing={spacing} style={style}>
        {children}
      </GlassContainer>
    );
  }
  return <View style={style}>{children}</View>;
}
