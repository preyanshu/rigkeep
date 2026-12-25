import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G as SvgG, Path, Rect } from 'react-native-svg';
import { cycle, durations, easings, useLoop, useLoopsActive } from '@/motion/motion';
import { scenePalettes, type TimeOfDay } from '@/theme/tokens';
import {
  farHillPath,
  mountainPaths,
  nearHillPath,
  pinePaths,
  road,
  stars,
  TILE,
} from './geometry';

/** Seconds to pan one 390-wide tile; near layers move fastest. */
const PAN_SECONDS = { mountains: 90, farHill: 46, near: 22 } as const;

export type SunSpec = { cx: number; cy: number; r: number };

type Props = {
  time: TimeOfDay;
  height: number;
  /** Ground line (top of the green verge) in points from the top. */
  groundY: number;
  /** Vertical scale of mountains, hills and pines (1 = splash size). */
  scale: number;
  /** Top of the lower sky band. */
  horizonY: number;
  sun?: SunSpec | null;
  /** Layers drift sideways at different speeds. */
  parallax?: boolean;
  /** Road dashes scroll. */
  driving?: boolean;
  /** Sun rises into place on mount. */
  sunRise?: boolean;
  /** Draw the road (off for the campsite on the paywall). */
  road?: boolean;
  width?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function Scene({
  time,
  height,
  groundY: G,
  scale: k,
  horizonY,
  sun,
  parallax = true,
  driving = false,
  sunRise = false,
  road: showRoad = true,
  width: widthProp,
  style,
  children,
}: Props) {
  const window = useWindowDimensions();
  const width = widthProp ?? window.width;
  const palette = scenePalettes[time];
  const xScale = width / TILE;
  const tiles = Math.ceil(width / TILE) + 1;
  const { reduced, active } = useLoopsActive();

  const geo = useMemo(
    () => ({
      mountains: mountainPaths(G, k),
      farHill: farHillPath(G, k),
      nearHill: nearHillPath(G, k),
      pines: pinePaths(G, k),
      stars: time === 'night' ? stars(G) : [],
    }),
    [G, k, time],
  );

  const panMountains = useSharedValue(0);
  const panFar = useSharedValue(0);
  const panNear = useSharedValue(0);
  const dash = useSharedValue(0);
  const sunY = useSharedValue(sunRise && !reduced ? 1 : 0);

  useLoop(panMountains, active && parallax, () => cycle(PAN_SECONDS.mountains * 1000));
  useLoop(panFar, active && parallax, () => cycle(PAN_SECONDS.farHill * 1000));
  useLoop(panNear, active && parallax, () => cycle(PAN_SECONDS.near * 1000));
  useLoop(dash, active && driving, () => cycle(durations.dash));

  useEffect(() => {
    if (sunRise && !reduced) {
      sunY.value = withTiming(0, { duration: 1600, easing: easings.rise });
    } else {
      sunY.value = 0;
    }
  }, [reduced, sunRise, sunY]);

  const mStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -TILE * panMountains.value }] }));
  const fStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -TILE * panFar.value }] }));
  const nStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -TILE * panNear.value }] }));
  const dStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -road.period * dash.value }] }));
  const sStyle = useAnimatedStyle(() => ({ transform: [{ translateY: 90 * sunY.value }] }));

  const panW = tiles * TILE;
  const tileSvg = (render: () => ReactNode) => (
    <Svg width={panW} height={height} viewBox={`0 0 ${panW} ${height}`}>
      {Array.from({ length: tiles }, (_, i) => (
        <SvgG key={i} transform={`translate(${i * TILE} 0)`}>
          {render()}
        </SvgG>
      ))}
    </Svg>
  );

  return (
    <View
      style={[{ width, height, overflow: 'hidden', backgroundColor: palette.skyUpper }, style]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rect y={horizonY} width={width} height={Math.max(0, G + 4 - horizonY)} fill={palette.skyLower} />
      </Svg>

      {geo.stars.map((s) => (
        <Star key={`${s.cx}-${s.cy}`} x={s.cx * xScale} y={s.cy} r={s.r} slot={s.delaySlot} active={active} color={palette.sun} />
      ))}

      {sun && (
        <Animated.View style={[StyleSheet.absoluteFill, sStyle]}>
          <Svg width={width} height={height}>
            <Circle cx={sun.cx * xScale} cy={sun.cy} r={sun.r} fill={palette.sun} />
          </Svg>
        </Animated.View>
      )}

      <Animated.View style={[styles.pan, { width: panW, height }, mStyle]}>
        {tileSvg(() =>
          geo.mountains.map((m, i) => (
            <SvgG key={i}>
              <Path d={m.body} fill={palette.mountain} />
              <Path d={m.shade} fill={palette.mountainShade} />
            </SvgG>
          )),
        )}
      </Animated.View>

      <Animated.View style={[styles.pan, { width: panW, height }, fStyle]}>
        {tileSvg(() => <Path d={geo.farHill} fill={palette.hill} />)}
      </Animated.View>

      <Animated.View style={[styles.pan, { width: panW, height }, nStyle]}>
        {tileSvg(() => (
          <SvgG fill={palette.pine}>
            <Path d={geo.nearHill} />
            {geo.pines.map((d) => (
              <Path key={d} d={d} />
            ))}
          </SvgG>
        ))}
      </Animated.View>

      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rect y={G} width={width} height={Math.max(0, height - G)} fill={palette.ground} />
        {showRoad && <Rect y={road.top(G)} width={width} height={road.height} fill={palette.road} />}
      </Svg>

      {showRoad && (
      <Animated.View style={[styles.pan, { width: width + road.period, height }, dStyle]}>
        <Svg width={width + road.period} height={height}>
          <Path
            d={`M0 ${road.dashY(G)}H${width + road.period}`}
            stroke="#FFB938"
            strokeWidth={3}
            strokeDasharray={[road.dash, road.gap]}
          />
        </Svg>
      </Animated.View>
      )}

      {children}
    </View>
  );
}

function Star({
  x,
  y,
  r,
  slot,
  active,
  color,
}: {
  x: number;
  y: number;
  r: number;
  slot: number;
  active: boolean;
  color: string;
}) {
  const o = useSharedValue(1);
  useLoop(
    o,
    active,
    () =>
      withDelay(
        slot * durations.stagger,
        withRepeat(
          withSequence(
            withTiming(0.25, { duration: 1500, easing: easings.inOut }),
            withTiming(1, { duration: 1500, easing: easings.inOut }),
          ),
          -1,
        ),
      ),
    1,
  );
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: color },
        st,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  pan: { position: 'absolute', left: 0, top: 0 },
});
