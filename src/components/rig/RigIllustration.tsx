import { View } from 'react-native';
import type { RigType } from '@/engine/types';
import { strings } from '@/strings';
import { FifthWheelArt, Roamy } from '../Roamy';

/** Artwork frame heights (per 210 wide) and where the wheels touch the road. */
const ART: Record<RigType, { h: number; wheelBottom: number }> = {
  travel_trailer: { h: 132, wheelBottom: 131 },
  fifth_wheel: { h: 110, wheelBottom: 107 },
};

type Props = {
  type: RigType;
  name: string;
  /** Rendered artwork width. */
  width: number;
  /** Horizontal center within the parent. */
  centerX: number;
  /** Y where the wheels meet the road. */
  roadY: number;
};

/** The rig parked on the road: just the drawing, nothing on top of it. */
export function RigIllustration({ type, name, width, centerX, roadY }: Props) {
  const art = ART[type];
  const k = width / 210;
  return (
    <View
      style={{ position: 'absolute', left: centerX - width / 2, top: roadY - art.wheelBottom * k }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={strings.rig.illustrationA11y(name)}
    >
      {type === 'travel_trailer' ? (
        <Roamy size={width} driveIn driving={false} accessibilityLabel="" />
      ) : (
        <FifthWheelArt width={width} />
      )}
    </View>
  );
}
