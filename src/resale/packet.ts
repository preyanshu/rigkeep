import type { Appliance, RigIds } from '@/binder/binder';
import type { LogEntry } from '@/db/repo';
import type { ISODate } from '@/engine/dates';
import type { StoragePeriod } from '@/engine/storage';
import type { Rig } from '@/engine/types';
import { formatMiles, formatMoney, fullDate } from '@/format';
import type { Generator } from '@/rig/generator';
import { sealRecord, sortChecks, type SealCheck } from '@/rig/seals';
import type { TireSlot } from '@/rig/tires';
import { strings } from '@/strings';
import { isOpen, type Coverage, type Issue, type Purchase } from '@/warranty/warranty';

const t = strings.resale.pdf;

export type PacketOptions = { costs: boolean; notes: boolean; photos: boolean; openIssues: boolean; plate: boolean };
export const DEFAULT_OPTIONS: PacketOptions = { costs: true, notes: false, photos: true, openIssues: false, plate: false };

export type PacketData = {
  rig: Rig;
  ids: RigIds;
  purchase: Purchase;
  health: number;
  tripReady: boolean;
  logs: readonly LogEntry[];
  tires: readonly { label: string; slot: TireSlot }[];
  seals: readonly SealCheck[];
  appliances: readonly Appliance[];
  coverages: readonly Coverage[];
  issues: readonly Issue[];
  generator: Generator | null;
  storage: readonly StoragePeriod[];
  /** Stored photo path to a data: URI (only what the packet shows). */
  photos: Readonly<Record<string, string>>;
};

/** Jobs a buyer asks about first, in the order shown under Key dates. */
export const KEY_JOBS: readonly { id: string; title: string }[] = [
  { id: 'roof_inspection', title: 'Roof seal inspection' },
  { id: 'roof_reseal', title: 'Roof reseal' },
  { id: 'wheel_bearings', title: 'Wheel bearings' },
  { id: 'brake_inspection', title: 'Brake inspection' },
  { id: 'propane_leak_check', title: 'Propane leak check' },
  { id: 'water_heater_flush', title: 'Water heater flush' },
  { id: 'battery_test', title: 'Battery test' },
  { id: 'winterize', title: 'Winterize' },
];

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const safeImage = (uri: string | undefined) => (uri && /^data:image\/(jpeg|jpg|png|heic|webp);base64,[A-Za-z0-9+/=]+$/.test(uri) ? uri : null);

/** Latest logged date per job id. */
export function lastDoneByJob(logs: readonly LogEntry[]): Map<string, ISODate> {
  const out = new Map<string, ISODate>();
  for (const l of logs) {
    if (!l.templateId) continue;
    const prev = out.get(l.templateId);
    if (!prev || l.doneOn > prev) out.set(l.templateId, l.doneOn);
  }
  return out;
}

/** Photo paths the packet would embed: the latest seal check's. */
export function packetPhotoPaths(seals: readonly SealCheck[], options: PacketOptions): string[] {
  if (!options.photos) return [];
  const latest = sortChecks(seals)[0];
  return latest ? latest.areas.flatMap((a) => (a.photo ? [a.photo] : [])) : [];
}

/**
 * The resale packet: the owner's record of care for a buyer. Papers with
 * personal numbers (insurance, registration, roadside) are never included.
 */
