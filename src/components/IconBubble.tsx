import { View, type StyleProp, type ViewStyle } from 'react-native';
import { tierColors, type Tier } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';

/** Bubble sizes from the designs: edge, corner radius, icon size. */
const sizes = {
  sm: { edge: 40, radius: 14, icon: 21 },
  md: { edge: 44, radius: 16, icon: 23 },
  lg: { edge: 48, radius: 17, icon: 25 },
  xl: { edge: 52, radius: 19, icon: 27 },
} as const;

export type BubbleSize = keyof typeof sizes;

type Props = {
  icon: IconName;
  tone?: Tier;
  size?: BubbleSize;
  style?: StyleProp<ViewStyle>;
};

/** Rounded-square icon tile tinted by tier (decorative; pair with a text label). */
export function IconBubble({ icon, tone = 'routine', size = 'lg', style }: Props) {
  const s = sizes[size];
  const c = tierColors[tone];
  return (
    <View
      accessible={false}
      style={[
        {
          width: s.edge,
          height: s.edge,
          borderRadius: s.radius,
          backgroundColor: c.bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Icon name={icon} size={s.icon} color={c.fg} />
    </View>
  );
}
