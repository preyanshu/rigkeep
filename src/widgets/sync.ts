import { Platform } from 'react-native';
import { todayISO } from '@/engine/dates';
import type { EvaluateInput } from '@/engine/evaluate';
import { widgetTimeline, type WidgetProps } from './snapshot';

type Widget = {
  updateTimeline: (entries: { date: Date; props: WidgetProps }[]) => void;
  reload: () => void;
};

/**
 * The widgets, or none where they can't run (Android, Expo Go: their native
 * module is missing there and loading it throws).
 */
const widgets: Widget[] = (() => {
  if (Platform.OS !== 'ios') return [];
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    return [
      require('./RigHealthWidget').default as Widget,
      require('./NextJobWidget').default as Widget,
      require('./RigLockWidget').default as Widget,
    ];
    /* eslint-enable @typescript-eslint/no-require-imports */
  } catch {
    return [];
  }
})();

/** Local midnight of an ISO day. */
const midnight = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};

/**
 * Widgets can't read SQLite: after every change, push a fresh snapshot and
 * 14 days of entries so day rollovers happen without the app.
 */
export function syncWidgets(input: EvaluateInput | null): void {
  if (widgets.length === 0) return;
  const now = new Date();
  const entries = widgetTimeline(input, todayISO(now)).map((e, i) => ({
    // The first entry shows right away; the rest switch at each local midnight.
    date: i === 0 ? now : midnight(e.date),
    props: e.props,
  }));
  for (const w of widgets) {
    try {
      w.updateTimeline(entries);
      w.reload();
    } catch {
      // A widget that isn't installed yet can't be updated; nothing to do.
    }
  }
}
