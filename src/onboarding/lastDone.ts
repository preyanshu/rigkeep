import { addDays, diffDays, toISO, year, type ISODate } from '@/engine/dates';

export type LastDoneAnswer = 'this_year' | 'before_that' | 'not_sure';

/**
 * "This year" is dated halfway between Jan 1 and today: a middle estimate,
 * neither the most nor the least favorable. "Before that" and "Not sure"
 * make the job due now.
 */
export function lastDoneFromAnswer(answer: LastDoneAnswer | undefined, today: ISODate) {
  if (answer === 'this_year') {
    const jan1 = toISO(year(today), 1, 1);
    return { doneOn: addDays(jan1, Math.floor(diffDays(jan1, today) / 2)) };
  }
  return 'due_now' as const;
}

