'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  ImageOff,
  Trash2,
  X,
} from 'lucide-react';
import PhotoThumb from './ui/PhotoThumb';
import { resolvePhotoBlob, resolvePhotoPreview } from '@/lib/photoService';
import { downloadBlob } from '@/lib/zipExport';
import {
  getPhotoCategoryLabel,
  PHOTO_CATEGORY_META,
  PhotoCategory,
  WoPhotoItem,
} from '@/types/wo';

interface PhotoGalleryProps {
  photos: WoPhotoItem[];
  onDeletePhoto?: (photo: WoPhotoItem) => Promise<void>;
  onNotify?: (message: string, type?: 'success' | 'error' | 'info') => void;
  compact?: boolean;
}

function photoFileName(photo: WoPhotoItem): string {
  const shortName = PHOTO_CATEGORY_META[photo.category]?.shortName || 'foto';
  const ext = photo.name.split('.').pop() || 'jpg';
  return `${shortName}_${photo.id.slice(-6)}.${ext}`;
}

export default function PhotoGallery({
  photos,
  onDeletePhoto,
  onNotify,
  compact = false,
}: PhotoGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<PhotoCategory, WoPhotoItem[]>();
    for (const photo of photos) {
      const list = map.get(photo.category) || [];
      list.push(photo);
      map.set(photo.category, list);
    }
    return Array.from(map.entries());
  }, [photos]);

  const selected = selectedIndex === null ? null : photos[selectedIndex] || null;

  const handleDownload = async (photo: WoPhotoItem) => {
    try {
      const blob = await resolvePhotoBlob(photo);
      if (!blob) throw new Error('File foto tidak ditemukan.');
      downloadBlob(blob, photoFileName(photo));
      onNotify?.('Foto diunduh.', 'success');
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'Gagal mengunduh foto.', 'error');
    }
  };

  const handleDelete = async (photo: WoPhotoItem) => {
    if (!onDeletePhoto) return;
    if (typeof window !== 'undefined' && !window.confirm('Hapus foto ini dari WO? Tindakan ini tidak bisa dibatalkan.')) {
      return;
    }
    setDeletingId(photo.id);
    try {
      await onDeletePhoto(photo);
      setSelectedIndex(null);
    } finally {
      setDeletingId(null);
    }
  };

  if (photos.length === 0) {
    if (compact) return null;
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center">
        <Camera className="mx-auto h-6 w-6 text-slate-300" />
        <p className="mt-2 text-xs font-medium text-slate-500">Belum ada foto WO ini.</p>
        <p className="mt-0.5 text-[11px] text-slate-400">
          Tambahkan foto lewat tab Input &amp; Parser (kamera atau galeri).
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Galeri Foto ({photos.length})
          </h4>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <Camera className="h-3.5 w-3.5" />
            Dokumentasi lapangan
          </span>
        </div>
      )}

      <div className="space-y-3">
        {grouped.map(([category, items]) => (
          <div key={category}>
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
              {getPhotoCategoryLabel(category)}
              <span className="rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-500">
                {items.length}
              </span>
            </div>
            <div className={`grid gap-2 ${compact ? 'grid-cols-4' : 'grid-cols-3 sm:grid-cols-4'}`}>
              {items.map((photo) => {
                const index = photos.findIndex((item) => item.id === photo.id);
                return (
                  <div key={photo.id} className="relative">
                    <PhotoThumb
                      photo={photo}
                      className="aspect-square w-full"
                      onClick={() => setSelectedIndex(index)}
                    />
                    {onDeletePhoto && (
                      <button
                        type="button"
                        onClick={() => handleDelete(photo)}
                        disabled={deletingId === photo.id}
                        className="absolute right-1 top-1 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/60 text-white backdrop-blur hover:bg-rose-600 disabled:opacity-60"
                        aria-label="Hapus foto"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <Lightbox
          photo={selected}
          hasPrev={(selectedIndex || 0) > 0}
          hasNext={(selectedIndex || 0) < photos.length - 1}
          onPrev={() => setSelectedIndex((index) => Math.max(0, (index || 0) - 1))}
          onNext={() =>
            setSelectedIndex((index) => Math.min(photos.length - 1, (index || 0) + 1))
          }
          onClose={() => setSelectedIndex(null)}
          onDownload={() => handleDownload(selected)}
          onDelete={onDeletePhoto ? () => handleDelete(selected) : undefined}
          deleting={deletingId === selected.id}
        />
      )}
    </div>
  );
}

function Lightbox({
  photo,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onDownload,
  onDelete,
  deleting,
}: {
  photo: WoPhotoItem;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onDownload: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setSrc(null);
    setFailed(false);
    resolvePhotoPreview(photo)
      .then((url) => {
        if (!active) {
          if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
          return;
        }
        if (url?.startsWith('blob:')) objectUrl = url;
        setSrc(url);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photo]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft' && hasPrev) onPrev();
      if (event.key === 'ArrowRight' && hasNext) onNext();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [hasPrev, hasNext, onClose, onPrev, onNext]);

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-slate-950/95 text-white backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3 pt-[max(12px,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{getPhotoCategoryLabel(photo.category)}</p>
          <p className="truncate text-[11px] text-white/60">
            {photo.folder_date} • {photo.name}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
            aria-label="Download foto"
          >
            <Download className="h-5 w-5" />
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={deleting}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/80 hover:bg-rose-500 disabled:opacity-50"
              aria-label="Hapus foto"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-2">
        {src && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={photo.name}
            className="max-h-full max-w-full object-contain"
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-white/60">
            <ImageOff className="h-8 w-8" />
            <span className="text-xs">Foto tidak bisa ditampilkan.</span>
          </div>
        )}

        {hasPrev && (
          <button
            type="button"
            onClick={onPrev}
            className="absolute left-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 hover:bg-black/60"
            aria-label="Foto sebelumnya"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}
        {hasNext && (
          <button
            type="button"
            onClick={onNext}
            className="absolute right-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 hover:bg-black/60"
            aria-label="Foto berikutnya"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>
    </div>
  );
}
