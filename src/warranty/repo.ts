import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '@/db/repo';
import type { Coverage, CoverageKind, Issue, IssueStatus, Purchase, WarrantyInput } from './warranty';

type Db = Pick<SQLiteDatabase, 'runAsync' | 'getAllAsync' | 'getFirstAsync'>;

const now = () => new Date().toISOString();

type PurchaseRow = { purchased_on: string | null; dealer_name: string | null; dealer_phone: string | null; warranty_registered: number };

export async function getPurchase(db: Db, rigId: string): Promise<Purchase> {
  const r = await db.getFirstAsync<PurchaseRow>(
    'SELECT purchased_on, dealer_name, dealer_phone, warranty_registered FROM rigs WHERE id = ?',
    rigId,
  );
  return {
    purchasedOn: r?.purchased_on ?? null,
    dealerName: r?.dealer_name ?? null,
    dealerPhone: r?.dealer_phone ?? null,
    registered: r?.warranty_registered === 1,
  };
}

export async function setPurchase(db: Db, rigId: string, p: Purchase): Promise<void> {
  await db.runAsync(
    'UPDATE rigs SET purchased_on = ?, dealer_name = ?, dealer_phone = ?, warranty_registered = ? WHERE id = ?',
    p.purchasedOn,
    p.dealerName,
    p.dealerPhone,
    p.registered ? 1 : 0,
    rigId,
  );
}

type CoverageRow = { id: string; rig_id: string; kind: CoverageKind; title: string; provider: string | null; starts_on: string; ends_on: string };

const toCoverage = (r: CoverageRow): Coverage => ({
  id: r.id,
  rigId: r.rig_id,
  kind: r.kind,
  title: r.title,
  provider: r.provider,
  startsOn: r.starts_on,
  endsOn: r.ends_on,
});

export async function listCoverages(db: Db, rigId: string): Promise<Coverage[]> {
  const rows = await db.getAllAsync<CoverageRow>('SELECT * FROM warranties WHERE rig_id = ? ORDER BY ends_on, created_at', rigId);
  return rows.map(toCoverage);
}

/** Adds coverage (no id) or updates it. Returns its id. */
export async function saveCoverage(db: Db, c: Omit<Coverage, 'id'> & { id?: string }): Promise<string> {
  if (c.id) {
    await db.runAsync(
      'UPDATE warranties SET kind = ?, title = ?, provider = ?, starts_on = ?, ends_on = ? WHERE id = ?',
      c.kind,
      c.title,
      c.provider,
      c.startsOn,
      c.endsOn,
      c.id,
    );
    return c.id;
  }
  const id = newId();
  await db.runAsync(
    'INSERT INTO warranties (id, rig_id, kind, title, provider, starts_on, ends_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    c.rigId,
    c.kind,
    c.title,
    c.provider,
    c.startsOn,
    c.endsOn,
    now(),
  );
  return id;
}

/** Issues filed under it keep their history; they just lose the link. */
export async function deleteCoverage(db: Db, id: string): Promise<void> {
  await db.runAsync('UPDATE warranty_issues SET warranty_id = NULL WHERE warranty_id = ?', id);
  await db.runAsync('DELETE FROM warranties WHERE id = ?', id);
}

type IssueRow = {
  id: string;
  rig_id: string;
  warranty_id: string | null;
  title: string;
  note: string | null;
  found_on: string;
  reported_on: string | null;
  claim_number: string | null;
  status: IssueStatus;
  resolved_on: string | null;
  photos_json: string;
};

export const parsePhotos = (json: string | null | undefined): string[] => {
  try {
    const v: unknown = JSON.parse(json ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

const toIssue = (r: IssueRow): Issue => ({
  id: r.id,
  rigId: r.rig_id,
  warrantyId: r.warranty_id,
  title: r.title,
  note: r.note,
  foundOn: r.found_on,
  reportedOn: r.reported_on,
  claimNumber: r.claim_number,
  status: r.status,
  resolvedOn: r.resolved_on,
  photos: parsePhotos(r.photos_json),
});

export async function listIssues(db: Db, rigId: string): Promise<Issue[]> {
  const rows = await db.getAllAsync<IssueRow>('SELECT * FROM warranty_issues WHERE rig_id = ? ORDER BY found_on', rigId);
  return rows.map(toIssue);
}

export async function getIssue(db: Db, id: string): Promise<Issue | null> {
  const r = await db.getFirstAsync<IssueRow>('SELECT * FROM warranty_issues WHERE id = ?', id);
  return r ? toIssue(r) : null;
}

/** Adds an issue (no id) or updates it. Photos must already be stored. Returns its id. */
export async function saveIssue(db: Db, i: Omit<Issue, 'id'> & { id?: string }): Promise<string> {
  const photos = JSON.stringify(i.photos);
  if (i.id) {
    await db.runAsync(
      `UPDATE warranty_issues SET warranty_id = ?, title = ?, note = ?, found_on = ?, reported_on = ?, claim_number = ?,
         status = ?, resolved_on = ?, photos_json = ?, updated_at = ? WHERE id = ?`,
      i.warrantyId,
      i.title,
      i.note,
      i.foundOn,
      i.reportedOn,
      i.claimNumber,
      i.status,
      i.resolvedOn,
      photos,
      now(),
      i.id,
    );
    return i.id;
  }
  const id = newId();
  const stamp = now();
  await db.runAsync(
    `INSERT INTO warranty_issues (id, rig_id, warranty_id, title, note, found_on, reported_on, claim_number, status, resolved_on, photos_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    i.rigId,
    i.warrantyId,
    i.title,
    i.note,
    i.foundOn,
    i.reportedOn,
    i.claimNumber,
    i.status,
    i.resolvedOn,
    photos,
    stamp,
    stamp,
  );
  return id;
}

/** Deletes an issue and returns its photos so the caller can remove the files. */
export async function deleteIssue(db: Db, id: string): Promise<string[]> {
  const issue = await getIssue(db, id);
  await db.runAsync('DELETE FROM warranty_issues WHERE id = ?', id);
  return issue?.photos ?? [];
}

export async function loadWarranty(db: Db, rigId: string): Promise<WarrantyInput> {
  const [purchase, coverages, issues] = await Promise.all([getPurchase(db, rigId), listCoverages(db, rigId), listIssues(db, rigId)]);
  return { purchase, coverages, issues };
}
