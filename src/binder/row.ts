import type { TagTone } from '@/components/Chip';
import type { ISODate } from '@/engine/dates';
import { monthYear } from '@/format';
import { strings } from '@/strings';
import { nextRenewal, renewalsDue } from './binder';
import type { BinderData } from './repo';

const t = strings.binder;

/** The My rig row: the next renewal, tagged when one is due soon or has lapsed. */
export function binderRow(b: BinderData | null, today: ISODate): { detail: string; tag: { label: string; tone: TagTone } | null } {
  if (!b) return { detail: t.rowEmpty, tag: null };
  const count = b.docs.length + b.appliances.length + (b.ids.vin ? 1 : 0);
  const due = renewalsDue(b.docs, today)[0];
  if (due) {
    return {
      detail: due.expired ? t.rowLapsed(due.title) : t.rowNext(due.title, monthYear(due.expiresOn as string)),
      tag: { label: t.tagRenew, tone: due.expired ? 'critical' : 'seasonal' },
    };
  }
  const next = nextRenewal(b.docs, today);
  if (next?.expiresOn) return { detail: t.rowNext(next.title, monthYear(next.expiresOn)), tag: null };
  return { detail: count ? t.rowCount(count) : t.rowEmpty, tag: null };
}
