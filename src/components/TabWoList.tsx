'use client';

import React, { useMemo, useState } from 'react';
import {
  Archive,
  Camera,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  Download,
  Eye,
  Filter,
  FolderOpen,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  formatFakeActivationSummary,
  formatKetText,
  formatRealBasicReport,
  getRecordReadiness,
} from '@/lib/formatters';
import {
  copyToClipboard,
  formatFolderDate,
  formatFolderDateShort,
  formatFolderDay,
  formatShortDateTime,
  STATUS_BADGE_STYLES,
} from '@/lib/ui';
import { buildPhotosZip, downloadBlob } from '@/lib/zipExport';
import {
  ExportPreferences,
  KetType,
  WO_STATUS_OPTIONS,
  WoRecord,
  WoStatusTag,
} from '@/types/wo';

interface TabWoListProps {
  records: WoRecord[];
  loading: boolean;
  preferences: ExportPreferences;
  onRefresh: () => void;
  onGoToInput: () => void;
  onEditRecord: (record: WoRecord) => void;
  onSelectDetail: (record: WoRecord) => void;
  onStatusChange: (id: string, status: WoStatusTag) => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export default function TabWoList({
  records,
  loading,
  preferences,
  onRefresh,
  onGoToInput,
  onEditRecord,
  onSelectDetail,
  onStatusChange,
  onNotify,
}: TabWoListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | WoStatusTag>('ALL');
  const [ketFilter, setKetFilter] = useState<'ALL' | KetType>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | string>('ALL');
  const [includeSnMac, setIncludeSnMac] = useState(preferences.includeSnMacByDefault);
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(new Set());
  const [zipLoading, setZipLoading] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map: Record<'ALL' | WoStatusTag, number> = {
      ALL: records.length,
      'In Progress': 0,
      Pending: 0,
      'Pending Aktivasi Only': 0,
      'Sudah Terpasang': 0,
    };
    for (const r of records) {
      if (map[r.status_tag] !== undefined) {
        map[r.status_tag] += 1;
      }
    }
    return map;
  }, [records]);

  const folderDates = useMemo(() => {
    const map = new Map<string, number>();
    for (const record of records) {
      const key = record.folder_date || 'tanpa-tanggal';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, count]) => ({ date, count }));
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== 'ALL' && r.status_tag !== statusFilter) return false;
      if (ketFilter !== 'ALL' && r.ket_type !== ketFilter) return false;
      if (dateFilter !== 'ALL' && r.folder_date !== dateFilter) return false;
      if (!q) return true;

      const haystack = [
        r.wa.customer_id,
        r.tg.subscription_id,
        r.tg.wo_number,
        r.tg.ticket_no,
        r.wa.nama_cust,
        r.tg.customer_name,
        r.wa.hp_cust,
        r.wa.nomor_alternatif,
        r.wa.address,
        r.tg.service_address,
        r.wa.cluster,
        r.tg.cluster_name,
        r.wa.sales_name,
        r.wa.sales_id,
        r.tg.fat_label,
        r.fake.fat_fake_label,
        r.real.sn_ont,
        r.real.mac_ont,
        r.customer_id_lama,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [records, searchQuery, statusFilter, ketFilter, dateFilter]);

  const groups = useMemo(() => {
    const map = new Map<string, WoRecord[]>();
    for (const record of filteredRecords) {
      const key = record.folder_date || 'tanpa-tanggal';
      const list = map.get(key) || [];
      list.push(record);
      map.set(key, list);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, items]) => ({
        date,
        records: items,
        photoCount: items.reduce((sum, r) => sum + (r.photos?.length || 0), 0),
      }));
  }, [filteredRecords]);

  const toggleFolder = (date: string) => {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  const handleOneClickCopy = async (record: WoRecord, mode: 'real' | 'fake') => {
    const text =
      mode === 'real'
        ? formatRealBasicReport(record, {
            includeSnMac,
            includeRealCoords: preferences.includeRealCoordsInExport,
            includeAltPhone: preferences.includeAltPhoneInExport,
          })
        : formatFakeActivationSummary(record);

    const ok = await copyToClipboard(text);
    onNotify(
      ok
        ? mode === 'real'
          ? 'Laporan Real disalin!'
          : 'Ringkasan Fake/Aktivasi disalin!'
        : 'Gagal menyalin ke clipboard.',
      ok ? 'success' : 'error'
    );
  };

  const handleDownloadZip = async (items: WoRecord[], key: string, label: string) => {
    const withPhotos = items.filter((record) => (record.photos?.length || 0) > 0);
    if (withPhotos.length === 0) {
      onNotify('Belum ada foto pada pilihan ini.', 'info');
      return;
    }
    setZipLoading(key);
    try {
      const result = await buildPhotosZip(withPhotos);
      downloadBlob(
        result.blob,
        key === 'ALL' ? result.fileName : `MyNyatat-Foto-${label}.zip`
      );
      onNotify(`${result.photoCount} foto diexport ke ZIP (folder per tanggal).`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuat ZIP foto.', 'error');
    } finally {
      setZipLoading(null);
    }
  };

  const activeDateLabel =
    dateFilter === 'ALL' ? 'Semua Tanggal' : formatFolderDate(dateFilter);

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`rounded-2xl border p-3 text-left transition ${
            statusFilter === 'ALL'
              ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <div className="text-[11px] font-medium opacity-75">Total WO</div>
          <div className="mt-0.5 text-xl font-extrabold">{counts.ALL}</div>
        </button>

        {WO_STATUS_OPTIONS.map((status) => {
          const active = statusFilter === status;
          const style = STATUS_BADGE_STYLES[status];
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(active ? 'ALL' : status)}
              className={`rounded-2xl border p-3 text-left transition ${
                active
                  ? `${style.bg} ${style.text} ${style.border} ring-2 ring-slate-900/10`
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium">
                <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                <span className="truncate">{status}</span>
              </div>
              <div className="mt-0.5 text-xl font-extrabold">{counts[status]}</div>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Customer ID, WO, nama, HP, alamat, FAT..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-base text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 sm:py-2 sm:text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs">
                <Filter className="ml-1.5 h-3.5 w-3.5 text-slate-400" />
                {(['ALL', 'PSB', 'CP'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKetFilter(k)}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 font-semibold transition ${
                      ketFilter === k
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {k === 'ALL' ? 'Semua KET' : k}
                  </button>
                ))}
              </div>

              <label className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 text-xs text-slate-700 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={includeSnMac}
                  onChange={(e) => setIncludeSnMac(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                />
                + SN/MAC
              </label>

              <button
                type="button"
                onClick={() =>
                  handleDownloadZip(
                    filteredRecords,
                    dateFilter === 'ALL' ? 'ALL' : dateFilter,
                    dateFilter === 'ALL' ? 'semua' : dateFilter
                  )
                }
                disabled={zipLoading !== null}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {zipLoading === 'ALL' || (dateFilter !== 'ALL' && zipLoading === dateFilter) ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                ZIP Foto
              </button>

              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                type="button"
                onClick={onGoToInput}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Input WO
              </button>
            </div>
          </div>

          {/* Date folder chips */}
          <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 no-scrollbar">
            <button
              type="button"
              onClick={() => setDateFilter('ALL')}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                dateFilter === 'ALL'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Semua Tanggal ({records.length})
            </button>
            {folderDates.map(({ date, count }) => {
              const active = dateFilter === date;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setDateFilter(active ? 'ALL' : date)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {date === 'tanpa-tanggal'
                    ? 'Tanpa Tanggal'
                    : `${formatFolderDay(date)}, ${formatFolderDateShort(date)}`}{' '}
                  ({count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <FolderOpen className="h-3.5 w-3.5 text-sky-600" />
              {activeDateLabel} • {filteredRecords.length} WO
            </span>
            <span>{groups.length} folder</span>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredRecords.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Archive className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            {records.length === 0
              ? 'Belum ada data Work Order tersimpan.'
              : 'Tidak ada WO yang cocok dengan pencarian / filter saat ini.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {records.length === 0
              ? 'Mulai dengan paste tiket WA & data WO Telegram di tab Input & Parser.'
              : 'Coba ubah kata kunci, tanggal, atau reset filter status.'}
          </p>
          {records.length === 0 && (
            <button
              type="button"
              onClick={onGoToInput}
              className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" />
              Buat WO Baru
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const collapsed = collapsedFolders.has(group.date);
            return (
              <section
                key={group.date}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                {/* Folder header */}
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleFolder(group.date)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                      <FolderOpen className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <span className="truncate">{formatFolderDate(group.date)}</span>
                        {collapsed ? (
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <span>{group.records.length} WO</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-0.5">
                          <Camera className="h-3 w-3" />
                          {group.photoCount} foto
                        </span>
                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                          {group.date}
                        </span>
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadZip(group.records, group.date, group.date)}
                    disabled={zipLoading !== null || group.photoCount === 0}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    {zipLoading === group.date ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    ZIP folder
                  </button>
                </div>

                {!collapsed && (
                  <>
                    {/* Mobile / Tablet Card View */}
                    <div className="space-y-3 p-3 lg:hidden">
                      {group.records.map((r) => {
                        const customerId = r.wa.customer_id || r.tg.subscription_id || '-';
                        const namaCust = r.wa.nama_cust || r.tg.customer_name || '-';
                        const hpCust = r.wa.hp_cust || r.tg.contact_number || '-';
                        const cluster = r.wa.cluster || r.tg.cluster_name || '-';
                        const style = STATUS_BADGE_STYLES[r.status_tag];
                        const readiness = getRecordReadiness(r);
                        const photoCount = r.photos?.length || 0;

                        return (
                          <div
                            key={r.id}
                            className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-xs font-bold text-slate-900">
                                    {r.tg.wo_number || customerId}
                                  </span>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                                    {formatKetText(r.ket_type, r.customer_id_lama)}
                                  </span>
                                  {r.tg.fat_label && (
                                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                                      {r.tg.fat_label}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 text-sm font-semibold text-slate-900">
                                  {namaCust}
                                </div>
                                <div className="font-mono text-xs text-slate-500">
                                  {hpCust} • ID: {customerId}
                                </div>
                              </div>

                              <select
                                value={r.status_tag}
                                onChange={(e) =>
                                  onStatusChange(r.id, e.target.value as WoStatusTag)
                                }
                                className={`min-h-[36px] max-w-[130px] rounded-lg border px-2 py-1 text-[11px] font-semibold ${style.bg} ${style.text} ${style.border}`}
                              >
                                {WO_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="mt-2 text-xs text-slate-600">
                              <div>
                                <span className="font-medium text-slate-800">{cluster}</span> •
                                Sales: {r.wa.sales_name || '-'}
                              </div>
                              <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                {r.wa.address || r.tg.service_address || '-'}
                              </div>
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span
                                className={`rounded-full px-2 py-0.5 font-medium ${
                                  readiness.isFakeReady
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-50 text-rose-700'
                                }`}
                              >
                                Fake: {readiness.isFakeReady ? 'Lengkap' : `${readiness.fakeMissing.length} kurang`}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 font-medium ${
                                  readiness.isRealReady
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                Evident: {readiness.checklistDoneCount}/4
                              </span>
                              {photoCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 font-medium text-sky-700">
                                  <Camera className="h-3 w-3" />
                                  {photoCount} foto
                                </span>
                              )}
                              <span className="ml-auto text-[10px] text-slate-400">
                                {formatShortDateTime(r.updated_at)}
                              </span>
                            </div>

                            <div className="mt-3 grid grid-cols-4 gap-1.5 border-t border-slate-100 pt-2.5">
                              <button
                                type="button"
                                onClick={() => handleOneClickCopy(r, 'real')}
                                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                <ClipboardCopy className="h-3 w-3" />
                                Real
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOneClickCopy(r, 'fake')}
                                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-amber-50 px-2 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                              >
                                <ClipboardCopy className="h-3 w-3" />
                                Fake
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditRecord(r)}
                                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => onSelectDetail(r)}
                                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-slate-900 px-2 text-[11px] font-semibold text-white hover:bg-slate-800"
                              >
                                <Eye className="h-3 w-3" />
                                Detail
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table View */}
                    <div className="hidden overflow-hidden lg:block">
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-200 text-xs">
                          <thead className="bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="px-4 py-3">WO &amp; Customer ID</th>
                              <th className="px-4 py-3">Pelanggan &amp; Sales</th>
                              <th className="px-4 py-3">Cluster &amp; FAT</th>
                              <th className="px-4 py-3">KET</th>
                              <th className="px-4 py-3">Status Tag</th>
                              <th className="px-4 py-3">Kesiapan</th>
                              <th className="px-4 py-3 text-right">Aksi Cepat</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {group.records.map((r) => {
                              const customerId = r.wa.customer_id || r.tg.subscription_id || '-';
                              const namaCust = r.wa.nama_cust || r.tg.customer_name || '-';
                              const hpCust = r.wa.hp_cust || r.tg.contact_number || '-';
                              const cluster = r.wa.cluster || r.tg.cluster_name || '-';
                              const style = STATUS_BADGE_STYLES[r.status_tag];
                              const readiness = getRecordReadiness(r);
                              const photoCount = r.photos?.length || 0;

                              return (
                                <tr key={r.id} className="hover:bg-slate-50/80">
                                  <td className="px-4 py-3 align-top">
                                    <div className="font-mono font-bold text-slate-900">
                                      {r.tg.wo_number || '-'}
                                    </div>
                                    <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                                      ID: {customerId}
                                    </div>
                                    <div className="mt-0.5 text-[10px] text-slate-400">
                                      {formatShortDateTime(r.updated_at)}
                                    </div>
                                  </td>

                                  <td className="px-4 py-3 align-top">
                                    <div className="font-semibold text-slate-900">{namaCust}</div>
                                    <div className="font-mono text-[11px] text-slate-600">{hpCust}</div>
                                    <div className="mt-0.5 text-[11px] text-slate-500">
                                      Sales: {r.wa.sales_name || '-'}
                                    </div>
                                  </td>

                                  <td className="px-4 py-3 align-top">
                                    <div className="font-medium text-slate-800">{cluster}</div>
                                    <div className="mt-1 flex flex-wrap items-center gap-1">
                                      {r.tg.fat_label ? (
                                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                                          {r.tg.fat_label}
                                        </span>
                                      ) : (
                                        <span className="text-[11px] text-slate-400">FAT: -</span>
                                      )}
                                      {r.wa.url_maps && (
                                        <a
                                          href={r.wa.url_maps}
                                          target="_blank"
                                          rel="noreferrer"
                                          title="Buka Google Maps"
                                          className="inline-flex items-center text-sky-600 hover:text-sky-800"
                                        >
                                          <MapPin className="h-3.5 w-3.5" />
                                        </a>
                                      )}
                                      {photoCount > 0 && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                                          <Camera className="h-3 w-3" />
                                          {photoCount}
                                        </span>
                                      )}
                                    </div>
                                  </td>

                                  <td className="px-4 py-3 align-top">
                                    <span
                                      className={`inline-block rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                                        r.ket_type === 'CP'
                                          ? 'bg-violet-100 text-violet-800'
                                          : 'bg-sky-50 text-sky-700'
                                      }`}
                                    >
                                      {r.ket_type}
                                    </span>
                                    {r.ket_type === 'CP' && (
                                      <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                                        Lama: {r.customer_id_lama || '-'}
                                      </div>
                                    )}
                                  </td>

                                  <td className="px-4 py-3 align-top">
                                    <select
                                      value={r.status_tag}
                                      onChange={(e) =>
                                        onStatusChange(r.id, e.target.value as WoStatusTag)
                                      }
                                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold focus:outline-none ${style.bg} ${style.text} ${style.border}`}
                                    >
                                      {WO_STATUS_OPTIONS.map((opt) => (
                                        <option key={opt} value={opt}>
                                          {opt}
                                        </option>
                                      ))}
                                    </select>
                                  </td>

                                  <td className="px-4 py-3 align-top">
                                    <div className="space-y-1 text-[11px]">
                                      <div
                                        className={
                                          readiness.isFakeReady
                                            ? 'text-emerald-700'
                                            : 'text-amber-700'
                                        }
                                      >
                                        Fake: {readiness.isFakeReady ? 'Siap' : 'Belum lengkap'}
                                      </div>
                                      <div
                                        className={
                                          readiness.isRealReady
                                            ? 'text-emerald-700'
                                            : 'text-slate-600'
                                        }
                                      >
                                        Evident: {readiness.checklistDoneCount}/4 • SN:{' '}
                                        {r.real.sn_ont ? 'OK' : '-'}
                                      </div>
                                    </div>
                                  </td>

                                  <td className="px-4 py-3 text-right align-top">
                                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleOneClickCopy(r, 'real')}
                                        title="Copy Laporan Real (Format Dasar)"
                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100"
                                      >
                                        <ClipboardCopy className="h-3.5 w-3.5" />
                                        Real
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOneClickCopy(r, 'fake')}
                                        title="Copy Ringkasan Fake / Aktivasi"
                                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
                                      >
                                        <ClipboardCopy className="h-3.5 w-3.5" />
                                        Fake
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onEditRecord(r)}
                                        title="Edit WO"
                                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onSelectDetail(r)}
                                        title="Lihat Detail"
                                        className="rounded-lg bg-slate-900 p-1.5 text-white hover:bg-slate-800"
                                      >
                                        <Eye className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
