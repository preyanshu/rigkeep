import { useCallback, useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import type { EvaluatedTask } from '@/engine/evaluate';
import type { ComponentKind } from '@/engine/types';
import type { LogResult } from '@/state/rig';
import { LogSheet } from './LogSheet';
import { PartDateSheet } from './PartDateSheet';

/** Success haptic, then the Job logged screen for this result. */
export function showJobLogged(r: LogResult) {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  router.push({
    pathname: '/job-logged',
    params: {
      logId: r.logId,
      templateId: r.templateId,
      from: String(r.before),
      to: String(r.after),
      nextDate: r.next?.date ?? '',
      nextMiles: r.next?.miles != null ? String(r.next.miles) : '',
      inactive: r.next?.inactive ? '1' : '',
    },
  });
}

/**
 * Acting on a job: log it (Log sheet, then Job logged), or, if it is only
 * waiting for a date, ask for that date. Render `sheets` once per screen.
 */
export function useJobActions(): { act: (task: EvaluatedTask) => void; sheets: ReactNode } {
  const [logging, setLogging] = useState<EvaluatedTask | null>(null);
  const [asking, setAsking] = useState<ComponentKind | null>(null);

  const act = useCallback(
    (task: EvaluatedTask) =>
      task.due.awaitingDate && task.due.needsAnswer ? setAsking(task.due.needsAnswer) : setLogging(task),
    [],
  );

  const onSaved = (r: LogResult) => {
    setLogging(null);
    showJobLogged(r);
  };

  const sheets = (
    <>
      <LogSheet task={logging} onClose={() => setLogging(null)} onSaved={onSaved} />
      <PartDateSheet part={asking} onClose={() => setAsking(null)} />
    </>
  );
  return { act, sheets };
}
