/**
 * Landscape geometry, reverse-engineered from design/source. Every screen uses
 * the same 390-wide tile; only the ground line (G) and a vertical scale (k)
 * change. Mountains and hills scale vertically by k around G; pines scale
 * uniformly by max(k, MIN_TREE_SCALE).
 */

export const TILE = 390;
const MIN_TREE_SCALE = 0.368;

const fmt = (n: number) => Number(n.toFixed(1));

/** Mountains at k = 1: [left, peakX, right, rise], plus shade facet offsets. */
const MOUNTAINS = [
  { l: -15, p: 60, r: 135, rise: 228, shade: [69, 52, 125, 66, 160] },
  { l: 70, p: 165, r: 260, rise: 314, shade: [176, 156, 172, 173, 219] },
  { l: 205, p: 275, r: 345, rise: 200, shade: [283, 268, 110, 281, 140] },
  { l: 300, p: 345, r: 390, rise: 142, shade: [350, 340, 78, 349, 100] },
] as const;

export function mountainPaths(G: number, k: number) {
  return MOUNTAINS.map((m) => {
    const peak = G - Math.round(m.rise * k);
    const [bx, x1, h1, x2, h2] = m.shade;
    return {
      body: `M${m.l} ${G}L${m.p} ${peak}L${m.r} ${G}Z`,
      shade: `M${m.p} ${peak}L${m.r} ${G}H${bx}L${x1} ${G - Math.round(h1 * k)}L${x2} ${G - Math.round(h2 * k)}Z`,
    };
  });
}

/** Far hill: y offsets from G at k = 1. */
export function farHillPath(G: number, k: number) {
  const y = (o: number) => fmt(G - o * k);
  return `M0 ${y(80)}C60 ${y(152)} 110 ${y(137)} 170 ${y(84)}S300 ${y(38)} 330 ${y(57)}S380 ${y(72)} 390 ${y(80)}V${G + 2}H0Z`;
}

export function nearHillPath(G: number, k: number) {
  const y = (o: number) => fmt(G - o * k);
  return `M0 ${y(30)}C70 ${y(8)} 120 ${y(57)} 200 ${y(46)}S330 ${y(4)} 390 ${y(30)}V${G + 2}H0Z`;
}

/** Pines at k = 1: center x and height. */
const PINES = [
  { cx: 24, h: 117.8 },
  { cx: 48, h: 83.6 },
  { cx: 212, h: 102.6 },
  { cx: 236, h: 136.8 },
  { cx: 258, h: 87.4 },
  { cx: 362, h: 106.4 },
] as const;

export function pinePath(cx: number, base: number, h: number) {
  const top = base - h;
  const t1 = base - 0.5 * h;
  const t2 = base - 0.12 * h;
  const w1 = 0.26 * h;
  const wi = 0.126 * h;
  const w2 = 0.42 * h;
  return (
    `M${fmt(cx)} ${fmt(top)}L${fmt(cx + w1)} ${fmt(t1)}H${fmt(cx + wi)}` +
    `L${fmt(cx + w2)} ${fmt(t2)}H${cx + 3}V${fmt(base + 2)}H${cx - 3}V${fmt(t2)}` +
    `H${fmt(cx - w2)}L${fmt(cx - wi)} ${fmt(t1)}H${fmt(cx - w1)}Z`
  );
}

export function pinePaths(G: number, k: number) {
  const t = Math.max(k, MIN_TREE_SCALE);
  const base = G - 11.4 * k;
  return PINES.map((p) => pinePath(p.cx, base, p.h * t));
}

/** Night sky: 22 stars laid out by the design's stepping formula. */
export function stars(maxY: number) {
  return Array.from({ length: 22 }, (_, i) => ({
    cx: (31 + 83 * i) % TILE,
    cy: (18 + 47 * i) % 417,
    r: [1, 1.5, 2][i % 3] as number,
    delaySlot: ((7 * i) % 25) + 1,
  })).filter((s) => s.cy < maxY);
}

/** Road bands relative to the ground line. */
export const road = {
  top: (G: number) => G + 12,
  height: 30,
  dashY: (G: number) => G + 27,
  dash: 24,
  gap: 20,
  period: 44,
};
