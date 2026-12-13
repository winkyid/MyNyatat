'use client';

import React, { useMemo, useState } from 'react';
import { CheckSquare, ClipboardCopy, Square } from 'lucide-react';
import {
  formatFakeActivationSummary,
  formatRealBasicReport,
  formatRealEvidentSummary,
} from '@/lib/formatters';
import { copyToClipboard, STATUS_BADGE_STYLES } from '@/lib/ui';
import { ExportPreferences, WO_STATUS_OPTIONS, WoRecord, WoStatusTag } from '@/types/wo';

interface TabExportChatProps {
  records: WoRecord[];
  preferences: ExportPreferences;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type ExportFormatMode = 'real_basic' | 'fake_activation' | 'real_evident';

export default function TabExportChat({
  records,
  preferences,
  onNotify,
}: TabExportChatProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    records[0] ? [records[0].id] : []
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | WoStatusTag>('ALL');
  const [formatMode, setFormatMode] = useState<ExportFormatMode>('real_basic');
  const [includeSnMac, setIncludeSnMac] = useState(preferences.includeSnMacByDefault);
  const [includeRealCoords, setIncludeRealCoords] = useState(
    preferences.includeRealCoordsInExport
  );
  const [includeAltPhone, setIncludeAltPhone] = useState(
    preferences.includeAltPhoneInExport
  );

  const visibleRecords = useMemo(() => {
    if (statusFilter === 'ALL') return records;
    return records.filter((r) => r.status_tag === statusFilter);
  }, [records, statusFilter]);

  const selectedRecords = useMemo(() => {
    const idSet = new Set(selectedIds);
    return records.filter((r) => idSet.has(r.id));
  }, [records, selectedIds]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllVisible = () => {
    setSelectedIds(visibleRecords.map((r) => r.id));
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const previewText = useMemo(() => {
    if (selectedRecords.length === 0) return '';
    return selectedRecords
      .map((record) => {
        if (formatMode === 'fake_activation') {
          return formatFakeActivationSummary(record);
        }
        if (formatMode === 'real_evident') {
          return formatRealEvidentSummary(record);
        }
        return formatRealBasicReport(record, {
          includeSnMac,
          includeRealCoords,
          includeAltPhone,
        });
      })
      .join('\n\n=========================\n\n');
  }, [selectedRecords, formatMode, includeSnMac, includeRealCoords, includeAltPhone]);

  const handleCopy = async () => {
    if (!previewText) {
      onNotify('Pilih minimal 1 WO untuk disalin.', 'error');
      return;
    }
    const ok = await copyToClipboard(previewText);
    onNotify(
      ok
        ? `${selectedRecords.length} laporan berhasil disalin ke clipboard!`
        : 'Gagal menyalin ke clipboard.',
      ok ? 'success' : 'error'
    );
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: WO Selector */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Pilih WO untuk Export ({selectedRecords.length} dipilih)
            </h2>
            <p className="text-xs text-slate-500">
              Centang 1 atau beberapa WO sekaligus.
            </p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={selectAllVisible}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Pilih Semua
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Kosongkan
            </button>
          </div>
        </div>

        {/* Status filter */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
              statusFilter === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Semua ({records.length})
          </button>
          {WO_STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                statusFilter === st
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="max-h-[500px] space-y-2 overflow-y-auto pr-1">
          {visibleRecords.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
              Belum ada WO tersedia pada filter ini.
            </div>
          ) : (
            visibleRecords.map((r) => {
              const checked = selectedIds.includes(r.id);
              const style = STATUS_BADGE_STYLES[r.status_tag];
              const customerId = r.wa.customer_id || r.tg.subscription_id || '-';
              const namaCust = r.wa.nama_cust || r.tg.customer_name || '-';

              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleSelect(r.id)}
                  className={`flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left transition ${
                    checked
                      ? 'border-sky-500 bg-sky-50/60'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {r.tg.wo_number || customerId}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.bg} ${style.text} ${style.border}`}
                      >
                        {r.status_tag}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs font-medium text-slate-700">
                      {namaCust} • ID: {customerId}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
                      <span>{r.ket_type}</span>
                      {r.tg.fat_label && (
                        <span className="font-mono font-semibold text-emerald-700">
                          • {r.tg.fat_label}
                        </span>
                      )}
                      {r.real.sn_ont && <span>• SN: {r.real.sn_ont}</span>}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Template Options & Live Preview */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Preview Template Chat Siap Kirim (WA / Telegram)
          </h2>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!previewText}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <ClipboardCopy className="h-4 w-4" />
            Copy ke Clipboard
          </button>
        </div>

        {/* Format Mode Tabs */}
        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setFormatMode('real_basic')}
            className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
              formatMode === 'real_basic'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Laporan Real (Dasar)
          </button>
          <button
            type="button"
            onClick={() => setFormatMode('fake_activation')}
            className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
              formatMode === 'fake_activation'
                ? 'border-amber-500 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Ringkasan Fake / Aktivasi
          </button>
          <button
            type="button"
            onClick={() => setFormatMode('real_evident')}
            className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
              formatMode === 'real_evident'
                ? 'border-sky-600 bg-sky-50 text-sky-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Evident Maintenance Detail
          </button>
        </div>

        {/* Toggle Options for Real Basic */}
        {formatMode === 'real_basic' && (
          <div className="mb-3 flex flex-wrap gap-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <label className="flex cursor-pointer items-center gap-1.5 font-medium">
              <input
                type="checkbox"
                checked={includeSnMac}
                onChange={(e) => setIncludeSnMac(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
              />
              Sertakan SN ONT &amp; MAC ONT
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={includeRealCoords}
                onChange={(e) => setIncludeRealCoords(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
              />
              Sertakan Koordinat Real &amp; FAT
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={includeAltPhone}
                onChange={(e) => setIncludeAltPhone(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
              />
              Sertakan HP Alternatif
            </label>
          </div>
        )}

        <textarea
          readOnly
          rows={18}
          value={
            previewText ||
            'Pilih minimal satu WO di sebelah kiri untuk melihat hasil format chat...'
          }
          className="w-full rounded-xl border border-slate-200 bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
        />
      </div>
    </div>
  );
}
