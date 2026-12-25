import type { TextStyle } from 'react-native';

/** Font asset map handed to expo-font. Keys are the family names used in styles. */
export const fontAssets = {
  'Bricolage-Bold': require('../../assets/fonts/BricolageGrotesque_700Bold.ttf'),
  'Bricolage-ExtraBold': require('../../assets/fonts/BricolageGrotesque_800ExtraBold.ttf'),
  'Instrument-Regular': require('../../assets/fonts/InstrumentSans_400Regular.ttf'),
  'Instrument-Medium': require('../../assets/fonts/InstrumentSans_500Medium.ttf'),
  'Instrument-SemiBold': require('../../assets/fonts/InstrumentSans_600SemiBold.ttf'),
  'Instrument-Bold': require('../../assets/fonts/InstrumentSans_700Bold.ttf'),
} as const;

export const fonts = {
  headingBold: 'Bricolage-Bold',
  headingHeavy: 'Bricolage-ExtraBold',
  regular: 'Instrument-Regular',
  medium: 'Instrument-Medium',
  semibold: 'Instrument-SemiBold',
  bold: 'Instrument-Bold',
} as const;

/**
 * Dynamic Type caps: text still grows with the user's setting, but stops
 * where a fixed shape would clip it.
 */
export const fontScale = { control: 1.4, tag: 1.3, tab: 1.2, display: 1.2 } as const;

/** CSS em letter-spacing converted to points. */
const em = (size: number, value: number) => size * value;

export const type = {
  display: {
    fontFamily: fonts.headingHeavy,
    fontSize: 72,
    lineHeight: 72,
    letterSpacing: em(72, -0.045),
  },
  h1: {
    fontFamily: fonts.headingHeavy,
    fontSize: 34,
    lineHeight: 35.4,
    letterSpacing: em(34, -0.025),
  },
  gaugeValue: {
    fontFamily: fonts.headingHeavy,
    fontSize: 58,
    lineHeight: 58,
    letterSpacing: em(58, -0.045),
  },
  stat: {
    fontFamily: fonts.headingHeavy,
    fontSize: 32,
    lineHeight: 32,
    letterSpacing: em(32, -0.03),
  },
  title: {
    fontFamily: fonts.headingBold,
    fontSize: 20,
    lineHeight: 23,
    letterSpacing: em(20, -0.01),
  },
  section: {
    fontFamily: fonts.headingBold,
    fontSize: 18,
    lineHeight: 21,
    letterSpacing: em(18, -0.01),
  },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21.3 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 18 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 18.75 },
  labelLarge: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 17.5 },
  captionStrong: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 17.5 },
  button: { fontFamily: fonts.bold, fontSize: 17 },
  link: { fontFamily: fonts.semibold, fontSize: 15 },
  chip: { fontFamily: fonts.semibold, fontSize: 14 },
  tag: { fontFamily: fonts.bold, fontSize: 12 },
  tab: { fontFamily: fonts.bold, fontSize: 11 },
} satisfies Record<string, TextStyle>;
