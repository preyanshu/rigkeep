import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { todayISO } from '@/engine/dates';
import { photoDataUris } from '@/photos';
import type { Rig } from '@/engine/types';
import { strings } from '@/strings';
import { warrantyIssuesHtml } from './pdf';
import type { WarrantyInput } from './warranty';

/** Builds the dealer PDF (with photos) and opens the share sheet. */
export async function shareWarrantyIssues(rig: Rig, w: WarrantyInput): Promise<void> {
  const photos = await photoDataUris(w.issues.flatMap((i) => i.photos));
  const html = warrantyIssuesHtml({ rig, ...w, photos, today: todayISO() });
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: strings.warranty.shareDialog });
}
