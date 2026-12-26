import Svg, { Path } from 'react-native-svg';
import { colors } from '@/theme/tokens';

/** Stroke icons on a 24 grid, 2px stroke, round caps (copied from design/source). */
const paths = {
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  chevronDown: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l5 5 9.5-11',
  plus: 'M12 5v14M5 12h14',
  alert: 'M12 4l9 16H3zM12 10v4M12 17v.5',
  roof: 'M3 12l9-8 9 8M6 10v10h12V10',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  flag: 'M6 21V4h12l-3 4 3 4H6',
  document: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6',
  book: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  flash: 'M13 2L4 14h7l-1 8 9-12h-7z',
  bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4',
  bearing: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  tire: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 9a3 3 0 100 6 3 3 0 000-6z',
  battery: 'M4 8h14v10H4zM18 11h3v4h-3M9 10v6M6.5 13h5',
  propane: 'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  star: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  checklist: 'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M12 6h8M12 12h8M12 18h8',
  chart: 'M5 20v-8M12 20V4M19 20v-5',
  rig: 'M3 16V10a4 4 0 014-4h9a5 5 0 015 5v5zM8 20a2 2 0 100-4 2 2 0 000 4z',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  note: 'M5 4h14v16H5zM9 9h6M9 13h6',
  share: 'M12 3v12M7 8l5-5 5 5M5 14v6h14v-6',
  download: 'M12 4v11M7 10l5 5 5-5M5 19h14',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  water: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z',
  snow: 'M12 3v18M4 7.5l16 9M20 7.5l-16 9',
} as const;

export type IconName = keyof typeof paths;
export const iconNames = Object.keys(paths) as IconName[];

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
};

export function Icon({ name, size = 24, color = colors.ink, strokeWidth = 2 }: Props) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={paths[name]} />
    </Svg>
  );
}
