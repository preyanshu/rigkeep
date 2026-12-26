import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { getRigIds, listAppliances } from '@/binder/repo';
import { getDatabase } from '@/db/database';
import { listLogs } from '@/db/repo';
import { todayISO } from '@/engine/dates';
import type { EvaluateInput, RigEvaluation } from '@/engine/evaluate';
import { photoDataUris } from '@/photos';
import { getGenerator, getTireSetup, listSealChecks, listTires } from '@/rig/repo';
import { tireLabel, tireSlots } from '@/rig/tires';
import { strings } from '@/strings';
import { loadWarranty } from '@/warranty/repo';
import { packetPhotoPaths, resalePacketHtml, type PacketData, type PacketOptions } from './packet';

/** Gathers everything for the active rig, builds the packet and opens the share sheet. */
export async function shareResalePacket(input: EvaluateInput, evaluation: RigEvaluation, options: PacketOptions): Promise<void> {
  const db = await getDatabase();
  const id = input.rig.id;
  const today = todayISO();
  const setup = await getTireSetup(db, id);
  const slots = tireSlots(setup, await listTires(db, id), input.components.find((c) => c.kind === 'tires'), today);
  const warranty = await loadWarranty(db, id);
  const seals = await listSealChecks(db, id);
  const data: PacketData = {
    rig: input.rig,
    ids: await getRigIds(db, id),
    purchase: warranty.purchase,
    health: evaluation.health,
    tripReady: evaluation.tripReady,
    logs: await listLogs(db, id),
    tires: slots.map((slot) => ({ label: tireLabel(slot.position, setup.axles, strings.tires.positions), slot })),
    seals,
    appliances: await listAppliances(db, id),
    coverages: warranty.coverages,
    issues: warranty.issues,
    generator: await getGenerator(db, id),
    storage: input.storage ?? [],
    photos: await photoDataUris(packetPhotoPaths(seals, options)),
  };
  const { uri } = await Print.printToFileAsync({ html: resalePacketHtml(data, options, today) });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: strings.resale.shareDialog });
}
