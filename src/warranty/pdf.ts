import type { ISODate } from '@/engine/dates';
import type { Rig } from '@/engine/types';
import { fullDate } from '@/format';
import { strings } from '@/strings';
import { isOpen, sortIssues, type Coverage, type Issue, type Purchase } from './warranty';

const t = strings.warranty;
const p = t.pdf;

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Photo data URIs may only be images; anything else is dropped. */
const safeImage = (uri: string | undefined) => (uri && /^data:image\/(jpeg|jpg|png|heic|webp);base64,[A-Za-z0-9+/=]+$/.test(uri) ? uri : null);

/**
 * The issue list a dealer needs for a warranty claim: the rig, purchase,
 * coverage, and each open issue with its dates, claim number and photos.
 */
export function warrantyIssuesHtml(args: {
  rig: Rig;
  purchase: Purchase;
  coverages: readonly Coverage[];
  issues: readonly Issue[];
  /** Stored photo path to a data: URI. */
  photos: Readonly<Record<string, string>>;
  today: ISODate;
}): string {
  const { rig, purchase, coverages, issues, photos, today } = args;
  const sorted = sortIssues(issues);
  const open = sorted.filter(isOpen);
  const closed = sorted.filter((i) => !isOpen(i));
  const coverageName = (id: string | null) => coverages.find((c) => c.id === id)?.title ?? null;

  const meta = [
    p.rigLine(strings.pdf.types[rig.type] ?? rig.type, rig.modelYear),
    purchase.purchasedOn ? p.purchased(fullDate(purchase.purchasedOn)) : null,
    purchase.dealerName ? p.dealer(purchase.dealerName) : null,
  ]
    .filter((x): x is string => x != null)
    .map((x) => `<p class="muted">${escape(x)}</p>`)
    .join('\n  ');

  const coverageRows = coverages
    .map(
      (c) =>
        `<tr><td>${escape(c.title)}</td><td>${c.provider ? escape(c.provider) : ''}</td><td>${escape(fullDate(c.startsOn))}</td><td>${escape(fullDate(c.endsOn))}</td></tr>`,
    )
    .join('\n');

  const issueBlock = (i: Issue, n: number) => {
    const facts = [
      [p.found, fullDate(i.foundOn)],
      [p.reported, i.reportedOn ? fullDate(i.reportedOn) : null],
      [p.claim, i.claimNumber],
      [p.status, t.issues.statuses[i.status]],
      [p.covered, coverageName(i.warrantyId)],
    ]
      .filter((f): f is [string, string] => f[1] != null)
      .map(([k, v]) => `<span><b>${escape(k)}:</b> ${escape(v)}</span>`)
      .join('');
    const imgs = i.photos
      .map((path) => safeImage(photos[path]))
      .filter((x): x is string => x != null)
      .map((src) => `<img src="${src}" />`)
      .join('');
    return `<section class="issue">
  <h3>${n}. ${escape(i.title)}</h3>
  <div class="facts">${facts}</div>
  ${i.note ? `<p>${escape(i.note)}</p>` : ''}
  ${imgs ? `<div class="photos">${imgs}</div>` : ''}
</section>`;
  };

  const closedRows = closed
    .map(
      (i) =>
        `<tr><td>${escape(i.title)}</td><td>${escape(fullDate(i.foundOn))}</td><td>${escape(t.issues.statuses[i.status])}</td><td>${i.resolvedOn ? escape(fullDate(i.resolvedOn)) : ''}</td><td>${i.claimNumber ? escape(i.claimNumber) : ''}</td></tr>`,
    )
    .join('\n');

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #10251F; margin: 32px; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  h2 { font-size: 18px; margin: 24px 0 8px; }
  h3 { font-size: 15px; margin: 0 0 6px; }
  .muted { color: #51625B; font-size: 12px; margin: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { text-align: left; border-bottom: 2px solid #0E3B32; padding: 6px 4px; }
  td { border-bottom: 1px solid #DCE4DD; padding: 6px 4px; vertical-align: top; }
  .issue { border: 1px solid #DCE4DD; border-radius: 10px; padding: 12px; margin-bottom: 12px; page-break-inside: avoid; }
  .facts { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12px; }
  .issue p { font-size: 12px; margin: 8px 0 0; }
  .photos { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  .photos img { width: 160px; height: 120px; object-fit: cover; border-radius: 6px; }
  footer { margin-top: 28px; }
</style></head>
<body>
  <h1>${escape(p.title)}</h1>
  <h2 style="margin-top:0">${escape(rig.name)}</h2>
  ${meta}
  ${coverages.length ? `<h2>${escape(p.coverageTitle)}</h2>\n  <table><tbody>\n${coverageRows}\n  </tbody></table>` : ''}
  <h2>${escape(p.issuesTitle)}</h2>
  ${open.length ? open.map((i, n) => issueBlock(i, n + 1)).join('\n') : `<p class="muted">${escape(p.none)}</p>`}
  ${closed.length ? `<h2>${escape(p.closedTitle)}</h2>\n  <table><tbody>\n${closedRows}\n  </tbody></table>` : ''}
  <footer><p class="muted">${escape(p.generated(fullDate(today)))}</p></footer>
</body></html>`;
}
