import JSZip from 'jszip';
import { resolvePhotoBlob } from '@/lib/photoService';
import { PHOTO_CATEGORY_META, WoPhotoItem, WoRecord } from '@/types/wo';

function safeSegment(value: string, fallback: string): string {
  const cleaned = value
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[-_.]+|[-_.]+$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

function extensionFor(photo: WoPhotoItem): string {
  const fromName = photo.name.split('.').pop()?.toLowerCase();
  if (fromName && fromName.length <= 5) return fromName;
  if (photo.mimeType === 'image/png') return 'png';
  if (photo.mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

function photoFileName(photo: WoPhotoItem, index: number): string {
  const shortName = PHOTO_CATEGORY_META[photo.category]?.shortName || photo.category;
  return `${shortName}_${String(index + 1).padStart(2, '0')}.${extensionFor(photo)}`;
}

function recordLabel(record: WoRecord): string {
  return (
    record.tg.wo_number ||
    record.wa.customer_id ||
    record.tg.subscription_id ||
    record.wa.nama_cust ||
    record.id
  );
}

export interface ZipExportProgress {
  current: number;
  total: number;
  label: string;
}

export async function buildPhotosZip(
  records: WoRecord[],
  onProgress?: (progress: ZipExportProgress) => void
): Promise<{ blob: Blob; photoCount: number; fileName: string }> {
  const zip = new JSZip();
  const withPhotos = records.filter((record) => (record.photos || []).length > 0);
  const total = withPhotos.reduce((sum, record) => sum + record.photos.length, 0);
  let current = 0;
  const usedFolders = new Set<string>();

  const manifestLines: string[] = [
    'MyNyatat FTTH — Export Foto',
    `Dibuat: ${new Date().toLocaleString('id-ID')}`,
    `Jumlah WO: ${withPhotos.length}`,
    `Jumlah foto: ${total}`,
    '',
  ];

  for (const record of withPhotos) {
    const dateFolder = safeSegment(record.folder_date || 'tanpa-tanggal', 'tanpa-tanggal');
    const label = safeSegment(recordLabel(record), `WO-${record.id.slice(0, 6)}`);
    let recordFolder = `${dateFolder}/${label}`;
    // Avoid collisions when two records share the same WO number/date.
    if (usedFolders.has(recordFolder)) {
      recordFolder = `${dateFolder}/${label}_${record.id.slice(0, 6)}`;
    }
    usedFolders.add(recordFolder);

    manifestLines.push(
      `[${dateFolder}] ${recordLabel(record)} — ${record.wa.nama_cust || record.tg.customer_name || '-'}`
    );

    let index = 0;
    for (const photo of record.photos) {
      const blob = await resolvePhotoBlob(photo);
      current += 1;
      onProgress?.({
        current,
        total,
        label: `${photo.category} (${current}/${total})`,
      });
      if (!blob) continue;
      const fileName = photoFileName(photo, index);
      zip.file(`${recordFolder}/${fileName}`, blob);
      manifestLines.push(`  - ${fileName}`);
      index += 1;
    }
    manifestLines.push('');
  }

  zip.file('README.txt', manifestLines.join('\n'));
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  const stamp = new Date().toISOString().slice(0, 10);
  return {
    blob,
    photoCount: total,
    fileName: `MyNyatat-Foto-${stamp}.zip`,
  };
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadRecordPhotosZip(record: WoRecord): Promise<number> {
  const result = await buildPhotosZip([record]);
  if (result.photoCount === 0) return 0;
  const label = safeSegment(recordLabel(record), 'WO');
  downloadBlob(result.blob, `MyNyatat-${record.folder_date || 'foto'}-${label}.zip`);
  return result.photoCount;
}

export async function downloadFolderPhotosZip(
  records: WoRecord[],
  folderDate: string
): Promise<number> {
  const result = await buildPhotosZip(records);
  if (result.photoCount === 0) return 0;
  downloadBlob(result.blob, `MyNyatat-Foto-${folderDate}.zip`);
  return result.photoCount;
}
