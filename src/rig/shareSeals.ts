import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { todayISO } from '@/engine/dates';
import type { Rig } from '@/engine/types';
import { photoDataUris } from '@/photos';
import { strings } from '@/strings';
import { sealRecordHtml } from './sealPdf';
import type { SealCheck } from './seals';

/** Builds the seal record PDF (with photos) and opens the share sheet. */
export async function shareSealRecord(rig: Rig, checks: readonly SealCheck[]): Promise<void> {
  const photos = await photoDataUris(checks.flatMap((c) => c.areas.flatMap((a) => (a.photo ? [a.photo] : []))));
  const { uri } = await Print.printToFileAsync({ html: sealRecordHtml(rig, checks, photos, todayISO()) });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: strings.seals.shareDialog });
}
