'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardCopy,
  Crosshair,
  Eraser,
  FileText,
  Loader2,
  MapPin,
  Save,
  Sparkles,
  UserPlus,
  Wand2,
  X,
} from 'lucide-react';
import { createWoRecord, updateWoRecord } from '@/lib/appwrite';
import {
  formatFakeActivationSummary,
  formatRealBasicReport,
} from '@/lib/formatters';
import {
  extractFatFromHomepass,
  parseTelegramWo,
  parseWaTicket,
} from '@/lib/parsers';
import { deleteStoredPhoto, persistPhotoDraft } from '@/lib/photoService';
import { SAMPLE_TELEGRAM_WO, SAMPLE_WA_TICKET } from '@/lib/samples';
import { copyToClipboard, formatFolderDate, STATUS_BADGE_STYLES } from '@/lib/ui';
import PhotoUploader from './PhotoUploader';
import {
  CHECKLIST_PHOTO_CATEGORIES,
  createEmptyWoInput,
  ExportPreferences,
  ExtraDetectedContact,
  FAKE_PHOTO_CATEGORIES,
  getOffsetDateKey,
  getTodayDateKey,
  REAL_PHOTO_CATEGORIES,
  WO_STATUS_OPTIONS,
  WoFormInput,
  WoPhotoItem,
  WoRecord,
} from '@/types/wo';

interface TabInputParserProps {
  editingRecord: WoRecord | null;
  preferences: ExportPreferences;
  onSaved: (record: WoRecord, isEdit: boolean) => void;
  onCancelEdit: () => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export default function TabInputParser({
  editingRecord,
  preferences,
  onSaved,
  onCancelEdit,
  onNotify,
}: TabInputParserProps) {
  const [form, setForm] = useState<WoFormInput>(() =>
    createEmptyWoInput(preferences.defaultStatusTag, '')
  );
  const [waDiagnostics, setWaDiagnostics] = useState<{
    matched: number;
    extraContacts: ExtraDetectedContact[];
    mapsCoords: string;
    warnings: string[];
  } | null>(null);
  const [tgDiagnostics, setTgDiagnostics] = useState<{
    matched: number;
    warnings: string[];
  } | null>(null);
  const [includeSnMacCopy, setIncludeSnMacCopy] = useState<boolean>(
    preferences.includeSnMacByDefault
  );
  const [saving, setSaving] = useState(false);
  const [savingNote, setSavingNote] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);
  const [showAllParsedFields, setShowAllParsedFields] = useState(true);

  useEffect(() => {
    // Fill the folder date on the client only to avoid SSR/build-date hydration mismatch.
    setForm((prev) =>
      prev.folder_date ? prev : { ...prev, folder_date: getTodayDateKey() }
    );
  }, []);

  useEffect(() => {
    if (editingRecord) {
      setForm({
        folder_date: editingRecord.folder_date || getTodayDateKey(),
        status_tag: editingRecord.status_tag,
        ket_type: editingRecord.ket_type,
        customer_id_lama: editingRecord.customer_id_lama,
        wa: { ...editingRecord.wa },
        tg: { ...editingRecord.tg },
        fake: { ...editingRecord.fake },
        real: {
          ...editingRecord.real,
          checklist: { ...editingRecord.real.checklist },
        },
        photos: [...(editingRecord.photos || [])],
      });
      setWaDiagnostics(null);
      setTgDiagnostics(null);
    }
  }, [editingRecord]);

  const updateWa = (field: keyof WoFormInput['wa'], value: string) => {
    setForm((prev) => ({
      ...prev,
      wa: { ...prev.wa, [field]: value },
    }));
  };

  const updateTg = (field: keyof WoFormInput['tg'], value: string) => {
    setForm((prev) => {
      const nextTg = { ...prev.tg, [field]: value };
      if (field === 'homepass_id') {
        const fat = extractFatFromHomepass(value);
        nextTg.fat_code_raw = fat.rawSegment;
        nextTg.fat_label = fat.formattedLabel;
      }
      return {
        ...prev,
        tg: nextTg,
      };
    });
  };

  const updateFake = <K extends keyof WoFormInput['fake']>(
    field: K,
    value: WoFormInput['fake'][K]
  ) => {
    setForm((prev) => ({
      ...prev,
      fake: { ...prev.fake, [field]: value },
    }));
  };

