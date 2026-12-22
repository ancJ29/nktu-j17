import { EntityConflictError } from '@/stores/createEntityStore';
import { useTruckAssetStore } from '@/stores/useTruckAssetStore';
import type { TruckAssetRow, TruckDocumentFile } from '@/types';
import { writePhotosWithConflictRetry } from '@/utils/photoPersist';
import { buildUploadDirectory } from '@/utils/uploadPath';

type Loose = { extra?: unknown } | null | undefined;

export function truckDocumentFiles(truck: Loose): TruckDocumentFile[] {
  const extra = truck?.extra;
  const list =
    extra && typeof extra === 'object' ? (extra as Record<string, unknown>).documentFiles : null;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (e): e is TruckDocumentFile =>
      !!e &&
      typeof e === 'object' &&
      typeof (e as { url?: unknown }).url === 'string' &&
      (e as { url: string }).url !== '',
  );
}

export function truckDocumentsDirectory(truckId: string): string {
  return buildUploadDirectory({ type: 'truck-documents', id: truckId });
}

export async function writeTruckDocumentFiles(
  truck: TruckAssetRow,
  next: TruckDocumentFile[],
): Promise<{ record: TruckAssetRow; rebased: boolean }> {
  const store = useTruckAssetStore.getState();
  try {
    return await writePhotosWithConflictRetry<TruckAssetRow, TruckDocumentFile>({
      record: truck,
      next,
      getPhotos: truckDocumentFiles,
      save: (rec, items) =>
        store.updateSafely({
          id: rec.id,
          version: rec.version,
          patch: { extra: { ...rec.extra, documentFiles: items } },
        }) as Promise<TruckAssetRow>,
    });
  } catch (err) {
    if (err instanceof EntityConflictError && err.latest) {
      store.upsertItem(err.latest as TruckAssetRow);
    }
    throw err;
  }
}
