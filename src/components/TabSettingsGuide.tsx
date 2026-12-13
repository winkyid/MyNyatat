'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Database,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  PlugZap,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  AppwriteConfig,
  getActiveAppwriteConfig,
  getAppwriteAccountSession,
  getEnvAppwriteConfig,
  loginAppwriteEmail,
  logoutAppwriteSession,
  saveRuntimeAppwriteConfig,
  testAppwriteConnection,
  testAppwriteStorage,
} from '@/lib/appwrite';
import { SAMPLE_TELEGRAM_WO, SAMPLE_WA_TICKET } from '@/lib/samples';
import { copyToClipboard } from '@/lib/ui';
import {
  ExportPreferences,
  WO_STATUS_OPTIONS,
  WoStatusTag,
} from '@/types/wo';

interface TabSettingsGuideProps {
  preferences: ExportPreferences;
  onUpdatePreferences: (next: ExportPreferences) => void;
  onConnectionUpdated: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const APPWRITE_ATTRIBUTES: Array<{
  key: string;
  type: string;
  size: string;
  required: string;
  note: string;
}> = [
  { key: 'wo_number', type: 'String', size: '100', required: 'No', note: 'Nomor WO Telegram' },
  { key: 'customer_id', type: 'String', size: '100', required: 'No', note: 'Customer ID / Sub ID' },
  { key: 'nama_cust', type: 'String', size: '255', required: 'No', note: 'Nama customer' },
  { key: 'hp_cust', type: 'String', size: '100', required: 'No', note: 'Nomor HP customer' },
  { key: 'sales_name', type: 'String', size: '255', required: 'No', note: 'Nama sales' },
  { key: 'cluster', type: 'String', size: '255', required: 'No', note: 'Cluster / Perumahan' },
  { key: 'status_tag', type: 'String', size: '50', required: 'No', note: 'Default: In Progress' },
  { key: 'ket_type', type: 'String', size: '20', required: 'No', note: 'PSB atau CP (Default: PSB)' },
  { key: 'customer_id_lama', type: 'String', size: '100', required: 'No', note: 'Wajib diisi jika CP' },
  { key: 'fat_label', type: 'String', size: '150', required: 'No', note: 'Contoh: BTG-9.001 FAT.A08' },
  { key: 'koordinat_fake', type: 'String', size: '100', required: 'No', note: 'Koordinat aktivasi fake' },
  { key: 'koordinat_real', type: 'String', size: '100', required: 'No', note: 'Koordinat aktual lapangan' },
  { key: 'sn_ont', type: 'String', size: '150', required: 'No', note: 'Serial Number ONT' },
  { key: 'mac_ont', type: 'String', size: '150', required: 'No', note: 'MAC Address ONT' },
  { key: 'url_maps', type: 'String', size: '1000', required: 'No', note: 'Link Google Maps' },
  { key: 'wa_payload', type: 'String / Text', size: '65535', required: 'No', note: 'JSON lengkap tiket WA' },
  { key: 'tg_payload', type: 'String / Text', size: '65535', required: 'No', note: 'JSON lengkap WO Telegram' },
  { key: 'field_data', type: 'String / Text', size: '65535', required: 'No', note: 'JSON Data Fake, Real & Checklist' },
  { key: 'folder_date', type: 'String', size: '20', required: 'No', note: 'Folder tanggal WO YYYY-MM-DD (disarankan)' },
];

export default function TabSettingsGuide({
  preferences,
  onUpdatePreferences,
  onConnectionUpdated,
  onNotify,
}: TabSettingsGuideProps) {
  const [cfg, setCfg] = useState<AppwriteConfig>(() => getActiveAppwriteConfig());
  const envCfg = getEnvAppwriteConfig();
  const hasEnvConfig = Boolean(
    envCfg.projectId && envCfg.databaseId && envCfg.collectionId
  );

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [testingBucket, setTestingBucket] = useState(false);
  const [bucketResult, setBucketResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [sessionUser, setSessionUser] = useState<{
    email: string;
    name: string;
  } | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    getAppwriteAccountSession().then(setSessionUser);
  }, []);

