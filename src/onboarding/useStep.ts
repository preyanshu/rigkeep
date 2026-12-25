import { useEffect } from 'react';
import type { OnboardingRoute } from './steps';
import { useOnboarding } from './store';

/** Records the current setup screen so a reopened app resumes here. */
export function useStep(route: OnboardingRoute, enabled = true) {
  const update = useOnboarding((s) => s.update);
  useEffect(() => {
    if (enabled) update({ route });
  }, [enabled, route, update]);
}
