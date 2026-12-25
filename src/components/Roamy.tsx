import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { cycle, durations, easings, useLoop, useLoopsActive, yoyo } from '@/motion/motion';
import { strings } from '@/strings';

export type RoamyMood = 'happy' | 'cheer' | 'sleep';

const VB_W = 210;
const VB_H = 132;
const HUB = { x: 84, y: 114 };
const EYES = { x: 81, y: 59 };
const AWNING_X = [44, 56.4, 68.8, 81.2, 93.6, 106];

type Props = {
  /** Rendered width in points; height follows the 210:132 artwork. */
  size: number;
  mood?: RoamyMood;
  /** Wheels spin and the body bobs. */
  driving?: boolean;
  /** Drive in from the left on mount. */
  driveIn?: boolean;
  /** Horizontal start offset for the drive-in, in points (default -330: off screen). */
  driveFrom?: number;
  /** Fully static (thumbnails, pills, list rows). */
  still?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Roamy({
  size,
  mood = 'happy',
  driving = true,
  driveIn = false,
  driveFrom = -330,
  still = false,
  style,
  accessibilityLabel = strings.roamy.label,
}: Props) {
  const s = size / VB_W;
  const width = size;
  const height = VB_H * s;
  const { reduced, active } = useLoopsActive();
  const loops = active && !still;

  const drive = useSharedValue(driveIn && !reduced && !still ? 0 : 1);
  const bob = useSharedValue(0);
  const spin = useSharedValue(0);
  const blink = useSharedValue(1);

  useEffect(() => {
    if (driveIn && !reduced && !still) {
      drive.value = withTiming(1, { duration: durations.driveIn, easing: easings.driveIn });
    } else {
      drive.value = 1;
    }
  }, [drive, driveIn, reduced, still]);

  useLoop(bob, loops && driving, () => yoyo(durations.bob));
  useLoop(spin, loops && driving, () => cycle(durations.spin));
  useLoop(
    blink,
    loops && mood === 'happy',
    () =>
      withRepeat(
        withSequence(
          withDelay(durations.blink * 0.93, withTiming(0.1, { duration: durations.blink * 0.03 })),
          withTiming(1, { duration: durations.blink * 0.04 }),
        ),
        -1,
      ),
    1,
  );

  const outer = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - drive.value) * driveFrom }],
  }));
  const body = useAnimatedStyle(() => ({
    transform: [{ translateY: -3 * s * bob.value }],
  }));
  const hub = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));
  const eyes = useAnimatedStyle(() => ({
    transform: [{ scaleY: blink.value }],
  }));

  const layer = (children: ReactNode) => (
    <Svg width={width} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`} style={styles.layer}>
      {children}
    </Svg>
  );

  return (
    <Animated.View
      style={[{ width, height }, style, outer]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={[StyleSheet.absoluteFill, body]}>
        {layer(<RoamyBase mood={mood} />)}
        {mood === 'happy' && (
          <Animated.View
            style={[StyleSheet.absoluteFill, { transformOrigin: [EYES.x * s, EYES.y * s, 0] }, eyes]}
          >
            {layer(<HappyEyes />)}
          </Animated.View>
        )}
        <Animated.View
          style={[StyleSheet.absoluteFill, { transformOrigin: [HUB.x * s, HUB.y * s, 0] }, hub]}
        >
          {layer(<Hub />)}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

function RoamyBase({ mood }: { mood: RoamyMood }) {
  return (
    <G>
      {/* hitch, jack and stabilizer */}
      <Path d="M172 108h26" stroke="#17231F" strokeWidth={5} strokeLinecap="round" />
      <Path d="M187 108v18" stroke="#17231F" strokeWidth={4} strokeLinecap="round" />
      <Circle cx={200} cy={108} r={4.5} fill="#17231F" />
      <Rect x={174} y={84} width={13} height={22} rx={6} fill="#E8EFEA" />
      {/* roof vent and shell */}
      <Rect x={92} y={8} width={26} height={10} rx={4} fill="#0E3B32" />
      <Path d="M20 112V64C20 32 44 16 84 16h36c36 0 54 26 54 62v34Z" fill="#FFB938" />
      <Path d="M20 112V64C20 32 44 16 84 16h8C56 18 34 36 34 66v46Z" fill="#FFD27A" />
      {/* pine lower half and cream stripe */}
      <Path d="M20 84h154v20q0 8-8 8H28q-8 0-8-8Z" fill="#0F5A49" />
      <Path d="M20 82h154v6H20Z" fill="#FFF6E2" />
      {/* door */}
      <Rect x={132} y={44} width={28} height={64} rx={9} fill="#F2A21C" />
      <Circle cx={146} cy={60} r={8} fill="#CFEDE9" />
      <Rect x={136} y={78} width={6} height={3} rx={1.5} fill="#10251F" />
      {/* face window and striped awning */}
      <Rect x={46} y={36} width={70} height={42} rx={14} fill="#FFF6E2" />
      {AWNING_X.map((x, i) => (
        <Path
          key={x}
          d={`M${x} 32h12.4v9a6.2 6.2 0 0 1-12.4 0Z`}
          fill={i % 2 === 0 ? '#F4623A' : '#FFF6E2'}
        />
      ))}
      <Face mood={mood} />
      <Circle cx={55} cy={68} r={4.6} fill="#F4623A" opacity={0.45} />
      <Circle cx={107} cy={68} r={4.6} fill="#F4623A" opacity={0.45} />
      {/* tail light, wheel arch and tire */}
      <Rect x={17} y={92} width={7} height={11} rx={3} fill="#F4623A" />
      <Path d="M60 112a24 24 0 0 1 48 0Z" fill="#0B4236" />
      <Circle cx={84} cy={114} r={17} fill="#17231F" />
    </G>
  );
}

function Face({ mood }: { mood: RoamyMood }) {
  if (mood === 'cheer') {
    return (
      <G>
        <Path
          d="M60 62q7-9 14 0M88 62q7-9 14 0"
          fill="none"
          stroke="#10251F"
          strokeWidth={3.6}
          strokeLinecap="round"
        />
        <Path d="M73 66q8 11 16 0Z" fill="#B23A1C" />
      </G>
    );
  }
  if (mood === 'sleep') {
    return (
      <G>
        <Path
          d="M60 58q7 7 14 0M88 58q7 7 14 0"
          fill="none"
          stroke="#10251F"
          strokeWidth={3.6}
          strokeLinecap="round"
        />
        <Path d="M77 68q4 4 8 0" fill="none" stroke="#10251F" strokeWidth={2.6} strokeLinecap="round" />
      </G>
    );
  }
  return <Path d="M73 66q8 11 16 0Z" fill="#B23A1C" />;
}

function HappyEyes() {
  return (
    <G>
      <Circle cx={67} cy={59} r={5.4} fill="#10251F" />
      <Circle cx={95} cy={59} r={5.4} fill="#10251F" />
      <Circle cx={69} cy={57} r={1.8} fill="#fff" />
      <Circle cx={97} cy={57} r={1.8} fill="#fff" />
    </G>
  );
}

function Hub() {
  return (
    <G>
      <Circle cx={84} cy={114} r={9} fill="#FFF6E2" />
      <Path d="M84 106v16M76 114h16" stroke="#9DB0A7" strokeWidth={2.6} />
    </G>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
});

/** Static fifth-wheel art from the Rig type screen. */
export function FifthWheelArt({ width = 124 }: { width?: number }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={(width * 110) / 210} viewBox="0 0 210 110">
        <Path d="M10 92V30q0-14 14-14h166q12 0 12 12v26q0 8-8 8h-38v30Z" fill="#CFEDE9" />
        <Path d="M10 74h146v18H10Z" fill="#0F5A49" />
        <Path d="M156 62h38q8 0 8-8v-6h-46Z" fill="#7DBBAF" />
        <Rect x={26} y={32} width={38} height={24} rx={7} fill="#10251F" />
        <Rect x={74} y={32} width={26} height={24} rx={7} fill="#10251F" />
        <Rect x={116} y={30} width={24} height={60} rx={7} fill="#fff" />
        <Rect x={164} y={28} width={26} height={16} rx={6} fill="#10251F" />
        <Path d="M178 62v14" stroke="#17231F" strokeWidth={6} strokeLinecap="round" />
        <Circle cx={54} cy={94} r={13} fill="#17231F" />
        <Circle cx={54} cy={94} r={5} fill="#FFF6E2" />
        <Circle cx={84} cy={94} r={13} fill="#17231F" />
        <Circle cx={84} cy={94} r={5} fill="#FFF6E2" />
      </Svg>
    </View>
  );
}

/** Greyed motorhome art ("Soon") from the Rig type screen. */
export function MotorhomeArt({ width = 84 }: { width?: number }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={(width * 110) / 210} viewBox="0 0 210 110">
        <Path d="M10 92V26q0-12 12-12h132q22 0 32 26l14 30v22Z" fill="#DCE4DD" />
        <Path d="M152 26h6q12 0 18 14l8 18h-32Z" fill="#8FA39A" />
        <Rect x={26} y={30} width={44} height={24} rx={7} fill="#8FA39A" />
        <Rect x={82} y={30} width={44} height={24} rx={7} fill="#8FA39A" />
        <Circle cx={50} cy={94} r={14} fill="#6E8078" />
        <Circle cx={162} cy={94} r={14} fill="#6E8078" />
      </Svg>
    </View>
  );
}