  const handleTestConnection = async () => {
    setTesting(true);
    if (!hasEnvConfig) {
      saveRuntimeAppwriteConfig(cfg);
    }
    const res = await testAppwriteConnection(cfg);
    setTestResult({ ok: res.ok, message: res.message });
    setTesting(false);
    if (res.ok) {
      onConnectionUpdated();
      onNotify(res.message, 'success');
    } else {
      onNotify(res.message, 'error');
    }
  };

  const handleTestBucket = async () => {
    setTestingBucket(true);
    if (!hasEnvConfig) {
      saveRuntimeAppwriteConfig(cfg);
    }
    const res = await testAppwriteStorage(cfg);
    setBucketResult({ ok: res.ok, message: res.message });
    setTestingBucket(false);
    onNotify(res.message, res.ok ? 'success' : 'error');
  };

  const handleSaveRuntimeConfig = () => {
    saveRuntimeAppwriteConfig(cfg);
    onConnectionUpdated();
    onNotify('Konfigurasi Appwrite browser disimpan.', 'success');
  };

  const handleClearRuntimeConfig = () => {
    saveRuntimeAppwriteConfig(null);
    setCfg(getEnvAppwriteConfig());
    setTestResult(null);
    onConnectionUpdated();
    onNotify('Konfigurasi runtime browser dihapus.', 'info');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      await loginAppwriteEmail(loginEmail, loginPassword);
      const user = await getAppwriteAccountSession();
      setSessionUser(user);
      setLoginPassword('');
      onConnectionUpdated();
      onNotify('Login Appwrite berhasil!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login gagal.';
      onNotify(`Login gagal: ${msg}`, 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutAppwriteSession();
    setSessionUser(null);
    onConnectionUpdated();
    onNotify('Logout Appwrite selesai.', 'info');
  };

  const handleCopyKey = async (text: string) => {
    const ok = await copyToClipboard(text);
    onNotify(ok ? `Disalin: ${text}` : 'Gagal menyalin.', ok ? 'success' : 'error');
  };

  return (
    <div className="space-y-6">
      {/* 1. PREFERENSI DEFAULT & KONFIGURASI APPWRITE */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Default Preferences */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">
            Preferensi Default Aplikasi
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Disimpan otomatis di browser agar alur kerja harian lebih cepat.
          </p>

          <div className="mt-4 space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-medium text-slate-700">
                Status Tag Default untuk WO Baru
              </label>
              <select
                value={preferences.defaultStatusTag}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    defaultStatusTag: e.target.value as WoStatusTag,
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-sky-500 focus:outline-none"
              >
                {WO_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
              <div>
                <div className="font-medium text-slate-800">
                  Default: Sertakan SN ONT &amp; MAC ONT saat Copy Real
                </div>
                <div className="text-[11px] text-slate-500">
                  Otomatis menyalakan toggle SN/MAC di tab Input, Daftar WO, dan Export.
                </div>
              </div>
              <input
                type="checkbox"
                checked={preferences.includeSnMacByDefault}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    includeSnMacByDefault: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-sky-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
              <div>
                <div className="font-medium text-slate-800">
                  Sertakan Koordinat Real &amp; FAT saat Copy Laporan Real
                </div>
                <div className="text-[11px] text-slate-500">
                  Menambahkan baris Koordinat Real dan FAT di bawah KET.
                </div>
              </div>
              <input
                type="checkbox"
                checked={preferences.includeRealCoordsInExport}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    includeRealCoordsInExport: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-sky-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
              <div>
                <div className="font-medium text-slate-800">
                  Sertakan Nomor HP Alternatif di Laporan Real
                </div>
                <div className="text-[11px] text-slate-500">
                  Menampilkan HP alternatif di baris HP cust jika terdeteksi.
                </div>
              </div>
              <input
                type="checkbox"
                checked={preferences.includeAltPhoneInExport}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    includeAltPhoneInExport: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-sky-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
              <div>
                <div className="font-medium text-slate-800">
                  Auto-isi Koordinat Fake &amp; FAT Fake dari WO Telegram
                </div>
                <div className="text-[11px] text-slate-500">
                  Saat parse Telegram, langsung mengisi kolom Fake jika masih kosong.
                </div>
              </div>
              <input
                type="checkbox"
                checked={preferences.autoFillFakeFromTelegram}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    autoFillFakeFromTelegram: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-sky-600"
              />
            </label>
          </div>
        </div>

        {/* Appwrite Connection & Optional Login */}
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-rose-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Koneksi Backend Appwrite.io
                </h2>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  hasEnvConfig
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {hasEnvConfig ? 'Dari Env Vercel/.env' : 'Mode Runtime / Lokal'}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Endpoint
                </label>
                <input
                  type="text"
                  disabled={hasEnvConfig}
                  value={cfg.endpoint}
                  onChange={(e) => setCfg({ ...cfg, endpoint: e.target.value })}
                  placeholder="https://cloud.appwrite.io/v1"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[11px] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Project ID
                </label>
                <input
                  type="text"
                  disabled={hasEnvConfig}
                  value={cfg.projectId}
                  onChange={(e) => setCfg({ ...cfg, projectId: e.target.value })}
                  placeholder="67..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[11px] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Database ID
                </label>
                <input
                  type="text"
                  disabled={hasEnvConfig}
                  value={cfg.databaseId}
                  onChange={(e) => setCfg({ ...cfg, databaseId: e.target.value })}
                  placeholder="67..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[11px] disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">
                  Collection ID
                </label>
                <input
                  type="text"
                  disabled={hasEnvConfig}
                  value={cfg.collectionId}
                  onChange={(e) => setCfg({ ...cfg, collectionId: e.target.value })}
                  placeholder="wo_records"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[11px] disabled:bg-slate-50"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-medium text-slate-600">
                  Bucket ID Foto (Storage)
                </label>
                <input
                  type="text"
                  disabled={hasEnvConfig && Boolean(envCfg.bucketId)}
                  value={cfg.bucketId}
                  onChange={(e) => setCfg({ ...cfg, bucketId: e.target.value })}
                  placeholder="wo_photos"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[11px] disabled:bg-slate-50"
                />
                <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                  Bucket Appwrite Storage untuk foto WO. Jika kosong/tidak ada, foto otomatis
                  disimpan lokal di browser (IndexedDB).
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {testing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PlugZap className="h-3.5 w-3.5" />
                )}
                Test Koneksi Appwrite
              </button>
              <button
                type="button"
                onClick={handleTestBucket}
                disabled={testingBucket}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50"
              >
                {testingBucket ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5" />
                )}
                Test Bucket Foto
              </button>
              {!hasEnvConfig && (
                <>
                  <button
                    type="button"
                    onClick={handleSaveRuntimeConfig}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Simpan di Browser
                  </button>
                  <button
                    type="button"
                    onClick={handleClearRuntimeConfig}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50"
                  >
                    Reset
                  </button>
                </>
              )}
            </div>

            {testResult && (
              <div
                className={`mt-3 flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                  testResult.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}

            {bucketResult && (
              <div
                className={`mt-2 flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                  bucketResult.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {bucketResult.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{bucketResult.message}</span>
              </div>
            )}
          </div>

          {/* Optional Appwrite Auth */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-sky-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Opsional: Login Akun Appwrite (Jika Permission = Users)
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Jika di Appwrite Console kamu mengatur Permissions Collection ke{' '}
              <code className="rounded bg-slate-100 px-1">Users</code> agar hanya akunmu yang bisa akses data, login di sini.
            </p>

            {sessionUser ? (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                <div>
                  <span className="font-semibold text-emerald-900">
                    Login sebagai: {sessionUser.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 font-medium text-emerald-800 hover:bg-emerald-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            ) : (
              <form onSubmit={handleLogin} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Email user Appwrite"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Password"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={authLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {authLoading ? 'Masuk...' : 'Login Appwrite'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* 2. PANDUAN STEP-BY-STEP APPWRITE CONSOLE */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Panduan Setup Appwrite.io &amp; Vercel (Langkah demi Langkah Tanpa Ngoding)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Panduan lengkap ini juga tersedia di file <code className="rounded bg-slate-100 px-1">APPWRITE_SETUP.md</code> di root proyek.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-700">
            <h3 className="font-bold text-slate-900">Langkah 1 — Buat Project &amp; Web Platform</h3>
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>
                Login ke <strong>cloud.appwrite.io</strong> → klik <strong>Create Project</strong> (misal nama: <code className="rounded bg-white px-1">MyNyatat-WO</code>).
              </li>
              <li>
                Salin <strong>Project ID</strong> dan <strong>API Endpoint</strong> (<code className="rounded bg-white px-1">https://cloud.appwrite.io/v1</code>).
              </li>
              <li>
                Di menu <strong>Overview → Integrations / Platforms → Add Platform → Web App</strong>:
                <ul className="mt-1 list-disc pl-4">
                  <li>Hostname 1: <code className="rounded bg-white px-1">localhost</code> (untuk test lokal).</li>
                  <li>Hostname 2: <code className="rounded bg-white px-1">*.vercel.app</code> (atau domain Vercel kamu).</li>
                </ul>
              </li>
            </ol>

            <h3 className="pt-2 font-bold text-slate-900">Langkah 2 — Buat Database, Collection &amp; Permissions</h3>
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>
                Buka menu <strong>Databases → Create Database</strong> (misal ID/Nama: <code className="rounded bg-white px-1">wo_db</code>), salin <strong>Database ID</strong>.
              </li>
              <li>
                Klik <strong>Create Collection</strong> → isi Name: <code className="rounded bg-white px-1">wo_records</code> dan Collection ID: <code className="rounded bg-white px-1">wo_records</code>.
              </li>
              <li>
                Buka tab <strong>Settings → Permissions</strong> pada Collection tersebut:
                <ul className="mt-1 list-disc pl-4">
                  <li>
                    <strong>Opsi Cepat (Pribadi):</strong> Tambah Role <code className="rounded bg-white px-1">Any</code> → centang <strong>Create, Read, Update, Delete</strong>.
                  </li>
                  <li>
                    <strong>Opsi Aman (Disarankan jika link publik):</strong> Tambah Role <code className="rounded bg-white px-1">Users</code> (centang CRUD), lalu buat 1 akun di menu <strong>Auth → Users</strong> dan login lewat kotak Login di atas.
                  </li>
                </ul>
              </li>
            </ol>
          </div>

          <div className="space-y-3 rounded-xl border border-sky-100 bg-sky-50 p-4 text-xs text-slate-700">
            <h3 className="flex items-center gap-1.5 font-bold text-slate-900">
              <FolderOpen className="h-3.5 w-3.5 text-sky-600" />
              Langkah 3 — Buat Bucket Foto (Storage)
            </h3>
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>
                Buka menu <strong>Storage → Create Bucket</strong>, isi Bucket ID:{' '}
                <code className="rounded bg-white px-1">wo_photos</code> dan Name:{' '}
                <code className="rounded bg-white px-1">Foto WO</code>.
              </li>
              <li>
                Masuk tab <strong>Settings</strong> bucket:
                <ul className="mt-1 list-disc pl-4">
                  <li><strong>Maximum file size</strong>: 20 MB (foto sudah otomatis dikompres sebelum upload).</li>
                  <li><strong>Allowed file extensions</strong>: <code className="rounded bg-white px-1">jpg, jpeg, png, webp</code>.</li>
                  <li>
                    <strong>Permissions</strong>: samakan dengan collection — Role{' '}
                    <code className="rounded bg-white px-1">Any</code> atau{' '}
                    <code className="rounded bg-white px-1">Users</code> dengan Create, Read,
                    Update, Delete.
                  </li>
                  <li>Centang <strong>File security</strong> hanya jika memakai login Users.</li>
                </ul>
              </li>
              <li>
                Setelah bucket dibuat, isi <strong>Bucket ID</strong> di form koneksi di atas lalu
                tekan <strong>Test Bucket Foto</strong>.
              </li>
              <li>
                Appwrite Storage tidak punya folder fisik. Aplikasi menyimpan nama file berprefix
                tanggal (<code className="rounded bg-white px-1">2026-12-14__WO-123__rumah_real__...</code>) dan
                metadata <code className="rounded bg-white px-1">folder_date</code>. Folder fisik
                asli (YYYY-MM-DD/) dibentuk saat export ZIP.
              </li>
            </ol>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-700">
            <h3 className="font-bold text-slate-900">Langkah 4 — Buat Indexes &amp; Deploy ke Vercel</h3>
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>
                Setelah semua attribute di tabel bawah dibuat, buka tab <strong>Indexes → Create Index</strong>:
                <ul className="mt-1 list-disc pl-4">
                  <li><code className="rounded bg-white px-1">idx_status</code> → Type: <strong>Key</strong>, Attribute: <code className="rounded bg-white px-1">status_tag</code> (ASC)</li>
                  <li><code className="rounded bg-white px-1">idx_cust</code> → Type: <strong>Key</strong>, Attribute: <code className="rounded bg-white px-1">customer_id</code> (ASC)</li>
                  <li><code className="rounded bg-white px-1">idx_wo</code> → Type: <strong>Key</strong>, Attribute: <code className="rounded bg-white px-1">wo_number</code> (ASC)</li>
                  <li><code className="rounded bg-white px-1">idx_folder_date</code> → Type: <strong>Key</strong>, Attribute: <code className="rounded bg-white px-1">folder_date</code> (ASC)</li>
                </ul>
              </li>
              <li>
                Push kode proyek ini ke GitHub/GitLab/Bitbucket, lalu import di <strong>Vercel.com</strong>.
              </li>
              <li>
                Di Vercel → <strong>Settings → Environment Variables</strong>, tambahkan 5 variabel berikut:
                <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-slate-100">
{`NEXT_PUBLIC_APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
NEXT_PUBLIC_APPWRITE_PROJECT_ID=...
NEXT_PUBLIC_APPWRITE_DATABASE_ID=...
NEXT_PUBLIC_APPWRITE_COLLECTION_ID=wo_records
NEXT_PUBLIC_APPWRITE_BUCKET_ID=wo_photos`}
                </pre>
              </li>
              <li>Klik <strong>Deploy</strong> — selesai! Aplikasi siap dipakai dari HP maupun desktop.</li>
            </ol>
          </div>
        </div>

        {/* Attributes Table */}
        <div className="mt-5">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Daftar {APPWRITE_ATTRIBUTES.length} Attributes Collection <code className="rounded bg-slate-100 px-1">wo_records</code> (Klik nama untuk copy)
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Attribute Key</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Size</th>
                  <th className="px-3 py-2">Required</th>
                  <th className="px-3 py-2">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {APPWRITE_ATTRIBUTES.map((attr) => (
                  <tr key={attr.key} className="hover:bg-slate-50">
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => handleCopyKey(attr.key)}
                        className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-900 hover:bg-sky-100 hover:text-sky-800"
                      >
                        {attr.key}
                        <ClipboardCopy className="h-3 w-3 opacity-60" />
                      </button>
                    </td>
                    <td className="px-3 py-2 text-slate-700">{attr.type}</td>
                    <td className="px-3 py-2 font-mono text-slate-700">{attr.size}</td>
                    <td className="px-3 py-2 text-slate-600">{attr.required}</td>
                    <td className="px-3 py-2 text-slate-500">{attr.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 3. CONTOH FORMAT PARSER */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Contoh Format Tiket WA yang Didukung Parser
          </h3>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
            {SAMPLE_WA_TICKET}
          </pre>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Contoh Format WO Telegram &amp; Auto-Extract FAT
          </h3>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
            {SAMPLE_TELEGRAM_WO}
          </pre>
          <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
            <strong>Auto-Extract FAT:</strong>{' '}
            <code className="font-mono">PLK.100.0301.PLK.GR1124.BTG-9.001.A08.1156452</code> →{' '}
            segmen mentah <code className="font-mono font-bold">BTG-9.001.A08</code> → label{' '}
            <code className="rounded bg-emerald-600 px-1.5 py-0.5 font-mono font-bold text-white">
              BTG-9.001 FAT.A08
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}
