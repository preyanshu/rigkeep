import type { LogEntry } from '@/db/repo';
import type { ISODate } from '@/engine/dates';
import type { Rig } from '@/engine/types';
import { formatMiles, formatMoney, fullDate } from '@/format';
import { strings } from '@/strings';

const t = strings.pdf;

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Service history as printable HTML: every logged job, oldest first. */
export function serviceHistoryHtml(rig: Rig, logs: readonly LogEntry[], today: ISODate): string {
  const rows = [...logs].sort((a, b) => (a.doneOn < b.doneOn ? -1 : a.doneOn > b.doneOn ? 1 : 0));
  const total = rows.reduce((sum, l) => sum + (l.costCents ?? 0), 0);
  const body = rows.length
    ? rows
        .map(
          (l) => `<tr>
  <td>${escape(fullDate(l.doneOn))}</td>
  <td>${escape(l.title)}</td>
  <td class="num">${l.miles != null ? escape(formatMiles(l.miles)) : ''}</td>
  <td class="num">${l.costCents != null ? escape(formatMoney(l.costCents)) : ''}</td>
  <td>${l.note ? escape(l.note) : ''}</td>
</tr>`,
        )
        .join('\n')
    : `<tr><td colspan="5" class="empty">${escape(t.empty)}</td></tr>`;

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #10251F; margin: 32px; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  h2 { font-size: 18px; margin: 0 0 2px; }
  .muted { color: #51625B; font-size: 12px; margin: 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
  th { text-align: left; border-bottom: 2px solid #0E3B32; padding: 6px 4px; }
  td { border-bottom: 1px solid #DCE4DD; padding: 6px 4px; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; }
  .empty { color: #51625B; text-align: center; padding: 18px; }
  .total { margin-top: 12px; font-weight: 600; }
  footer { margin-top: 28px; }
</style></head>
<body>
  <h1>${escape(t.title)}</h1>
  <h2>${escape(rig.name)}</h2>
  <p class="muted">${escape(t.rigLine(t.types[rig.type] ?? rig.type, rig.modelYear, rig.miles > 0 ? formatMiles(rig.miles) : null))}</p>
  <p class="muted">${escape(t.generated(fullDate(today)))}</p>
  <table>
    <thead><tr><th>${t.cols.date}</th><th>${t.cols.job}</th><th class="num">${t.cols.miles}</th><th class="num">${t.cols.cost}</th><th>${t.cols.note}</th></tr></thead>
    <tbody>
${body}
    </tbody>
  </table>
  <p class="total">${escape(t.total(rows.length, formatMoney(total)))}</p>
  <footer><p class="muted">${escape(t.footer)}</p></footer>
</body></html>`;
}
