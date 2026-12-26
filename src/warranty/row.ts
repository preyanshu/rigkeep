import type { TagTone } from '@/components/Chip';
import type { ISODate } from '@/engine/dates';
import { monthYear } from '@/format';
import { strings } from '@/strings';
import { coveredUntil, isOpen, warrantyAlerts, type WarrantyInput } from './warranty';

const t = strings.warranty;

/** The My rig row: coverage end and open issues, tagged when something needs doing. */
export function warrantyRow(w: WarrantyInput | null, today: ISODate): { detail: string; tag: { label: string; tone: TagTone } | null } {
  if (!w || (w.coverages.length === 0 && w.issues.length === 0 && !w.purchase.purchasedOn)) {
    return { detail: t.rowEmpty, tag: null };
  }
  const until = coveredUntil(w.coverages, today);
  const coverage = until ? t.rowCovered(monthYear(until)) : w.coverages.length > 0 ? t.rowEnded : null;
  const open = w.issues.filter(isOpen).length;
  const issues = open > 0 ? t.rowOpen(open) : null;
  const detail = coverage && issues ? t.rowJoin(coverage, issues) : (coverage ?? issues ?? t.rowEmpty);
  const urgent = warrantyAlerts(w, today).some((a) => a.kind !== 'ending' || a.daysLeft <= 14);
  return { detail, tag: urgent ? { label: t.tagAction, tone: 'critical' } : null };
}

/** "12 days", "8 months", "2 years 3 months". */
export function timeLeft(days: number): string {
  const d = Math.max(0, days);
  if (d < 60) return `${d} ${d === 1 ? 'day' : 'days'}`;
  const months = Math.floor(d / 30.44);
  if (months < 24) return `${months} months`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} years ${m} ${m === 1 ? 'month' : 'months'}` : `${y} years`;
}
