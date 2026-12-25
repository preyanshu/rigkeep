import { useEffect, useState } from 'react';
import { Redirect, type Href } from 'expo-router';
import { getDatabase } from '@/db/database';
import { getSetting } from '@/db/repo';
import { ONBOARDING_DONE_KEY } from '@/onboarding/saveRig';
import { ONBOARDING_ROUTES, routeHref } from '@/onboarding/steps';
import { useOnboarding } from '@/onboarding/store';

/** Entry: Home once set up; otherwise resume setup exactly where it was left. */
export default function Index() {
  const hydrate = useOnboarding((s) => s.hydrate);
  const [target, setTarget] = useState<Href | null>(null);

  useEffect(() => {
    (async () => {
      const done = await getSetting(await getDatabase(), ONBOARDING_DONE_KEY);
      if (done) return setTarget('/home');
      const draft = await hydrate();
      // Once the rig is saved, never send the owner back through the questions.
      const savedAt = ONBOARDING_ROUTES.indexOf('building');
      const route = draft.rigId && ONBOARDING_ROUTES.indexOf(draft.route) <= savedAt ? 'plan' : draft.route;
      setTarget(routeHref(route) as Href);
    })().catch(() => setTarget('/onboarding/splash'));
  }, [hydrate]);

  return target ? <Redirect href={target} /> : null;
}
