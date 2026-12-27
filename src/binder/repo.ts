import type { SQLiteDatabase } from 'expo-sqlite';
import { newId } from '@/db/repo';
import { parsePhotos } from '@/warranty/repo';
import type { Appliance, ApplianceKind, Doc, DocKind, RigIds } from './binder';

type Db = Pick<SQLiteDatabase, 'runAsync' | 'getAllAsync' | 'getFirstAsync'>;

const now = () => new Date().toISOString();

export async function getRigIds(db: Db, rigId: string): Promise<RigIds> {
  const r = await db.getFirstAsync<RigIds>('SELECT vin, make, model, plate FROM rigs WHERE id = ?', rigId);
  return { vin: r?.vin ?? null, make: r?.make ?? null, model: r?.model ?? null, plate: r?.plate ?? null };
}

export async function setRigIds(db: Db, rigId: string, ids: RigIds): Promise<void> {
  await db.runAsync('UPDATE rigs SET vin = ?, make = ?, model = ?, plate = ? WHERE id = ?', ids.vin, ids.make, ids.model, ids.plate, rigId);
}

type DocRow = {
  id: string;
  rig_id: string;
  kind: DocKind;
  title: string;
  provider: string | null;
  number: string | null;
  phone: string | null;
  expires_on: string | null;
  permanent: number;
  remind_days: number;
  note: string | null;
  photos_json: string;
};

const toDoc = (r: DocRow): Doc => ({
  id: r.id,
  rigId: r.rig_id,
  kind: r.kind,
  title: r.title,
  provider: r.provider,
  number: r.number,
  phone: r.phone,
  expiresOn: r.expires_on,
  permanent: r.permanent === 1,
  remindDays: r.remind_days,
  note: r.note,
  photos: parsePhotos(r.photos_json),
});

export async function listDocs(db: Db, rigId: string): Promise<Doc[]> {
  return (await db.getAllAsync<DocRow>('SELECT * FROM documents WHERE rig_id = ? ORDER BY created_at', rigId)).map(toDoc);
}

export async function getDoc(db: Db, id: string): Promise<Doc | null> {
  const r = await db.getFirstAsync<DocRow>('SELECT * FROM documents WHERE id = ?', id);
  return r ? toDoc(r) : null;
}

export async function saveDoc(db: Db, d: Omit<Doc, 'id'> & { id?: string }): Promise<string> {
  const photos = JSON.stringify(d.photos);
  if (d.id) {
    await db.runAsync(
      `UPDATE documents SET kind = ?, title = ?, provider = ?, number = ?, phone = ?, expires_on = ?, permanent = ?, remind_days = ?,
         note = ?, photos_json = ?, updated_at = ? WHERE id = ?`,
      d.kind, d.title, d.provider, d.number, d.phone, d.expiresOn, d.permanent ? 1 : 0, d.remindDays, d.note, photos, now(), d.id,
    );
    return d.id;
  }
  const id = newId();
  const stamp = now();
  await db.runAsync(
    `INSERT INTO documents (id, rig_id, kind, title, provider, number, phone, expires_on, permanent, remind_days, note, photos_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, d.rigId, d.kind, d.title, d.provider, d.number, d.phone, d.expiresOn, d.permanent ? 1 : 0, d.remindDays, d.note, photos, stamp, stamp,
  );
  return id;
}

export async function deleteDoc(db: Db, id: string): Promise<string[]> {
  const d = await getDoc(db, id);
  await db.runAsync('DELETE FROM documents WHERE id = ?', id);
  return d?.photos ?? [];
}

type ApplianceRow = {
  id: string;
  rig_id: string;
  kind: ApplianceKind;
  brand: string | null;
  model: string | null;
  serial: string | null;
  note: string | null;
  photos_json: string;
};

const toAppliance = (r: ApplianceRow): Appliance => ({
  id: r.id,
  rigId: r.rig_id,
  kind: r.kind,
  brand: r.brand,
  model: r.model,
  serial: r.serial,
  note: r.note,
  photos: parsePhotos(r.photos_json),
});

export async function listAppliances(db: Db, rigId: string): Promise<Appliance[]> {
  return (await db.getAllAsync<ApplianceRow>('SELECT * FROM appliances WHERE rig_id = ? ORDER BY created_at', rigId)).map(toAppliance);
}

export async function getAppliance(db: Db, id: string): Promise<Appliance | null> {
  const r = await db.getFirstAsync<ApplianceRow>('SELECT * FROM appliances WHERE id = ?', id);
  return r ? toAppliance(r) : null;
}

export async function saveAppliance(db: Db, a: Omit<Appliance, 'id'> & { id?: string }): Promise<string> {
  const photos = JSON.stringify(a.photos);
  if (a.id) {
    await db.runAsync(
      'UPDATE appliances SET kind = ?, brand = ?, model = ?, serial = ?, note = ?, photos_json = ?, updated_at = ? WHERE id = ?',
      a.kind, a.brand, a.model, a.serial, a.note, photos, now(), a.id,
    );
    return a.id;
  }
  const id = newId();
  const stamp = now();
  await db.runAsync(
    'INSERT INTO appliances (id, rig_id, kind, brand, model, serial, note, photos_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, a.rigId, a.kind, a.brand, a.model, a.serial, a.note, photos, stamp, stamp,
  );
  return id;
}

export async function deleteAppliance(db: Db, id: string): Promise<string[]> {
  const a = await getAppliance(db, id);
  await db.runAsync('DELETE FROM appliances WHERE id = ?', id);
  return a?.photos ?? [];
}

export type BinderData = { ids: RigIds; docs: Doc[]; appliances: Appliance[] };

export async function loadBinder(db: Db, rigId: string): Promise<BinderData> {
  const [ids, docs, appliances] = await Promise.all([getRigIds(db, rigId), listDocs(db, rigId), listAppliances(db, rigId)]);
  return { ids, docs, appliances };
}
