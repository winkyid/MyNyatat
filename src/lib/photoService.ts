import {
  deleteWoPhotoFile,
  getActiveAppwriteConfig,
  getWoPhotoDownloadUrl,
  getWoPhotoPreviewUrl,
  isAppwriteConfigured,
  uploadWoPhotoFile,
} from '@/lib/appwrite';
import { makePhotoFileName } from '@/lib/image';
import {
  createBlobObjectUrl,
  deleteLocalPhotoBlob,
  getLocalPhotoBlob,
  saveLocalPhotoBlob,
} from '@/lib/photoStorage';
import { getPhotoCategoryLabel, PHOTO_CATEGORY_META, WoPhotoItem } from '@/types/wo';

export interface PersistPhotoResult {
  photo: WoPhotoItem;
  mode: 'appwrite' | 'local';
  warning?: string;
}

function recordLabelForPhoto(photo: WoPhotoItem): string {
  return photo.name.replace(/\.[^.]+$/, '') || getPhotoCategoryLabel(photo.category);
}

/**
 * Upload/save one drafted photo. Falls back to IndexedDB when Appwrite Storage
 * is not configured or unavailable, so the form never silently loses photos.
 */
export async function persistPhotoDraft(
  photo: WoPhotoItem,
  folderDate: string,
  recordLabel?: string
): Promise<PersistPhotoResult> {
  const file = photo.pendingFile;
  if (!file) {
    return {
      photo: {
        ...photo,
        folder_date: folderDate,
        storage: photo.storage || (photo.fileId ? 'appwrite' : 'local'),
      },
      mode: photo.storage === 'appwrite' ? 'appwrite' : 'local',
    };
  }

  const categoryShortName = PHOTO_CATEGORY_META[photo.category]?.shortName || 'foto';
  const fileName = makePhotoFileName(
    folderDate,
    recordLabel || recordLabelForPhoto(photo),
    categoryShortName
  );

  const config = getActiveAppwriteConfig();
  if (isAppwriteConfigured(config) && config.bucketId) {
    try {
      const uploaded = await uploadWoPhotoFile(
        new File([file], fileName, { type: file.type || 'image/jpeg' })
      );
      return {
        photo: {
          ...photo,
          fileId: uploaded.fileId,
          name: fileName,
          size: uploaded.size,
          mimeType: uploaded.mimeType,
          folder_date: folderDate,
          storage: 'appwrite',
          pendingFile: undefined,
          localDataUrl: undefined,
        },
        mode: 'appwrite',
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload Appwrite gagal.';
      // Fall back to local so the user's photos are not lost.
      await saveLocalPhotoBlob(photo.id, file);
      return {
        photo: {
          ...photo,
          fileId: '',
          name: fileName,
          size: file.size,
          mimeType: file.type || 'image/jpeg',
          folder_date: folderDate,
          storage: 'local',
          pendingFile: undefined,
          localDataUrl: undefined,
        },
        mode: 'local',
        warning: `Foto disimpan lokal karena upload Appwrite gagal: ${message}`,
      };
    }
  }

  await saveLocalPhotoBlob(photo.id, file);
  return {
    photo: {
      ...photo,
      fileId: '',
      name: fileName,
      size: file.size,
      mimeType: file.type || 'image/jpeg',
      folder_date: folderDate,
      storage: 'local',
      pendingFile: undefined,
      localDataUrl: undefined,
    },
    mode: 'local',
  };
}

export async function deleteStoredPhoto(photo: WoPhotoItem): Promise<void> {
  if (photo.storage === 'appwrite' || (photo.fileId && !photo.fileId.startsWith('local_'))) {
    try {
      await deleteWoPhotoFile(photo.fileId);
    } catch {
      // Ignore missing file/permission errors; metadata removal still matters.
    }
  }
  try {
    await deleteLocalPhotoBlob(photo.id);
  } catch {
    // IndexedDB may be unavailable in private mode.
  }
}

/**
 * Resolve a displayable URL for a photo (Appwrite preview or local object URL).
 * Caller is responsible for revoking blob URLs when done.
 */
export async function resolvePhotoPreview(photo: WoPhotoItem): Promise<string | null> {
  if (photo.pendingFile) {
    return createBlobObjectUrl(photo.pendingFile);
  }
  if (photo.localDataUrl) return photo.localDataUrl;

  const remote = getWoPhotoPreviewUrl(photo.fileId);
  if (remote) return remote;

  const blob = await getLocalPhotoBlob(photo.id);
  return blob ? createBlobObjectUrl(blob) : null;
}

export async function resolvePhotoBlob(photo: WoPhotoItem): Promise<Blob | null> {
  if (photo.pendingFile) return photo.pendingFile;
  if (photo.localDataUrl) {
    try {
      const res = await fetch(photo.localDataUrl);
      return await res.blob();
    } catch {
      return null;
    }
  }
  const remote = getWoPhotoDownloadUrl(photo.fileId);
  if (remote) {
    try {
      const res = await fetch(remote);
      if (res.ok) return await res.blob();
    } catch {
      return null;
    }
  }
  return getLocalPhotoBlob(photo.id);
}