export function resalePacketHtml(d: PacketData, o: PacketOptions, today: ISODate): string {
  const rows: string[] = [];
  const row = (k: string, v: string | null) => v && rows.push(`<tr><th>${escape(k)}</th><td>${escape(v)}</td></tr>`);
  row(t.vin, d.ids.vin);
  row(t.make, d.ids.make);
  row(t.model, d.ids.model);
  if (o.plate) row(t.plate, d.ids.plate);
  row(t.miles, d.rig.miles > 0 ? formatMiles(d.rig.miles) : null);
  row(t.ownedSince, d.purchase.purchasedOn ? fullDate(d.purchase.purchasedOn) : null);
  row(t.health, t.healthValue(Math.round(d.health), d.tripReady));

  const sorted = [...d.logs].sort((a, b) => (a.doneOn < b.doneOn ? -1 : a.doneOn > b.doneOn ? 1 : 0));
  const total = sorted.reduce((s, l) => s + (l.costCents ?? 0), 0);
  const first = sorted[0]?.doneOn;
  const last = lastDoneByJob(d.logs);
  const keyRows = KEY_JOBS.map(
    (j) => `<tr><td>${escape(j.title)}</td><td>${escape(last.has(j.id) ? fullDate(last.get(j.id) as string) : t.never)}</td></tr>`,
  ).join('');
  const summary = [t.jobsLogged(sorted.length), o.costs && total > 0 ? t.spent(formatMoney(total)) : null, first ? t.since(fullDate(first)) : null]
    .filter(Boolean)
    .join(' · ');

  const section = (title: string, body: string) => `<h2>${escape(title)}</h2>\n${body}`;
  const parts: string[] = [];

  parts.push(section(t.highlights, `<p class="muted">${escape(summary)}</p><table class="kv"><thead><tr><th></th><th>${escape(t.lastDone)}</th></tr></thead><tbody>${keyRows}</tbody></table>`));

  const dated = d.tires.filter((x) => x.slot.date);
  if (dated.length) {
    const body = dated
      .map(
        ({ label, slot }) =>
          `<tr><td>${escape(label)}</td><td>${escape(slot.dateCode ?? '')}</td><td>${slot.age ? escape(strings.tires.age(slot.age.years, slot.age.months)) : ''}</td></tr>`,
      )
      .join('');
    parts.push(section(t.tires, `<table><thead><tr><th>${t.tirePos}</th><th>${t.tireCode}</th><th>${t.tireAge}</th></tr></thead><tbody>${body}</tbody></table>`));
  }

  if (d.seals.length) {
    const rec = sealRecord(d.seals, today);
    const latest = sortChecks(d.seals)[0] as SealCheck;
    const imgs = o.photos
      ? latest.areas
          .map((a) => {
            const src = a.photo ? safeImage(d.photos[a.photo]) : null;
            return src ? `<figure><img src="${src}" /><figcaption>${escape(strings.seals.areas[a.area].title)} · ${escape(strings.seals.states[a.state])}</figcaption></figure>` : '';
          })
          .join('')
      : '';
    parts.push(
      section(
        t.seals,
        `<p>${escape(t.sealsCount(d.seals.length, fullDate(latest.checkedOn)))}. ${escape(rec.regular ? t.sealsRegular : t.sealsGap(rec.longestGap))}.</p>${imgs ? `<div class="photos">${imgs}</div>` : ''}`,
      ),
    );
  }

  if (d.appliances.length) {
    const body = d.appliances
      .map(
        (a) =>
          `<tr><td>${escape([a.brand, strings.binder.appliances.kinds[a.kind]].filter(Boolean).join(' '))}</td><td>${escape(a.model ?? '')}</td><td>${escape(a.serial ?? '')}</td></tr>`,
      )
      .join('');
    parts.push(section(t.appliances, `<table><thead><tr><th>${t.appliance}</th><th>${t.model}</th><th>${t.serial}</th></tr></thead><tbody>${body}</tbody></table>`));
  }

  const fixed = d.issues.filter((i) => i.status === 'fixed');
  const open = o.openIssues ? d.issues.filter(isOpen) : [];
  if (d.coverages.length || fixed.length || open.length) {
    const cov = d.coverages.map((c) => `<tr><td>${escape(c.title)}</td><td>${escape(fullDate(c.endsOn))}</td></tr>`).join('');
    const list = (items: readonly Issue[]) => `<ul>${items.map((i) => `<li>${escape(i.title)} (${escape(fullDate(i.resolvedOn ?? i.foundOn))})</li>`).join('')}</ul>`;
    parts.push(
      section(
        t.warranty,
        [
          cov ? `<table><thead><tr><th>${t.coverage}</th><th>${t.ends}</th></tr></thead><tbody>${cov}</tbody></table><p class="muted">${escape(t.warrantyNote)}</p>` : '',
          fixed.length ? `<h3>${escape(t.fixed)}</h3>${list(fixed)}` : '',
          open.length ? `<h3>${escape(t.open)}</h3>${list(open)}` : '',
        ].join(''),
      ),
    );
  }

  if (d.generator) {
    const g = d.generator;
    const lines = [
      t.generatorLine(strings.generator.kinds[g.kind], g.hours),
      g.lastOilHours != null && g.lastOilOn ? t.lastOil(g.lastOilHours, fullDate(g.lastOilOn)) : null,
    ].filter((x): x is string => x != null);
    parts.push(section(t.generator, lines.map((l) => `<p>${escape(l)}</p>`).join('')));
  }

  if (d.storage.length) parts.push(section(t.storage, `<p>${escape(t.storageLine(d.storage.length))}</p>`));

  const cols = [t.cols.date, t.cols.job, t.cols.miles, ...(o.costs ? [t.cols.cost] : []), ...(o.notes ? [t.cols.note] : [])];
  const history = sorted.length
    ? sorted
        .map((l) => {
          const cells = [
            fullDate(l.doneOn),
            l.title,
            l.miles != null ? formatMiles(l.miles) : '',
            ...(o.costs ? [l.costCents != null ? formatMoney(l.costCents) : ''] : []),
            ...(o.notes ? [l.note ?? ''] : []),
          ];
          return `<tr>${cells.map((c) => `<td>${escape(c)}</td>`).join('')}</tr>`;
        })
        .join('\n')
    : `<tr><td colspan="${cols.length}" class="muted">${escape(t.empty)}</td></tr>`;
  parts.push(section(t.history, `<table><thead><tr>${cols.map((c) => `<th>${escape(c)}</th>`).join('')}</tr></thead><tbody>${history}</tbody></table>`));

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #10251F; margin: 32px; }
  h1 { font-size: 26px; margin: 0 0 2px; }
  .sub { font-size: 16px; margin: 0 0 14px; color: #51625B; }
  h2 { font-size: 17px; margin: 26px 0 8px; border-bottom: 2px solid #0E3B32; padding-bottom: 4px; }
  h3 { font-size: 13px; margin: 12px 0 4px; }
  p, li { font-size: 12px; margin: 4px 0; }
  .muted { color: #51625B; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { text-align: left; padding: 5px 4px; border-bottom: 1px solid #DCE4DD; }
  td { border-bottom: 1px solid #DCE4DD; padding: 5px 4px; vertical-align: top; }
  table.id th { width: 34%; color: #51625B; font-weight: 500; }
  .photos { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
  figure { margin: 0; width: 160px; font-size: 10px; color: #51625B; }
  figure img { width: 160px; height: 120px; object-fit: cover; border-radius: 6px; display: block; margin-bottom: 2px; }
  footer { margin-top: 28px; }
</style></head>
<body>
  <h1>${escape(d.rig.name)}</h1>
  <p class="sub">${escape(t.title)} · ${escape(t.subtitle(strings.pdf.types[d.rig.type] ?? d.rig.type, d.rig.modelYear))}</p>
  <table class="id"><tbody>${rows.join('')}</tbody></table>
  ${parts.join('\n  ')}
  <footer><p class="muted">${escape(t.footer(fullDate(today)))}</p></footer>
</body></html>`;
}
