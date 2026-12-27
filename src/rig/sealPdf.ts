import type { ISODate } from '@/engine/dates';
import type { Rig } from '@/engine/types';
import { fullDate } from '@/format';
import { strings } from '@/strings';
import { sortChecks, sealSummary, type SealCheck } from './seals';

const t = strings.seals;

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const safeImage = (uri: string | undefined) => (uri && /^data:image\/(jpeg|jpg|png|heic|webp);base64,[A-Za-z0-9+/=]+$/.test(uri) ? uri : null);

/** Dated seal checks with a photo of each area: proof of regular seal care. */
export function sealRecordHtml(rig: Rig, checks: readonly SealCheck[], photos: Readonly<Record<string, string>>, today: ISODate): string {
  const blocks = sortChecks(checks)
    .map((c) => {
      const s = sealSummary(c);
      const cells = c.areas
        .map((a) => {
          const img = a.photo ? safeImage(photos[a.photo]) : null;
          return `<div class="area"><div class="pic">${img ? `<img src="${img}" />` : ''}</div><b>${escape(t.areas[a.area].title)}</b><span class="${a.state}">${escape(t.states[a.state])}</span></div>`;
        })
        .join('');
      return `<section><h3>${escape(fullDate(c.checkedOn))}</h3><p class="muted">${escape(t.summary(s.ok, s.fix, s.photos))}</p>${c.note ? `<p>${escape(c.note)}</p>` : ''}<div class="grid">${cells}</div></section>`;
    })
    .join('\n');

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #10251F; margin: 32px; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  h2 { font-size: 18px; margin: 0 0 4px; }
  h3 { font-size: 15px; margin: 0 0 2px; }
  .muted { color: #51625B; font-size: 12px; margin: 0; }
  section { border: 1px solid #DCE4DD; border-radius: 10px; padding: 12px; margin-top: 14px; page-break-inside: avoid; }
  section p { font-size: 12px; margin: 4px 0 0; }
  .grid { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
  .area { width: 150px; font-size: 11px; display: flex; flex-direction: column; gap: 2px; }
  .pic { width: 150px; height: 110px; background: #EEF2EE; border-radius: 6px; overflow: hidden; }
  .pic img { width: 150px; height: 110px; object-fit: cover; }
  .ok { color: #0F5240; } .fix { color: #9A2E10; font-weight: 600; } .skipped { color: #51625B; }
  footer { margin-top: 24px; }
</style></head>
<body>
  <h1>${escape(t.pdf.title)}</h1>
  <h2>${escape(rig.name)}</h2>
  <p class="muted">${escape(t.pdf.count(checks.length))}</p>
  ${blocks}
  <footer><p class="muted">${escape(t.pdf.generated(fullDate(today)))}</p></footer>
</body></html>`;
}
