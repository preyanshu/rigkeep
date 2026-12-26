import { Directory, File, Paths } from 'expo-file-system';

/** Log photos live in the app's documents folder, which iOS never purges. */
const FOLDER = 'log-photos';

/**
 * Relative path (e.g. "log-photos/abc.jpg") stored in the database. The
 * absolute documents path changes when iOS updates or reinstalls the app,
 * so only the relative part is kept.
 */
export type StoredPhoto = string;

/** Copies a picked photo out of the picker's cache into permanent storage. */
export async function keepPhoto(pickedUri: string, name: string): Promise<StoredPhoto> {
  const dir = new Directory(Paths.document, FOLDER);
  dir.create({ idempotent: true, intermediates: true });
  const ext = (/\.(\w{2,5})(?:\?.*)?$/.exec(pickedUri)?.[1] ?? 'jpg').toLowerCase();
  const fileName = `${name}.${ext}`;
  await new File(pickedUri).copy(new File(dir, fileName));
  return `${FOLDER}/${fileName}`;
}

/** Deletes a stored photo (after Undo, or if saving the log failed). */
export function discardPhoto(stored: StoredPhoto | null): void {
  if (!stored) return;
  try {
    const file = new File(Paths.document, stored);
    if (file.exists) file.delete();
  } catch {
    // Already gone; nothing to clean up.
  }
}

/** Deletes every stored log photo (dev reset). */
export function discardAllPhotos(): void {
  try {
    const dir = new Directory(Paths.document, FOLDER);
    if (dir.exists) dir.delete();
  } catch {
    // Nothing stored yet.
  }
}

/** Full file URI for a stored photo, resolved against today's documents folder. */
export function photoFileUri(stored: StoredPhoto): string {
  return new File(Paths.document, stored).uri;
}

const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', webp: 'image/webp' };

/** Stored photos as data: URIs, for PDFs. Missing files are left out. */
export async function photoDataUris(paths: readonly string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const path of paths) {
    const mime = MIME[path.split('.').pop()?.toLowerCase() ?? ''];
    if (!mime || out[path]) continue;
    try {
      out[path] = `data:${mime};base64,${await new File(Paths.document, path).base64()}`;
    } catch {
      // Missing photo: the PDF goes without it.
    }
  }
  return out;
}
