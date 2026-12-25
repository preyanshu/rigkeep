/**
 * RigKeep design tokens. Values come from PROMPT.md and design/source/*.html.
 */

export const colors = {
  pine: '#0E3B32',
  sun: '#FFB938',
  coral: '#F4623A',
  paper: '#F3F6F2',
  ink: '#10251F',
  muted: '#51625B',
  line: '#DCE4DD',
  cream: '#FFF6E2',
  white: '#FFFFFF',

  /** Secondary greens seen across the screens. */
  pineDeep: '#0F5A49',
  hairline: '#B9C6BE',
  chipIdle: '#EAF0EB',
  closeFill: '#E3EAE4',
  /** Unchecked outlines and chevrons: 3:1 against white (WCAG non-text contrast). */
  checkIdle: '#7D8F87',
  disabledFill: '#DCE4DD',
  scrim: 'rgba(6,32,33,0.62)',
  trackTrough: 'rgba(16,37,31,0.18)',
} as const;

export type Tier = 'critical' | 'seasonal' | 'routine';

/** Tag / icon-bubble pairs: background and foreground. Text always accompanies color. */
export const tierColors: Record<Tier, { bg: string; fg: string }> = {
  critical: { bg: '#FFE1D6', fg: '#9A2E10' },
  seasonal: { bg: '#FFEBC2', fg: '#6E4600' },
  routine: { bg: '#DDEFE6', fg: '#0F5240' },
};

export type TimeOfDay = 'dawn' | 'day' | 'gold' | 'dusk' | 'night';

/** Every layer color of the landscape, per time of day (flat, no gradients). */
export type ScenePalette = {
  skyUpper: string;
  skyLower: string;
  sun: string;
  mountain: string;
  mountainShade: string;
  hill: string;
  pine: string;
  ground: string;
  road: string;
};

export const scenePalettes: Record<TimeOfDay, ScenePalette> = {
  dawn: {
    skyUpper: '#FFE6C9',
    skyLower: '#FFD3A6',
    sun: '#F4623A',
    mountain: '#EBA583',
    mountainShade: '#D98A6A',
    hill: '#7FA08A',
    pine: '#2C6B58',
    ground: '#0E4539',
    road: '#0A332B',
  },
  day: {
    skyUpper: '#D3ECE9',
    skyLower: '#BCE0DC',
    sun: '#FFC247',
    mountain: '#93C4BA',
    mountainShade: '#76AEA3',
    hill: '#4F9683',
    pine: '#1F6B57',
    ground: '#0E4539',
    road: '#0A332B',
  },
  gold: {
    skyUpper: '#FFDD98',
    skyLower: '#FFCB6B',
    sun: '#F4623A',
    mountain: '#E59F5C',
    mountainShade: '#CE8343',
    hill: '#8A9350',
    pine: '#2F6B4A',
    ground: '#12443A',
    road: '#0B322B',
  },
  dusk: {
    skyUpper: '#FAAE80',
    skyLower: '#F48F5E',
    sun: '#FFDB7A',
    mountain: '#C5604A',
    mountainShade: '#A84A3C',
    hill: '#763F49',
    pine: '#2C4049',
    ground: '#122C32',
    road: '#0A1F24',
  },
  night: {
    skyUpper: '#0D2C36',
    skyLower: '#123A45',
    sun: '#FBE7B0',
    mountain: '#1E5159',
    mountainShade: '#17434B',
    hill: '#12403F',
    pine: '#0A2F2F',
    ground: '#062021',
    road: '#031516',
  },
};

export const radii = {
  pill: 999,
  card: 24,
  selectCard: 22,
  sheet: 36,
  chip: 22,
} as const;

export const spacing = {
  gutter: 24,
  gutterTight: 16,
} as const;

/** Minimum touch target edge. */
export const touch = 44;

export const shadows = {
  card: '0px 10px 30px rgba(16,37,31,0.10)',
  selectCard: '0px 6px 18px rgba(16,37,31,0.08)',
  glass: '0px 8px 24px rgba(16,37,31,0.14)',
} as const;

/** Translucent fills used when Liquid Glass is unavailable. */
export const glassFallback = {
  light: {
    fill: 'rgba(255,255,255,0.55)',
    fillStrong: 'rgba(255,255,255,0.72)',
    hairline: 'rgba(255,255,255,0.7)',
    solid: '#F7FAF7',
    tint: 'rgba(255,255,255,0.35)',
  },
  dark: {
    fill: 'rgba(8,30,32,0.46)',
    fillStrong: 'rgba(8,30,32,0.62)',
    hairline: 'rgba(255,255,255,0.22)',
    solid: '#0B2A2B',
    tint: 'rgba(8,30,32,0.5)',
  },
} as const;