  const updateReal = <K extends keyof WoFormInput['real']>(
    field: K,
    value: WoFormInput['real'][K]
  ) => {
    setForm((prev) => ({
      ...prev,
      real: { ...prev.real, [field]: value },
    }));
  };

  const updateFolderDate = (value: string) => {
    setForm((prev) => ({
      ...prev,
      folder_date: value,
      photos: prev.photos.map((photo) => ({ ...photo, folder_date: value })),
    }));
  };

  const handlePhotosChange = (photos: WoPhotoItem[]) => {
    setForm((prev) => {
      const checklist = { ...prev.real.checklist };
      for (const photo of photos) {
        const entry = (
          Object.entries(CHECKLIST_PHOTO_CATEGORIES) as Array<
            [keyof typeof CHECKLIST_PHOTO_CATEGORIES, string]
          >
        ).find(([, category]) => category === photo.category);
        if (entry) {
          checklist[entry[0]] = true;
        }
      }
      return {
        ...prev,
        photos,
        real: { ...prev.real, checklist },
      };
    });
  };

  const getRecordLabel = (): string =>
    form.tg.wo_number.trim() ||
    form.wa.customer_id.trim() ||
    form.tg.subscription_id.trim() ||
    form.wa.nama_cust.trim() ||
    'WO-Baru';

  const handleParseWa = (overrideText?: string) => {
    const sourceText = overrideText ?? form.wa.raw_wa_text;
    const result = parseWaTicket(sourceText);

    setForm((prev) => {
      const mergedWa = {
        ...prev.wa,
        ...result.data,
        raw_wa_text: sourceText,
      };
      // Sinkronkan Customer ID dari Telegram jika WA kosong
      if (!mergedWa.customer_id && prev.tg.subscription_id) {
        mergedWa.customer_id = prev.tg.subscription_id;
      }
      return {
        ...prev,
        wa: mergedWa,
      };
    });

    setWaDiagnostics({
      matched: result.matchedFieldsCount,
      extraContacts: result.extraContacts,
      mapsCoords: result.extractedMapsCoords,
      warnings: result.warnings,
    });

    onNotify(`Tiket WA diparsing (${result.matchedFieldsCount} field terdeteksi).`, 'success');
  };

  const handleParseTg = (overrideText?: string) => {
    const sourceText = overrideText ?? form.tg.raw_tg_text;
    const result = parseTelegramWo(sourceText);

    setForm((prev) => {
      const mergedTg = {
        ...prev.tg,
        ...result.data,
        raw_tg_text: sourceText,
      };

      const nextWa = { ...prev.wa };
      if (!nextWa.customer_id && mergedTg.subscription_id) {
        nextWa.customer_id = mergedTg.subscription_id;
      }
      if (!nextWa.nama_cust && mergedTg.customer_name) {
        nextWa.nama_cust = mergedTg.customer_name;
      }
      if (!nextWa.hp_cust && mergedTg.contact_number) {
        nextWa.hp_cust = mergedTg.contact_number;
      }
      if (!nextWa.cluster && mergedTg.cluster_name) {
        nextWa.cluster = mergedTg.cluster_name;
      }
      if (!nextWa.address && mergedTg.service_address) {
        nextWa.address = mergedTg.service_address;
      }

      const nextFake = { ...prev.fake };
      if (preferences.autoFillFakeFromTelegram) {
        if (!nextFake.koordinat_fake && mergedTg.coordinates) {
          nextFake.koordinat_fake = mergedTg.coordinates;
        }
        if (!nextFake.fat_fake_label && mergedTg.fat_label) {
          nextFake.fat_fake_label = mergedTg.fat_label;
        }
      }

      return {
        ...prev,
        wa: nextWa,
        tg: mergedTg,
        fake: nextFake,
      };
    });

    setTgDiagnostics({
      matched: result.matchedFieldsCount,
      warnings: result.warnings,
    });

    onNotify(
      `Data WO Telegram diparsing (${result.matchedFieldsCount} field terdeteksi).`,
      'success'
    );
  };

