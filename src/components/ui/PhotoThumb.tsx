'use client';

import React, { useEffect } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { resolvePhotoPreview } from '@/lib/photoService';
import { WoPhotoItem } from '@/types/wo';

interface PhotoThumbProps {
  photo: WoPhotoItem;
  className?: string;
  imgClassName?: string;
  onClick?: () => void;
}

export default function PhotoThumb({ photo, className = '', imgClassName = '', onClick }: PhotoThumbProps) {
  const [src, setSrc] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);
    setSrc(null);

    resolvePhotoPreview(photo)
      .then((url) => {
        if (!active) {
          if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
          return;
        }
        if (url?.startsWith('blob:')) objectUrl = url;
        setSrc(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photo]);

  const content = src && !failed ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={photo.name || photo.category}
      loading="lazy"
      className={`h-full w-full object-cover ${imgClassName}`}
      onError={() => setFailed(true)}
    />
  ) : (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-100 text-slate-400">
      <ImageIcon className="h-5 w-5" />
      <span className="px-1 text-center text-[9px] leading-tight">Tidak tersedia</span>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`group relative block overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200 ${className}`}
      >
        {content}
        <span className="absolute inset-0 bg-slate-900/0 transition group-hover:bg-slate-900/10" />
      </button>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200 ${className}`}>
      {content}
    </div>
  );
}
