import * as Notifications from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getBackupStatus } from '@/backup/backup';
import { getNotificationPrefs, getSetting, setSetting } from '@/db/repo';
import { addDays, diffDays, todayISO, type ISODate } from '@/engine/dates';
import type { EvaluateInput } from '@/engine/evaluate';
import { strings } from '@/strings';
import { currentTrialEnd, isProNow } from '@/state/pro';
import { loadWarranty } from '@/warranty/repo';
import { listDocs } from '@/binder/repo';
import { getGenerator } from '@/rig/repo';
import { planNotifications } from './plan';

const SNOOZE_KEY = 'notify.snooze';
const a = strings.notify.actions;

/** Action buttons per category: Done / Snooze 1 day / Open, and the trip prompt's pair. */
export async function registerCategories(): Promise<void> {
  // Actions open the app: without a background task, a killed app can't act on its own.
  await Notifications.setNotificationCategoryAsync('jobs', [
    { identifier: 'done', buttonTitle: a.done, options: { opensAppToForeground: true } },
    { identifier: 'snooze', buttonTitle: a.snooze, options: { opensAppToForeground: true } },
    { identifier: 'open', buttonTitle: a.open, options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync('trip', [
    { identifier: 'start', buttonTitle: a.startCheck, options: { opensAppToForeground: true } },
    { identifier: 'skip', buttonTitle: a.notThisTime, options: { opensAppToForeground: false, isDestructive: false } },
  ]);
  await Notifications.setNotificationCategoryAsync('tire', [
    { identifier: 'open', buttonTitle: a.open, options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync('trial', [
    { identifier: 'open', buttonTitle: a.open, options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync('generator', [
    { identifier: 'open', buttonTitle: a.open, options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync('binder', [
    { identifier: 'open', buttonTitle: a.open, options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync('warranty', [
    { identifier: 'open', buttonTitle: a.open, options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync('backup', [
    { identifier: 'open', buttonTitle: a.open, options: { opensAppToForeground: true } },
  ]);
}

async function readSnoozes(db: SQLiteDatabase, today: ISODate): Promise<Record<string, ISODate>> {
  const raw = await getSetting(db, SNOOZE_KEY);
  const all = raw ? (JSON.parse(raw) as Record<string, ISODate>) : {};
  // Drop snoozes that have ended.
  return Object.fromEntries(Object.entries(all).filter(([, until]) => diffDays(today, until) > 0));
}

/** Snooze these jobs for one day (they come back in tomorrow's summary). */
export async function snoozeJobs(db: SQLiteDatabase, instanceIds: readonly string[]): Promise<void> {
  const today = todayISO();
  const current = await readSnoozes(db, today);
  for (const id of instanceIds) current[id] = addDays(today, 1);
  await setSetting(db, SNOOZE_KEY, JSON.stringify(current));
}

let chain: Promise<void> = Promise.resolve();

/**
 * Cancels everything this app scheduled and schedules the current plan, so
 * there are never duplicates. Runs after every change; calls are serialized.
 */
export function syncNotifications(db: SQLiteDatabase, input: EvaluateInput | null): Promise<void> {
  chain = chain
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      const prefs = await getNotificationPrefs(db);
      if (!input || !prefs.enabled || prefs.permission !== 'granted') return;
      const now = new Date();
      const today = todayISO(now);
      const plan = planNotifications({
        input: { ...input, today },
        prefs,
        snoozed: await readSnoozes(db, today),
        today,
        nowMinutes: now.getHours() * 60 + now.getMinutes(),
        mileageReminders: isProNow(),
        trialEndsOn: currentTrialEnd(),
        backupDueOn: (await getBackupStatus(db).catch(() => null))?.dueOn ?? null,
        warranty: await loadWarranty(db, input.rig.id).catch(() => null),
        docs: await listDocs(db, input.rig.id).catch(() => null),
        generator: await getGenerator(db, input.rig.id).catch(() => null),
      });
      for (const p of plan) {
        const [y, m, d] = p.date.split('-').map(Number) as [number, number, number];
        await Notifications.scheduleNotificationAsync({
          identifier: p.id,
          content: { title: p.title, body: p.body, data: p.data, categoryIdentifier: p.category, sound: 'default' },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(y, m - 1, d, p.hour, p.minute) },
        });
      }
    })
    .catch(() => undefined);
  return chain;
}
