import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { TIRE_INSPECT_FROM_YEARS, TIRE_REPLACE_AT_YEARS } from '@/engine/tire';
import { strings } from '@/strings';
import { colors } from '@/theme/tokens';
import { fonts } from '@/theme/typography';
import { Roamy } from './Roamy';

/** Artwork frame from the Tire age design: 306 x 104, road from x 20 to 286. */
const W = 306;
const H = 104;
const START = 20;
const END = 286;
const YEAR5 = START + ((END - START) * TIRE_INSPECT_FROM_YEARS) / TIRE_REPLACE_AT_YEARS;

type Props = { years: number; months: number; lifeFraction: number };

/** Tire life as a road: 7 years long, coral from year 5, Roamy at the tires' age. */
export function TireLifeRoad({ years, months, lifeFraction }: Props) {
  const [width, setWidth] = useState(W);
  const s = width / W;
  const carX = START + (END - START) * lifeFraction;

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: H * s }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={strings.onboarding.tireAge.roadA11y(years, months)}
    >
      <Svg width={width} height={H * s} viewBox={`0 0 ${W} ${H}`}>
        <Path d={`M${START} 62H${END}`} stroke={colors.pine} strokeWidth={22} strokeLinecap="round" />
        <Path d={`M${YEAR5} 62H${END}`} stroke={colors.coral} strokeWidth={22} strokeLinecap="round" />
        <Path d={`M${START} 62H${END}`} stroke={colors.white} strokeWidth={2.5} strokeDasharray={[11, 10]} opacity={0.55} />
        <Path d={`M${YEAR5} 50v24`} stroke={colors.white} strokeWidth={3} />
        <SvgText x={START} y={96} textAnchor="middle" fontFamily={fonts.semibold} fontSize={13} fill={colors.ink}>
          {strings.onboarding.tireAge.roadNew}
        </SvgText>
        <SvgText x={YEAR5} y={96} textAnchor="middle" fontFamily={fonts.semibold} fontSize={13} fill={colors.ink}>
          {strings.onboarding.tireAge.roadYear5}
        </SvgText>
        <SvgText x={END} y={96} textAnchor="end" fontFamily={fonts.semibold} fontSize={13} fill={colors.ink}>
          {strings.onboarding.tireAge.roadYear7}
        </SvgText>
      </Svg>
      <Roamy
        size={80 * s}
        driveIn
        driveFrom={-(carX - START) * s}
        accessibilityLabel=""
        style={{ position: 'absolute', left: (carX - 40) * s, top: 12 * s }}
      />
    </View>
  );
}
