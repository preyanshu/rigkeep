import { useEffect } from 'react';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { showJobLogged } from '@/components/useJobActions';
import { getDatabase } from '@/db/database';
import { getSetting } from '@/db/repo';
import { todayISO } from '@/engine/dates';
import { ONBOARDING_DONE_KEY } from '@/onboarding/saveRig';
import { useRig } from '@/state/rig';
import type { NotifyData } from './plan';
import { registerCategories, snoozeJobs } from './scheduler';

/** Banners also show while the app is open. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function handle(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as NotifyData | undefined;
  const action = response.actionIdentifier;
  const db = await getDatabase();
  // Nothing to act on before setup is finished.
  if (!data || !(await getSetting(db, ONBOARDING_DONE_KEY))) return;
  const rig = useRig.getState();

  switch (data.kind) {
    case 'jobs': {
      const ids = data.instanceIds;
      if (action === 'snooze') {
        await snoozeJobs(db, ids);
        await rig.load();
        return;
      }
      if (action === 'done' && ids.length > 0) {
        const evaluation = await rig.load();
        const task = evaluation?.tasks.find((t) => t.instance.id === ids[0]);
        if (task && ids.length === 1) {
          // One job: log it now, exactly as tapping Mark done would.
          showJobLogged(await rig.logDone({ instanceId: task.instance.id, date: todayISO(), miles: null }));
          return;
        }
        // Several jobs: open the Log sheet for the first so nothing is logged by mistake.
        router.navigate({ pathname: '/home', params: { log: ids[0] } });
        return;
      }
      router.navigate('/home');
      return;
    }
    case 'trip':
      if (action !== 'skip') router.navigate('/pretrip');
      return;
    case 'tire':
      router.navigate('/rig');
      return;
    case 'trial':
      router.navigate('/home');
      return;
    case 'backup':
      router.navigate('/backup');
      return;
    case 'warranty':
      router.navigate('/warranty');
      return;
    case 'binder':
      router.navigate('/binder');
      return;
    case 'generator':
      router.navigate('/rig');
  }
}

/** Registers action buttons and acts on taps, including the one that launched the app. */
export function useNotificationResponses(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    registerCategories().catch(() => undefined);
    const launch = Notifications.getLastNotificationResponse();
    if (launch) {
      Notifications.clearLastNotificationResponse();
      handle(launch).catch(() => undefined);
    }
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      Notifications.clearLastNotificationResponse();
      handle(r).catch(() => undefined);
    });
    return () => sub.remove();
  }, [ready]);
}