  const handleGetGpsReal = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onNotify('Browser tidak mendukung GPS Geolocation.', 'error');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
        updateReal('koordinat_real', coords);
        setLocatingGps(false);
        onNotify(`Koordinat GPS terambil: ${coords}`, 'success');
      },
      (err) => {
        setLocatingGps(false);
        onNotify(`Gagal mengambil GPS: ${err.message}`, 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleResetForm = () => {
    setForm(createEmptyWoInput(preferences.defaultStatusTag));
    setWaDiagnostics(null);
    setTgDiagnostics(null);
    setSavingNote('');
    if (editingRecord) {
      onCancelEdit();
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (form.ket_type === 'CP' && !form.customer_id_lama.trim()) {
      onNotify('Untuk KET = CP (Cabut Pasang), Customer ID Lama wajib diisi!', 'error');
      return;
    }

    const hasIdentity =
      form.wa.customer_id.trim() ||
      form.tg.subscription_id.trim() ||
      form.tg.wo_number.trim() ||
      form.wa.nama_cust.trim();

    if (!hasIdentity) {
      onNotify('Isi minimal Customer ID, WO Number, atau Nama Customer sebelum menyimpan.', 'error');
      return;
    }

    setSaving(true);
    setSavingNote('Menyiapkan data...');
    const folderDate = form.folder_date || getTodayDateKey();
    const uploadedDrafts: WoPhotoItem[] = [];
    try {
      const recordLabel = getRecordLabel();
      const persistedPhotos: WoPhotoItem[] = [];
      const pendingCount = form.photos.filter((photo) => photo.pendingFile).length;

      for (let index = 0; index < form.photos.length; index += 1) {
        const photo = form.photos[index];
        if (photo.pendingFile) {
          setSavingNote(
            pendingCount > 1
              ? `Mengunggah foto ${index + 1}/${form.photos.length}...`
              : 'Mengunggah foto...'
          );
          const result = await persistPhotoDraft(photo, folderDate, recordLabel);
          if (result.warning) onNotify(result.warning, 'info');
          if (result.photo.storage === 'appwrite') uploadedDrafts.push(result.photo);
          persistedPhotos.push(result.photo);
        } else {
          persistedPhotos.push({ ...photo, folder_date: folderDate });
        }
      }

      const inputToSave: WoFormInput = { ...form, folder_date: folderDate, photos: persistedPhotos };
      setForm((prev) => ({ ...prev, photos: persistedPhotos }));
      setSavingNote('Menyimpan WO...');

      if (editingRecord) {
        const { record, source } = await updateWoRecord(editingRecord.id, inputToSave);
        const removedPhotos = (editingRecord.photos || []).filter(
          (oldPhoto) => !persistedPhotos.some((photo) => photo.id === oldPhoto.id)
        );
        await Promise.all(removedPhotos.map((photo) => deleteStoredPhoto(photo)));
        onSaved(record, true);
        onNotify(
          `WO berhasil diperbarui (${source === 'appwrite' ? 'Appwrite' : 'Lokal'}).`,
          'success'
        );
      } else {
        const { record, source } = await createWoRecord(inputToSave);
        onSaved(record, false);
        onNotify(
          `WO baru berhasil disimpan (${source === 'appwrite' ? 'Appwrite' : 'Lokal'}) dengan ${
            persistedPhotos.length
          } foto.`,
          'success'
        );
        handleResetForm();
      }
    } catch (err: unknown) {
      if (uploadedDrafts.length > 0) {
        await Promise.allSettled(uploadedDrafts.map((photo) => deleteStoredPhoto(photo)));
      }
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan WO.';
      onNotify(`Gagal menyimpan: ${msg}`, 'error');
    } finally {
      setSaving(false);
      setSavingNote('');
    }
  };

  const handleQuickCopyReal = async () => {
    const text = formatRealBasicReport(form, {
      includeSnMac: includeSnMacCopy,
      includeRealCoords: preferences.includeRealCoordsInExport,
      includeAltPhone: preferences.includeAltPhoneInExport,
    });
    const ok = await copyToClipboard(text);
    onNotify(ok ? 'Laporan Real disalin ke clipboard!' : 'Gagal menyalin teks.', ok ? 'success' : 'error');
  };

  const handleQuickCopyFake = async () => {
    const text = formatFakeActivationSummary(form);
    const ok = await copyToClipboard(text);
    onNotify(
      ok ? 'Ringkasan Fake / Aktivasi disalin ke clipboard!' : 'Gagal menyalin teks.',
      ok ? 'success' : 'error'
    );
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 pb-24 lg:pb-0">
      {editingRecord && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-indigo-600" />
            <span>
              Sedang mengedit WO:{' '}
              <strong className="font-mono">
                {editingRecord.tg.wo_number || editingRecord.wa.customer_id || editingRecord.id}
              </strong>{' '}
              ({editingRecord.wa.nama_cust || editingRecord.tg.customer_name || '-'})
            </span>
          </div>
          <button
            type="button"
            onClick={handleResetForm}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-indigo-300 bg-white px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
          >
            <X className="h-3.5 w-3.5" />
            Batal Edit &amp; Buat Baru
          </button>
        </div>
      )}

      {/* FOLDER TANGGAL & QUICK META */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-slate-900">
              {editingRecord ? 'Edit Work Order' : 'Catat Work Order Baru'}
            </h2>
            <p className="text-xs text-slate-500">
              Paste tiket, lengkapi data Fake/Real, lalu simpan ke folder tanggal.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            {form.photos.length} foto • {form.status_tag}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <CalendarDays className="h-3.5 w-3.5 text-sky-600" />
              Folder Tanggal WO &amp; Foto
            </label>
            <input
              type="date"
              value={form.folder_date}
              onChange={(e) => updateFolderDate(e.target.value || getTodayDateKey())}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 sm:py-2 sm:text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => updateFolderDate(getTodayDateKey())}
              className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition ${
                form.folder_date === getTodayDateKey()
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Hari ini
            </button>
            <button
              type="button"
              onClick={() => updateFolderDate(getOffsetDateKey(-1))}
              className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition ${
                form.folder_date === getOffsetDateKey(-1)
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Kemarin
            </button>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Folder aktif:{' '}
          <strong className="font-semibold text-slate-700">{formatFolderDate(form.folder_date)}</strong>{' '}
          — WO dan foto akan dikelompokkan ke tanggal ini.
        </p>
      </div>

      {/* SECTION 1: DUAL PASTE ZONES */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* WA Ticket Paste */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                1. Paste Tiket WhatsApp (Format Acak)
              </h2>
              <p className="text-xs text-slate-500">
                Mendukung nama/HP di luar blok, link Maps, &amp; catatan foto rumah.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  updateWa('raw_wa_text', SAMPLE_WA_TICKET);
                  handleParseWa(SAMPLE_WA_TICKET);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Contoh WA
              </button>
              <button
                type="button"
                onClick={() => updateWa('raw_wa_text', '')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleParseWa()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Parse WA
              </button>
            </div>
          </div>

          <textarea
            rows={8}
            value={form.wa.raw_wa_text}
            onChange={(e) => updateWa('raw_wa_text', e.target.value)}
            placeholder="Paste teks tiket dari grup WA di sini (termasuk Nama;/No;/Zakh +62.../link Maps/catatan foto)..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />

          {waDiagnostics && (
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {waDiagnostics.matched} field WA terdeteksi
                </span>
                {waDiagnostics.mapsCoords && (
                  <button
                    type="button"
                    onClick={() => {
                      updateReal('koordinat_real', waDiagnostics.mapsCoords);
                      onNotify(`Koordinat Real diisi dari Maps: ${waDiagnostics.mapsCoords}`, 'info');
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-medium text-sky-700 hover:bg-sky-100"
                  >
                    <MapPin className="h-3 w-3" />
                    Pakai Koordinat Maps ({waDiagnostics.mapsCoords}) → Real
                  </button>
                )}
              </div>

              {waDiagnostics.extraContacts.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs">
                  <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-900">
                    <UserPlus className="h-3.5 w-3.5" />
                    Kontak Tambahan / Luar Blok Terdeteksi:
                  </div>
                  <div className="space-y-1.5">
                    {waDiagnostics.extraContacts.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 rounded bg-white/80 px-2 py-1"
                      >
                        <span className="font-mono text-[11px] text-slate-700">
                          {c.name ? `${c.name} — ` : ''}
                          {c.phone || '(tanpa no)'}
                        </span>
                        <div className="flex gap-1">
                          {c.name && (
                            <button
                              type="button"
                              onClick={() => updateWa('nama_cust', c.name)}
                              className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                            >
                              Set Nama Utama
                            </button>
                          )}
                          {c.phone && (
                            <>
                              <button
                                type="button"
                                onClick={() => updateWa('hp_cust', c.phone)}
                                className="rounded bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800 hover:bg-sky-200"
                              >
                                Set HP Utama
                              </button>
                              <button
                                type="button"
                                onClick={() => updateWa('nomor_alternatif', c.phone)}
                                className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-200"
                              >
                                Set Alt
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {waDiagnostics.warnings.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {waDiagnostics.warnings.map((w, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      {w}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Telegram WO Paste */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                2. Paste Data WO Telegram (Seragam)
              </h2>
              <p className="text-xs text-slate-500">
                Auto-extract FAT code dari Homepass ID &amp; isi koordinat/FAT fake awal.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  updateTg('raw_tg_text', SAMPLE_TELEGRAM_WO);
                  handleParseTg(SAMPLE_TELEGRAM_WO);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Contoh Telegram
              </button>
              <button
                type="button"
                onClick={() => updateTg('raw_tg_text', '')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleParseTg()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Parse Telegram
              </button>
            </div>
          </div>

          <textarea
            rows={8}
            value={form.tg.raw_tg_text}
            onChange={(e) => updateTg('raw_tg_text', e.target.value)}
            placeholder="Paste teks Data WO dari Telegram di sini (WO Number, Subscription ID, Coordinates, Homepass ID, dll)..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {form.tg.fat_label ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
                <span className="font-semibold">FAT Auto-Extract:</span>
                <span className="rounded bg-emerald-600 px-2 py-0.5 font-mono font-bold text-white">
                  {form.tg.fat_label}
                </span>
                <span className="font-mono text-[11px] text-emerald-700">
                  ({form.tg.fat_code_raw})
                </span>
              </div>
            ) : (
              <span className="text-xs text-slate-400">
                Kode FAT otomatis muncul setelah Homepass ID terdeteksi.
              </span>
            )}

            {tgDiagnostics && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {tgDiagnostics.matched} field Telegram terdeteksi
              </span>
            )}
          </div>

          {tgDiagnostics && tgDiagnostics.warnings.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tgDiagnostics.warnings.map((w, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {w}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: EDITABLE PARSED FIELDS */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              3. Verifikasi &amp; Edit Manual Field Tiket (WA + WO Telegram)
            </h3>
            <p className="text-xs text-slate-500">
              Field yang terlewat parser bisa langsung dilengkapi di sini sebelum disimpan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllParsedFields((v) => !v)}
            className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            {showAllParsedFields ? 'Ringkas Field' : 'Tampilkan Semua Field'}
          </button>
        </div>

        {showAllParsedFields && (
          <div className="grid grid-cols-1 gap-6 p-4 lg:grid-cols-2">
            {/* WA Fields */}
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Data Tiket WhatsApp
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FieldInput label="Sales Id" value={form.wa.sales_id} onChange={(v) => updateWa('sales_id', v)} />
                <FieldInput label="Sales Name" value={form.wa.sales_name} onChange={(v) => updateWa('sales_name', v)} />
                <FieldInput label="Nama Customer" value={form.wa.nama_cust} onChange={(v) => updateWa('nama_cust', v)} />
                <FieldInput label="HP Customer" value={form.wa.hp_cust} onChange={(v) => updateWa('hp_cust', v)} />
                <FieldInput label="Nomor Alternatif" value={form.wa.nomor_alternatif} onChange={(v) => updateWa('nomor_alternatif', v)} />
                <FieldInput label="Customer ID" value={form.wa.customer_id} onChange={(v) => updateWa('customer_id', v)} mono />
                <FieldInput label="Request No" value={form.wa.request_no} onChange={(v) => updateWa('request_no', v)} mono />
                <FieldInput label="Request Date" value={form.wa.request_date} onChange={(v) => updateWa('request_date', v)} />
                <FieldInput label="City" value={form.wa.city} onChange={(v) => updateWa('city', v)} />
                <FieldInput label="Cluster" value={form.wa.cluster} onChange={(v) => updateWa('cluster', v)} />
                <FieldInput label="Produk" value={form.wa.produk} onChange={(v) => updateWa('produk', v)} />
                <FieldInput label="Promo LIST" value={form.wa.promo_list} onChange={(v) => updateWa('promo_list', v)} />
                <FieldInput label="Pembayaran" value={form.wa.pembayaran} onChange={(v) => updateWa('pembayaran', v)} />
                <FieldInput label="Payment Status" value={form.wa.payment_status} onChange={(v) => updateWa('payment_status', v)} />
                <FieldInput label="Payment Amount" value={form.wa.payment_amount} onChange={(v) => updateWa('payment_amount', v)} />
                <FieldInput label="Payment Date" value={form.wa.payment_date} onChange={(v) => updateWa('payment_date', v)} />
              </div>
              <FieldInput label="Address" value={form.wa.address} onChange={(v) => updateWa('address', v)} />
              <FieldInput label="Link Google Maps" value={form.wa.url_maps} onChange={(v) => updateWa('url_maps', v)} mono />
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Catatan Foto / Patokan (dari WA)
                </label>
                <textarea
                  rows={2}
                  value={form.wa.catatan_foto}
                  onChange={(e) => updateWa('catatan_foto', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Telegram WO Fields */}
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Data WO Telegram
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FieldInput label="WO Number" value={form.tg.wo_number} onChange={(v) => updateTg('wo_number', v)} mono />
                <FieldInput label="Subscription ID" value={form.tg.subscription_id} onChange={(v) => updateTg('subscription_id', v)} mono />
                <FieldInput label="Coordinates (WO)" value={form.tg.coordinates} onChange={(v) => updateTg('coordinates', v)} mono />
                <FieldInput label="Ticket No" value={form.tg.ticket_no} onChange={(v) => updateTg('ticket_no', v)} mono />
                <FieldInput label="Task Type" value={form.tg.task_type} onChange={(v) => updateTg('task_type', v)} />
                <FieldInput label="Task Status" value={form.tg.task_status} onChange={(v) => updateTg('task_status', v)} />
                <FieldInput label="Team" value={form.tg.team} onChange={(v) => updateTg('team', v)} />
                <FieldInput label="IKR Date" value={form.tg.ikr_date} onChange={(v) => updateTg('ikr_date', v)} />
                <FieldInput label="Slot Time" value={form.tg.slot_time} onChange={(v) => updateTg('slot_time', v)} />
                <FieldInput label="Area" value={form.tg.area} onChange={(v) => updateTg('area', v)} />
                <FieldInput label="Cluster Name" value={form.tg.cluster_name} onChange={(v) => updateTg('cluster_name', v)} />
                <FieldInput label="Customer Name (TG)" value={form.tg.customer_name} onChange={(v) => updateTg('customer_name', v)} />
                <FieldInput label="Contact Number (TG)" value={form.tg.contact_number} onChange={(v) => updateTg('contact_number', v)} />
                <FieldInput label="FAT Label (Auto)" value={form.tg.fat_label} onChange={(v) => updateTg('fat_label', v)} mono />
              </div>
              <FieldInput
                label="Homepass ID (Raw — edit untuk auto-extract ulang FAT)"
                value={form.tg.homepass_id}
                onChange={(v) => updateTg('homepass_id', v)}
                mono
              />
              <FieldInput
                label="Service Address"
                value={form.tg.service_address}
                onChange={(v) => updateTg('service_address', v)}
              />
            </div>
          </div>
        )}
      </div>

      {/* SECTION 3: DATA FAKE VS DATA REAL */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* DATA FAKE */}
        <div className="rounded-xl border-2 border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <span className="inline-block rounded bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Data Fake — Aktivasi App Internal
              </span>
              <p className="mt-1 text-xs text-amber-900/80">
                Untuk kebutuhan aktivasi aplikasi internal perusahaan yang terkunci / rawan miss sales.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">Koordinat Fake</label>
                {form.tg.coordinates && (
                  <button
                    type="button"
                    onClick={() => updateFake('koordinat_fake', form.tg.coordinates)}
                    className="text-[11px] font-medium text-amber-700 underline hover:text-amber-900"
                  >
                    Ambil dari WO Telegram
                  </button>
                )}
              </div>
              <input
                type="text"
                value={form.fake.koordinat_fake}
                onChange={(e) => updateFake('koordinat_fake', e.target.value)}
                placeholder="-2.209500, 113.916200"
                className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">
                  Label / Catatan FAT Fake (Inputan WO / Miss Sales)
                </label>
                {form.tg.fat_label && (
                  <button
                    type="button"
                    onClick={() => updateFake('fat_fake_label', form.tg.fat_label)}
                    className="text-[11px] font-medium text-amber-700 underline hover:text-amber-900"
                  >
                    Samakan dg FAT Auto ({form.tg.fat_label})
                  </button>
                )}
              </div>
              <input
                type="text"
                value={form.fake.fat_fake_label}
                onChange={(e) => updateFake('fat_fake_label', e.target.value)}
                placeholder="Misal: BTG-9.001 FAT.A08 (atau kode miss dari sales)"
                className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Catatan Foto Rumah Fake
              </label>
              <input
                type="text"
                value={form.fake.foto_rumah_fake_note}
                onChange={(e) => updateFake('foto_rumah_fake_note', e.target.value)}
                placeholder="Misal: Foto rumah sesuai titik map sales / keterangan"
                className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="rounded-lg border border-amber-300 bg-white p-3">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={form.fake.foto_fat_fake_labeled}
                  onChange={(e) => updateFake('foto_fat_fake_labeled', e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <span>Foto FAT Fake (Wajib Berlabel)</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        form.fake.foto_fat_fake_labeled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {form.fake.foto_fat_fake_labeled ? 'SUDAH BERLABEL' : 'BELUM BERLABEL'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Centang jika foto FAT untuk aktivasi sudah diberi label teks/watermark sesuai FAT WO.
                  </p>
                </div>
              </label>
              <input
                type="text"
                value={form.fake.foto_fat_fake_note}
                onChange={(e) => updateFake('foto_fat_fake_note', e.target.value)}
                placeholder="Catatan foto FAT fake (misal: Sudah dilabel BTG-9.001 FAT.A08)"
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <PhotoUploader
              categories={FAKE_PHOTO_CATEGORIES}
              photos={form.photos}
              folderDate={form.folder_date}
              tone="fake"
              onPhotosChange={handlePhotosChange}
              onNotify={onNotify}
            />
          </div>
        </div>

        {/* DATA REAL */}
        <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <span className="inline-block rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Data Real — Laporan Evident Maintenance
              </span>
              <p className="mt-1 text-xs text-emerald-900/80">
                Data lapangan aktual untuk evident tim maintenance lokal.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-700">Koordinat Real</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGetGpsReal}
                    disabled={locatingGps}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 underline hover:text-emerald-900 disabled:opacity-50"
                  >
                    <Crosshair className="h-3 w-3" />
                    {locatingGps ? 'Mengambil GPS...' : 'Ambil GPS HP'}
                  </button>
                  {form.fake.koordinat_fake && (
                    <button
                      type="button"
                      onClick={() => updateReal('koordinat_real', form.fake.koordinat_fake)}
                      className="text-[11px] font-medium text-slate-600 underline hover:text-slate-900"
                    >
                      Samakan dg Fake
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={form.real.koordinat_real}
                onChange={(e) => updateReal('koordinat_real', e.target.value)}
                placeholder="-2.209812, 113.916542"
                className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">SN ONT</label>
                <input
                  type="text"
                  value={form.real.sn_ont}
                  onChange={(e) => updateReal('sn_ont', e.target.value.toUpperCase())}
                  placeholder="ZTEGC1234567"
                  className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">MAC ONT</label>
                <input
                  type="text"
                  value={form.real.mac_ont}
                  onChange={(e) => updateReal('mac_ont', e.target.value.toUpperCase())}
                  placeholder="AA:BB:CC:DD:EE:FF"
                  className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Foto Rumah Real (Catatan/Link)
                </label>
                <input
                  type="text"
                  value={form.real.foto_rumah_real_note}
                  onChange={(e) => updateReal('foto_rumah_real_note', e.target.value)}
                  placeholder="Rumah cat hijau, sudah foto tampak depan"
                  className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Foto FAT Real (Catatan/Port)
                </label>
                <input
                  type="text"
                  value={form.real.foto_fat_real_note}
                  onChange={(e) => updateReal('foto_fat_real_note', e.target.value)}
                  placeholder="FAT A08 port 3, OPM -18.5 dBm"
                  className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-white p-3">
              <div className="mb-2 text-xs font-semibold text-slate-800">
                Checklist Dokumentasi Lapangan (Evident)
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    ['foto_modem_belakang', 'Foto modem belakang'],
                    ['foto_kabel_dalam_rumah', 'Foto kabel dalam rumah'],
                    ['foto_penempatan_ont', 'Foto penempatan ONT'],
                    ['foto_jalur_kabel_fat', 'Foto jalur kabel dalam FAT'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-emerald-50"
                  >
                    <input
                      type="checkbox"
                      checked={form.real.checklist[key]}
                      onChange={(e) =>
                        updateReal('checklist', {
                          ...form.real.checklist,
                          [key]: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <input
                type="text"
                value={form.real.catatan_evident}
                onChange={(e) => updateReal('catatan_evident', e.target.value)}
                placeholder="Catatan evident tambahan (redaman, panjang dropcore, kendala tiang, dll)..."
                className="mt-2.5 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <PhotoUploader
              categories={REAL_PHOTO_CATEGORIES}
              photos={form.photos}
              folderDate={form.folder_date}
              tone="real"
              onPhotosChange={handlePhotosChange}
              onNotify={onNotify}
            />
          </div>
        </div>
      </div>

      {/* SECTION 4: KET (PSB / CP), STATUS TAG, SAVE & QUICK COPY */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* KET */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Keterangan (KET)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, ket_type: 'PSB' }))}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  form.ket_type === 'PSB'
                    ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                PSB (Pemasangan Baru)
              </button>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, ket_type: 'CP' }))}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  form.ket_type === 'CP'
                    ? 'border-violet-600 bg-violet-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                CP (Cabut Pasang)
              </button>
            </div>

            {form.ket_type === 'CP' && (
              <div className="mt-3">
                <label className="mb-1 block text-xs font-semibold text-violet-800">
                  Customer ID Lama (Wajib untuk CP) *
                </label>
                <input
                  type="text"
                  required
                  value={form.customer_id_lama}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, customer_id_lama: e.target.value }))
                  }
                  placeholder="Masukkan Customer ID lama..."
                  className="w-full rounded-lg border border-violet-300 bg-violet-50/40 px-3 py-2 font-mono text-xs text-slate-900 focus:border-violet-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* STATUS TAG */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Status Tag WO
            </label>
            <div className="grid grid-cols-2 gap-2">
              {WO_STATUS_OPTIONS.map((status) => {
                const active = form.status_tag === status;
                const style = STATUS_BADGE_STYLES[status];
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, status_tag: status }))}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? `${style.bg} ${style.text} ${style.border} ring-2 ring-slate-900/10`
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                    <span className="truncate">{status}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* QUICK COPY & SAVE */}
          <div className="flex flex-col justify-between gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Copy Cepat Langsung</span>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={includeSnMacCopy}
                    onChange={(e) => setIncludeSnMacCopy(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                  />
                  Sertakan SN &amp; MAC ONT
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleQuickCopyReal}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Copy Real
                </button>
                <button
                  type="button"
                  onClick={handleQuickCopyFake}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Copy Fake
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving
                ? savingNote || 'Menyimpan...'
                : editingRecord
                  ? 'Simpan Perubahan WO'
                  : 'Simpan WO ke Database'}
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE STICKY SAVE BAR */}
      <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 border-t border-slate-200 bg-white/95 px-3 py-2.5 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold text-slate-800">
              {form.photos.length} foto • {formatFolderDate(form.folder_date)}
            </p>
            <p className="truncate text-[10px] text-slate-500">
              {saving ? savingNote : 'Foto diunggah otomatis saat simpan'}
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? 'Proses...' : editingRecord ? 'Simpan' : 'Simpan WO'}
          </button>
        </div>
      </div>
    </form>
  );
}

function FieldInput({
  label,
  value,
  onChange,
  mono = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  mono?: boolean;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-sky-500 focus:outline-none ${
          mono ? 'font-mono' : ''
        }`}
      />
    </div>
  );
}
