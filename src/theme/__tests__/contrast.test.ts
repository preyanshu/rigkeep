import { colors, glassFallback, scenePalettes, tierColors } from '../tokens';

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** AA: 4.5 for body text, 3 for large text (24 pt, or 18.66 pt bold). */
const NORMAL = 4.5;
const LARGE = 3;
/** Non-text: control outlines and icons that carry meaning. */
const UI = 3;

type Pair = [label: string, fg: string, bg: string, min: number];

const pairs: Pair[] = [
  ['ink on paper', colors.ink, colors.paper, NORMAL],
  ['muted on paper', colors.muted, colors.paper, NORMAL],
  ['muted on white card', colors.muted, colors.white, NORMAL],
  ['ink on sun button', colors.ink, colors.sun, NORMAL],
  ['white on pine button', colors.white, colors.pine, NORMAL],
  ['ink on muted button', colors.ink, colors.disabledFill, NORMAL],
  ['cream on pine', colors.cream, colors.pine, NORMAL],
  ['sun on pine (Pro tag, Next job widget)', colors.sun, colors.pine, NORMAL],
  ['critical tag', tierColors.critical.fg, tierColors.critical.bg, NORMAL],
  ['seasonal tag', tierColors.seasonal.fg, tierColors.seasonal.bg, NORMAL],
  ['routine tag', tierColors.routine.fg, tierColors.routine.bg, NORMAL],
  ['neutral tag', colors.muted, colors.closeFill, NORMAL],
  ['late text on white', tierColors.critical.fg, colors.white, NORMAL],
  ['late text on paper', tierColors.critical.fg, colors.paper, NORMAL],
  ['status words on white (soon)', tierColors.seasonal.fg, colors.white, NORMAL],
  ['pine-deep text on white', colors.pineDeep, colors.white, NORMAL],
  ['placeholder text on white', colors.muted, colors.white, NORMAL],
  ['unchecked checkbox outline on white', colors.checkIdle, colors.white, UI],
  ['unchecked checkbox outline on paper', colors.checkIdle, colors.paper, UI],
  ['ink on glass fallback (light)', colors.ink, '#F7FAF7', NORMAL],
  ['white on glass fallback (dark)', colors.white, glassFallback.dark.solid, NORMAL],
  ['paywall soft text on night', '#C9DAD6', '#062021', NORMAL],
  ['cream on night sky', colors.cream, scenePalettes.night.skyUpper, NORMAL],
  ['cream on night ground', colors.cream, scenePalettes.night.ground, NORMAL],
  ['scan hint on camera dark', '#D5DEDA', '#161D1A', NORMAL],
  // Headlines sit on the sky bands: large text.
  ['ink headline on dawn sky', colors.ink, scenePalettes.dawn.skyUpper, LARGE],
  ['ink headline on day sky', colors.ink, scenePalettes.day.skyUpper, LARGE],
  ['ink headline on gold sky', colors.ink, scenePalettes.gold.skyUpper, LARGE],
  ['ink headline on dusk sky', colors.ink, scenePalettes.dusk.skyUpper, LARGE],
  // Body text also sits on sky bands (subtitles, Pre-trip count line).
  ['ink body on dawn sky', colors.ink, scenePalettes.dawn.skyUpper, NORMAL],
  ['ink body on day sky', colors.ink, scenePalettes.day.skyUpper, NORMAL],
  ['ink body on gold sky', colors.ink, scenePalettes.gold.skyUpper, NORMAL],
  ['ink body on dusk sky', colors.ink, scenePalettes.dusk.skyUpper, NORMAL],
];

describe('WCAG AA contrast', () => {
  it.each(pairs)('%s', (_label, fg, bg, min) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min);
  });
});
