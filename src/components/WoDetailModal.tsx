'use client';

import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  FolderOpen,
  Pencil,
  Trash2,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  formatFakeActivationSummary,
  formatKetText,
  formatRealBasicReport,
  formatRealEvidentSummary,
  getRecordReadiness,
} from '@/lib/formatters';
import {
  copyToClipboard,
  formatFolderDate,
  formatShortDateTime,
  STATUS_BADGE_STYLES,
} from '@/lib/ui';
import { downloadRecordPhotosZip } from '@/lib/zipExport';
import PhotoGallery from './PhotoGallery';
import { ExportPreferences, WO_STATUS_OPTIONS, WoPhotoItem, WoRecord, WoStatusTag } from '@/types/wo';

interface WoDetailModalProps {
  record: WoRecord | null;
  preferences: ExportPreferences;
  onClose: () => void;
  onEditFull: (record: WoRecord) => void;
  onStatusChange: (id: string, status: WoStatusTag) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onDeletePhoto: (record: WoRecord, photo: WoPhotoItem) => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export default function WoDetailModal({
  record,
  preferences,
  onClose,
  onEditFull,
  onStatusChange,
  onDelete,
  onDeletePhoto,
  onNotify,
}: WoDetailModalProps) {
  const [includeSnMac, setIncludeSnMac] = useState(preferences.includeSnMacByDefault);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!record) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [record, onClose]);

  if (!record) return null;

  const readiness = getRecordReadiness(record);
  const customerId = record.wa.customer_id || record.tg.subscription_id || '-';
  const namaCust = record.wa.nama_cust || record.tg.customer_name || '-';
  const hpCust = record.wa.hp_cust || record.tg.contact_number || '-';
  const cluster = record.wa.cluster || record.tg.cluster_name || '-';
  const address = record.wa.address || record.tg.service_address || '-';
  const statusStyle = STATUS_BADGE_STYLES[record.status_tag];

  const handleCopy = async (text: string, label: string) => {
    const ok = await copyToClipboard(text);
    onNotify(ok ? `${label} disalin ke clipboard!` : 'Gagal menyalin.', ok ? 'success' : 'error');
  };

  const handleDownloadZip = async () => {
    try {
      const count = await downloadRecordPhotosZip(record);
      onNotify(
        count > 0 ? `${count} foto WO ini diunduh sebagai ZIP.` : 'WO ini belum punya foto.',
        count > 0 ? 'success' : 'info'
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuat ZIP foto.', 'error');
    }
  };

  const photoCount = record.photos?.length || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] sm:items-stretch sm:justify-end">
      <div className="flex h-[94dvh] w-full flex-col rounded-t-3xl bg-white shadow-2xl animate-sheet-up sm:h-full sm:max-w-2xl sm:rounded-none">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 rounded-t-3xl border-b border-slate-200 px-4 py-3 pt-[max(12px,env(safe-area-inset-top))] sm:rounded-none sm:px-5 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900">
                {record.tg.wo_number || customerId}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
                {record.status_tag}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                {formatKetText(record.ket_type, record.customer_id_lama)}
              </span>
            </div>
            <p className="mt-1 truncate text-sm font-medium text-slate-700">
              {namaCust} • <span className="font-mono text-xs">{hpCust}</span>
            </p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <FolderOpen className="h-3 w-3" />
                {formatFolderDate(record.folder_date)}
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3 w-3" />
                {formatShortDateTime(record.updated_at)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup detail"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 pb-[max(20px,env(safe-area-inset-bottom))] sm:p-5">
          {/* Quick Status & Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Ubah Status:</span>
              <select
                value={record.status_tag}
                onChange={(e) => onStatusChange(record.id, e.target.value as WoStatusTag)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-base font-semibold text-slate-800 focus:border-sky-500 focus:outline-none sm:min-h-0 sm:text-xs"
              >
                {WO_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditFull(record);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Lengkap
              </button>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onDelete(record.id)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Konfirmasi Hapus
                </button>
              )}
            </div>
          </div>

          {/* Photo Gallery */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Dokumentasi Foto WO
              </h4>
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={photoCount === 0}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                ZIP Foto
              </button>
            </div>
            <PhotoGallery
              photos={record.photos || []}
              onDeletePhoto={(photo) => onDeletePhoto(record, photo)}
              onNotify={onNotify}
            />
          </div>

          {/* One-click Copy Section */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Export / Copy ke Chat
              </h4>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={includeSnMac}
                  onChange={(e) => setIncludeSnMac(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                />
                Sertakan SN ONT &amp; MAC ONT
              </label>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    formatRealBasicReport(record, {
                      includeSnMac,
                      includeRealCoords: preferences.includeRealCoordsInExport,
                      includeAltPhone: preferences.includeAltPhoneInExport,
                    }),
                    'Laporan Real (Format Dasar)'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                Copy Laporan Real
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopy(formatFakeActivationSummary(record), 'Ringkasan Fake / Aktivasi')
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-600"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                Copy Fake / Aktivasi
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopy(formatRealEvidentSummary(record), 'Laporan Evident Maintenance')
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                Copy Evident Detail
              </button>
            </div>
          </div>

          {/* Core Customer & Sales Info */}
          <div className="rounded-xl border border-slate-200 p-4">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Informasi Pelanggan, Sales &amp; Telegram WO
            </h4>
            <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
              <InfoRow label="Customer ID" value={customerId} mono />
              <InfoRow label="WO Number" value={record.tg.wo_number} mono />
              <InfoRow label="Ticket No" value={record.tg.ticket_no} mono />
              <InfoRow label="Request No" value={record.wa.request_no} mono />
              <InfoRow label="Sales" value={`${record.wa.sales_name || '-'} (${record.wa.sales_id || '-'})`} />
              <InfoRow label="HP Alternatif" value={record.wa.nomor_alternatif} mono />
              <InfoRow label="City / Area" value={record.wa.city || record.tg.area} />
              <InfoRow label="Cluster" value={cluster} />
              <InfoRow label="Produk" value={record.wa.produk} />
              <InfoRow label="Promo LIST" value={record.wa.promo_list} />
              <InfoRow
                label="Pembayaran"
                value={`${record.wa.pembayaran || '-'} • ${record.wa.payment_status || '-'} (${record.wa.payment_amount || '-'})`}
              />
              <InfoRow label="IKR / Slot" value={`${record.tg.ikr_date || '-'} / ${record.tg.slot_time || '-'}`} />
            </dl>
            <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5 text-xs">
              <div>
                <span className="font-medium text-slate-500">Alamat: </span>
                <span className="text-slate-800">{address}</span>
              </div>
              <div>
                <span className="font-medium text-slate-500">Homepass ID: </span>
                <span className="font-mono text-slate-800">{record.tg.homepass_id || '-'}</span>
              </div>
              <div>
                <span className="font-medium text-slate-500">FAT Label Auto: </span>
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono font-bold text-emerald-800">
                  {record.tg.fat_label || '-'}
                </span>
              </div>
              {record.wa.url_maps && (
                <div className="pt-1">
                  <a
                    href={record.wa.url_maps}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-sky-600 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka Google Maps
                  </a>
                </div>
              )}
              {record.wa.catatan_foto && (
                <div className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-700">
                  <strong className="text-slate-600">Catatan Foto WA:</strong>{' '}
                  {record.wa.catatan_foto}
                </div>
              )}
            </div>
          </div>

          {/* Fake vs Real Comparison */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900">DATA FAKE (Aktivasi)</span>
                {readiness.isFakeReady ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                )}
              </div>
              <dl className="space-y-1.5 text-xs">
                <InfoRow label="Koordinat Fake" value={record.fake.koordinat_fake} mono />
                <InfoRow label="FAT Fake" value={record.fake.fat_fake_label} mono />
                <InfoRow label="Foto Rumah Fake" value={record.fake.foto_rumah_fake_note} />
                <InfoRow
                  label="Foto FAT Berlabel"
                  value={record.fake.foto_fat_fake_labeled ? 'SUDAH BERLABEL' : 'BELUM BERLABEL'}
                />
                <InfoRow label="Catatan FAT Fake" value={record.fake.foto_fat_fake_note} />
              </dl>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">DATA REAL (Evident)</span>
                {readiness.isRealReady ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-rose-500" />
                )}
              </div>
              <dl className="space-y-1.5 text-xs">
                <InfoRow label="Koordinat Real" value={record.real.koordinat_real} mono />
                <InfoRow label="SN ONT" value={record.real.sn_ont} mono />
                <InfoRow label="MAC ONT" value={record.real.mac_ont} mono />
                <InfoRow label="Foto Rumah Real" value={record.real.foto_rumah_real_note} />
                <InfoRow label="Foto FAT Real" value={record.real.foto_fat_real_note} />
                <InfoRow
                  label="Checklist Evident"
                  value={`${readiness.checklistDoneCount}/4 selesai`}
                />
                <InfoRow label="Catatan Evident" value={record.real.catatan_evident} />
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
      <dd className={`text-slate-900 ${mono ? 'font-mono text-[11px]' : ''}`}>
        {value?.trim() ? value : '-'}
      </dd>
    </div>
  );
}
