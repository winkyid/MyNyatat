'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Pencil,
  Search,
} from 'lucide-react';
import {
  formatFakeActivationSummary,
  formatKetText,
  formatRealEvidentSummary,
  getRecordReadiness,
} from '@/lib/formatters';
import { copyToClipboard, formatFolderDateShort, formatFolderDay, STATUS_BADGE_STYLES } from '@/lib/ui';
import { WoRecord } from '@/types/wo';

interface TabRekapFakeRealProps {
  records: WoRecord[];
  onEditRecord: (record: WoRecord) => void;
  onQuickToggleFakeLabeled: (record: WoRecord, labeled: boolean) => Promise<void>;
  onQuickToggleChecklist: (
    record: WoRecord,
    key: keyof WoRecord['real']['checklist'],
    checked: boolean
  ) => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type ReadinessFilter = 'ALL' | 'MISSING_FAKE' | 'MISSING_REAL' | 'READY_BOTH';

export default function TabRekapFakeReal({
  records,
  onEditRecord,
  onQuickToggleFakeLabeled,
  onQuickToggleChecklist,
  onNotify,
}: TabRekapFakeRealProps) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<ReadinessFilter>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | string>('ALL');

  const folderDates = useMemo(() => {
    const map = new Map<string, number>();
    for (const record of records) {
      const key = record.folder_date || 'tanpa-tanggal';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (dateFilter !== 'ALL' && r.folder_date !== dateFilter) return false;
      const readiness = getRecordReadiness(r);
      if (filterMode === 'MISSING_FAKE' && readiness.isFakeReady) return false;
      if (filterMode === 'MISSING_REAL' && readiness.isRealReady) return false;
      if (filterMode === 'READY_BOTH' && (!readiness.isFakeReady || !readiness.isRealReady)) {
        return false;
      }

      if (!q) return true;
      return [
        r.tg.wo_number,
        r.wa.customer_id,
        r.tg.subscription_id,
        r.wa.nama_cust,
        r.tg.customer_name,
        r.tg.fat_label,
        r.tg.homepass_id,
        r.fake.fat_fake_label,
        r.real.sn_ont,
        r.real.mac_ont,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [records, search, filterMode, dateFilter]);

  const handleCopy = async (text: string, label: string) => {
    const ok = await copyToClipboard(text);
    onNotify(ok ? `${label} disalin!` : 'Gagal menyalin.', ok ? 'success' : 'error');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Rekap Perbandingan Data Fake vs Real &amp; Kode FAT
            </h2>
            <p className="text-xs text-slate-500">
              Cek kelengkapan aktivasi aplikasi internal (Fake) dan evident tim maintenance (Real) sebelum kirim laporan.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari WO, FAT, Customer ID, SN..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {(
            [
              ['ALL', 'Semua Tiket'],
              ['MISSING_FAKE', 'Data Fake Belum Lengkap'],
              ['MISSING_REAL', 'Evident Real Belum Lengkap'],
              ['READY_BOTH', 'Siap Lengkap (Fake & Real)'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterMode(key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                filterMode === key
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {folderDates.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <button
              type="button"
              onClick={() => setDateFilter('ALL')}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                dateFilter === 'ALL'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Semua Tanggal
            </button>
            {folderDates.map(([date, count]) => (
              <button
                key={date}
                type="button"
                onClick={() => setDateFilter(dateFilter === date ? 'ALL' : date)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                  dateFilter === date
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {date === 'tanpa-tanggal'
                  ? 'Tanpa Tanggal'
                  : `${formatFolderDay(date)}, ${formatFolderDateShort(date)}`}{' '}
                ({count})
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
          Tidak ada data WO pada filter ini.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((r) => {
            const readiness = getRecordReadiness(r);
            const customerId = r.wa.customer_id || r.tg.subscription_id || '-';
            const namaCust = r.wa.nama_cust || r.tg.customer_name || '-';
            const statusStyle = STATUS_BADGE_STYLES[r.status_tag];

            return (
              <div
                key={r.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {r.tg.wo_number || customerId}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">{namaCust}</span>
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                      ID: {customerId}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                      {formatKetText(r.ket_type, r.customer_id_lama)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                    >
                      {r.status_tag}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                      {r.folder_date || 'tanpa-tanggal'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {r.tg.fat_label && (
                      <span className="rounded-md bg-emerald-600 px-2.5 py-1 font-mono text-xs font-bold text-white">
                        {r.tg.fat_label}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditRecord(r)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                  </div>
                </div>

                {/* Homepass Strip */}
                {r.tg.homepass_id && (
                  <div className="border-b border-slate-100 bg-slate-50/30 px-4 py-1.5 font-mono text-[11px] text-slate-600">
                    Homepass: <span className="text-slate-900">{r.tg.homepass_id}</span>
                    {r.tg.fat_code_raw && (
                      <span className="ml-2 text-emerald-700">
                        (Segmen FAT: <strong>{r.tg.fat_code_raw}</strong>)
                      </span>
                    )}
                  </div>
                )}

                {/* Side by Side Comparison */}
                <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                  {/* FAKE SIDE */}
                  <div className="p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
                        DATA FAKE (Aktivasi App Internal)
                      </span>
                      <div className="flex items-center gap-2">
                        {readiness.isFakeReady ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" /> Siap
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            <AlertTriangle className="h-3 w-3" /> {readiness.fakeMissing.length} kurang
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(formatFakeActivationSummary(r), 'Ringkasan Fake')
                          }
                          className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-200"
                        >
                          <ClipboardCopy className="h-3 w-3" />
                          Copy Fake
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <CompareLine label="Koordinat Fake" value={r.fake.koordinat_fake} mono />
                      <CompareLine label="FAT Fake (WO/Sales)" value={r.fake.fat_fake_label} mono />
                      <CompareLine label="Foto Rumah Fake" value={r.fake.foto_rumah_fake_note} />
                      <CompareLine label="Catatan FAT Fake" value={r.fake.foto_fat_fake_note} />
                      <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5">
                        <input
                          type="checkbox"
                          checked={r.fake.foto_fat_fake_labeled}
                          onChange={(e) => onQuickToggleFakeLabeled(r, e.target.checked)}
                          className="h-4 w-4 rounded border-amber-400 text-amber-600"
                        />
                        <span className="font-semibold text-amber-950">
                          Foto FAT Fake Berlabel (Wajib)
                        </span>
                      </label>
                    </div>

                    {readiness.fakeMissing.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {readiness.fakeMissing.map((m) => (
                          <span
                            key={m}
                            className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700"
                          >
                            Kurang: {m}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* REAL SIDE */}
                  <div className="p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                        DATA REAL (Evident Maintenance Lokal)
                      </span>
                      <div className="flex items-center gap-2">
                        {readiness.isRealReady ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" /> Siap
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                            <AlertTriangle className="h-3 w-3" /> {readiness.realMissing.length} kurang
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(formatRealEvidentSummary(r), 'Laporan Evident Real')
                          }
                          className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-200"
                        >
                          <ClipboardCopy className="h-3 w-3" />
                          Copy Evident
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <CompareLine label="Koordinat Real" value={r.real.koordinat_real} mono />
                      <CompareLine label="SN ONT" value={r.real.sn_ont} mono />
                      <CompareLine label="MAC ONT" value={r.real.mac_ont} mono />
                      <CompareLine label="Foto Rumah Real" value={r.real.foto_rumah_real_note} />
                      <CompareLine label="Foto FAT Real" value={r.real.foto_fat_real_note} />
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
                      {(
                        [
                          ['foto_modem_belakang', 'Modem belakang'],
                          ['foto_kabel_dalam_rumah', 'Kabel dlm rumah'],
                          ['foto_penempatan_ont', 'Penempatan ONT'],
                          ['foto_jalur_kabel_fat', 'Jalur kabel FAT'],
                        ] as const
                      ).map(([k, label]) => (
                        <label
                          key={k}
                          className="flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1 hover:bg-emerald-50"
                        >
                          <input
                            type="checkbox"
                            checked={r.real.checklist[k]}
                            onChange={(e) => onQuickToggleChecklist(r, k, e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-emerald-400 text-emerald-600"
                          />
                          <span className="truncate text-slate-700">{label}</span>
                        </label>
                      ))}
                    </div>

                    {readiness.realMissing.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {readiness.realMissing.map((m) => (
                          <span
                            key={m}
                            className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700"
                          >
                            Kurang: {m}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CompareLine({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-1">
      <span className="shrink-0 text-slate-500">{label}:</span>
      <span
        className={`truncate text-right font-medium ${
          value?.trim() ? 'text-slate-900' : 'text-slate-300'
        } ${mono ? 'font-mono text-[11px]' : ''}`}
      >
        {value?.trim() || '-'}
      </span>
    </div>
  );
}
