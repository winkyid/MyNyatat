'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import PhotoThumb from './ui/PhotoThumb';
import { compressImageFile, formatFileSize, isImageFile } from '@/lib/image';
import {
  PHOTO_CATEGORY_META,
  PhotoCategory,
  WoPhotoItem,
} from '@/types/wo';

interface PhotoUploaderProps {
  categories: PhotoCategory[];
  photos: WoPhotoItem[];
  folderDate: string;
  tone: 'fake' | 'real';
  onPhotosChange: (photos: WoPhotoItem[]) => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const TONE = {
  fake: {
    ring: 'ring-amber-200',
    chipActive: 'border-amber-500 bg-amber-500 text-white',
    chip: 'border-amber-200 bg-white text-amber-800 hover:bg-amber-50',
    drop: 'border-amber-300 bg-amber-50/60',
    icon: 'text-amber-600',
  },
  real: {
    ring: 'ring-emerald-200',
    chipActive: 'border-emerald-600 bg-emerald-600 text-white',
    chip: 'border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50',
    drop: 'border-emerald-300 bg-emerald-50/60',
    icon: 'text-emerald-600',
  },
};

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `photo_${crypto.randomUUID()}`;
  }
  return `photo_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function PhotoUploader({
  categories,
  photos,
  folderDate,
  tone,
  onPhotosChange,
  onNotify,
}: PhotoUploaderProps) {
  const [activeCategory, setActiveCategory] = useState<PhotoCategory>(categories[0]);
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const colors = TONE[tone];

  const counts = useMemo(() => {
    const map = {} as Record<PhotoCategory, number>;
    for (const category of categories) map[category] = 0;
    for (const photo of photos) {
      if (map[photo.category] !== undefined) map[photo.category] += 1;
    }
    return map;
  }, [categories, photos]);

  const activePhotos = photos.filter((photo) => photo.category === activeCategory);

  const addFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const imageFiles = files.filter(isImageFile);
    if (imageFiles.length === 0) {
      onNotify('Pilih file gambar (JPG, PNG, WEBP, atau foto kamera).', 'error');
      return;
    }
    if (imageFiles.length !== files.length) {
      onNotify(`${files.length - imageFiles.length} file bukan gambar dan dilewati.`, 'info');
    }

    setProcessing(true);
    const created: WoPhotoItem[] = [];
    try {
      for (const file of imageFiles) {
        if (file.size > 20 * 1024 * 1024) {
          onNotify(`"${file.name}" lebih dari 20 MB dan dilewati.`, 'error');
          continue;
        }
        const compressed = await compressImageFile(file);
        created.push({
          id: newId(),
          fileId: '',
          category: activeCategory,
          name: compressed.name,
          folder_date: folderDate,
          mimeType: compressed.type || 'image/jpeg',
          size: compressed.size,
          createdAt: new Date().toISOString(),
          pendingFile: compressed,
        });
      }

      if (created.length > 0) {
        onPhotosChange([...photos, ...created]);
        onNotify(
          `${created.length} foto ${PHOTO_CATEGORY_META[activeCategory].label} ditambahkan. Simpan WO untuk mengunggah.`,
          'success'
        );
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Gagal memproses foto.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const removePhoto = (photo: WoPhotoItem) => {
    onPhotosChange(photos.filter((item) => item.id !== photo.id));
    onNotify('Foto dihapus dari daftar. Simpan WO untuk menerapkan.', 'info');
  };

  const totalSize = activePhotos.reduce((sum, photo) => sum + photo.size, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-slate-700">
          Foto {tone === 'fake' ? 'Fake / Aktivasi' : 'Real / Evident'}
          <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
            {photos.length}
          </span>
        </div>
        <span className="text-[10px] text-slate-400">Auto kompres sebelum upload</span>
      </div>

      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {categories.map((category) => {
          const active = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                active ? colors.chipActive : colors.chip
              }`}
            >
              {PHOTO_CATEGORY_META[category].label}
              <span
                className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? 'bg-white/20' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {counts[category] || 0}
              </span>
            </button>
          );
        })}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border-2 border-dashed p-3 transition ${colors.drop} ${
          dragging ? `ring-2 ${colors.ring}` : ''
        }`}
      >
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {activePhotos.map((photo) => (
            <div key={photo.id} className="group relative">
              <PhotoThumb photo={photo} className="aspect-square w-full" />
              <button
                type="button"
                onClick={() => removePhoto(photo)}
                aria-label="Hapus foto"
                className="absolute right-1 top-1 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white backdrop-blur hover:bg-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              {!photo.pendingFile && (
                <span className="absolute bottom-1 left-1 inline-flex items-center gap-0.5 rounded-full bg-emerald-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  tersimpan
                </span>
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={processing}
            className="flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-white/70 bg-white/80 p-1 text-center shadow-sm transition hover:bg-white disabled:opacity-60"
          >
            {processing ? (
              <Loader2 className={`h-5 w-5 animate-spin ${colors.icon}`} />
            ) : (
              <Camera className={`h-5 w-5 ${colors.icon}`} />
            )}
            <span className="text-[10px] font-bold leading-tight text-slate-700">Kamera</span>
          </button>

          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            disabled={processing}
            className="flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-white/70 bg-white/80 p-1 text-center shadow-sm transition hover:bg-white disabled:opacity-60"
          >
            <ImagePlus className={`h-5 w-5 ${colors.icon}`} />
            <span className="text-[10px] font-bold leading-tight text-slate-700">
              Galeri / File
            </span>
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <UploadCloud className="h-3 w-3" />
            {activePhotos.length > 0
              ? `${activePhotos.length} foto • ${formatFileSize(totalSize)}`
              : 'Belum ada foto pada kategori ini'}
          </span>
          <span className="hidden sm:inline">atau tarik & lepas gambar ke area ini</span>
        </div>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          addFiles(e.target.files);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          addFiles(e.target.files);
          e.currentTarget.value = '';
        }}
      />

      <p className="flex items-start gap-1 text-[10px] leading-relaxed text-slate-500">
        <Plus className="mt-0.5 h-3 w-3 shrink-0" />
        Foto baru diunggah saat tombol Simpan ditekan. Di HP, tombol Kamera membuka kamera native dan
        Galeri membuka foto/file.
      </p>
    </div>
  );
}
