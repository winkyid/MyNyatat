'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  ClipboardList,
  Database,
  FileSpreadsheet,
  HardDrive,
  Loader2,
  LogOut,
  MessageSquareShare,
  PlusCircle,
  Settings,
  Wifi,
} from 'lucide-react';
import {
  deleteWoRecord,
  fetchWoRecords,
  getAppwriteAccountSession,
  isAppwriteConfigured,
  isAppwriteUnauthorizedError,
  loginAppwriteEmail,
  logoutAppwriteSession,
  updateWoRecord,
  updateWoStatusOnly,
} from '@/lib/appwrite';
import { deleteStoredPhoto } from '@/lib/photoService';
import {
  DEFAULT_EXPORT_PREFERENCES,
  ExportPreferences,
  WoFormInput,
  WoPhotoItem,
  WoRecord,
  WoStatusTag,
} from '@/types/wo';
import TabExportChat from './TabExportChat';
import TabInputParser from './TabInputParser';
import TabRekapFakeReal from './TabRekapFakeReal';
import TabSettingsGuide from './TabSettingsGuide';
import TabWoList from './TabWoList';
import LoginScreen from './LoginScreen';
import WoDetailModal from './WoDetailModal';

type ActiveTab = 'input' | 'list' | 'rekap' | 'export' | 'settings';

const PREFS_KEY = 'mynyatat_export_preferences_v1';

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

function toFormInput(record: WoRecord): WoFormInput {
  return {
    folder_date: record.folder_date,
    status_tag: record.status_tag,
    ket_type: record.ket_type,
    customer_id_lama: record.customer_id_lama,
    wa: { ...record.wa },
    tg: { ...record.tg },
    fake: { ...record.fake },
    real: {
      ...record.real,
      checklist: { ...record.real.checklist },
    },
    photos: [...(record.photos || [])],
  };
}

export default function AppShell() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('input');
  const [records, setRecords] = useState<WoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataSource, setDataSource] = useState<'appwrite' | 'local'>('local');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [sessionUser, setSessionUser] = useState<{ email: string; name: string } | null>(null);

  const [editingRecord, setEditingRecord] = useState<WoRecord | null>(null);
  const [detailRecord, setDetailRecord] = useState<WoRecord | null>(null);

  const [preferences, setPreferences] = useState<ExportPreferences>(
    DEFAULT_EXPORT_PREFERENCES
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now();
      setToast({ id, message, type });
      setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 3600);
    },
    []
  );

  // Load saved preferences on client
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PREFS_KEY);
      if (saved) {
        setPreferences({
          ...DEFAULT_EXPORT_PREFERENCES,
          ...(JSON.parse(saved) as Partial<ExportPreferences>),
        });
      }
    } catch {
      // ignore invalid JSON
    }
  }, []);

  const handleUpdatePreferences = (next: ExportPreferences) => {
    setPreferences(next);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const configured = isAppwriteConfigured();
      if (configured) {
        const user = await getAppwriteAccountSession();
        setSessionUser(user);
        if (!user) {
          // Do not render the app at all until the user logs in.
          setNeedsAuth(true);
          setRecords([]);
          setDataSource('appwrite');
          return;
        }
      } else {
        setSessionUser(null);
      }

      setNeedsAuth(false);
      setAuthMessage(null);
      const res = await fetchWoRecords();
      setRecords(res.records);
      setDataSource(res.source);
    } catch (err: unknown) {
      if (isAppwriteUnauthorizedError(err)) {
        setNeedsAuth(true);
        setAuthMessage('Sesi login berakhir. Silakan masuk kembali untuk membuka data WO.');
        setRecords([]);
        setDataSource('appwrite');
      } else {
        const msg =
          err instanceof Error ? err.message : 'Gagal memuat data dari Appwrite.';
        setLoadError(msg);
        notify(`Gagal memuat data: ${msg}`, 'error');
      }
    } finally {
      setLoading(false);
      setAuthReady(true);
    }
  }, [notify]);

  const handleLogin = async (email: string, password: string) => {
    await loginAppwriteEmail(email, password);
    setAuthMessage(null);
    await loadRecords();
  };

  const handleQuickLogout = async () => {
    try {
      await logoutAppwriteSession();
    } finally {
      setSessionUser(null);
      setRecords([]);
      setEditingRecord(null);
      setDetailRecord(null);
      setNeedsAuth(true);
      setAuthMessage('Kamu sudah logout. Masuk kembali untuk membuka data WO.');
    }
  };

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleSavedRecord = (saved: WoRecord, isEdit: boolean) => {
    setRecords((prev) => {
      if (isEdit) {
        return prev.map((item) => (item.id === saved.id ? saved : item));
      }
      return [saved, ...prev];
    });
    if (isEdit) {
      setEditingRecord(null);
      setActiveTab('list');
    }
  };

  const handleStatusChange = async (id: string, status: WoStatusTag) => {
    const previous = records;
    setRecords((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status_tag: status, updated_at: new Date().toISOString() }
          : item
      )
    );
    if (detailRecord?.id === id) {
      setDetailRecord((curr) => (curr ? { ...curr, status_tag: status } : null));
    }

    try {
      await updateWoStatusOnly(id, status);
      notify(`Status diubah menjadi "${status}".`, 'success');
    } catch (err: unknown) {
      setRecords(previous);
      const msg = err instanceof Error ? err.message : 'Gagal mengubah status.';
      notify(msg, 'error');
    }
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      const target = records.find((item) => item.id === id);
      await deleteWoRecord(id);
      setRecords((prev) => prev.filter((item) => item.id !== id));
      setDetailRecord(null);
      if (target?.photos?.length) {
        await Promise.allSettled(target.photos.map((photo) => deleteStoredPhoto(photo)));
      }
      notify('WO berhasil dihapus.', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus WO.';
      notify(msg, 'error');
    }
  };

  const handleDeletePhoto = async (record: WoRecord, photo: WoPhotoItem) => {
    const nextPhotos = (record.photos || []).filter((item) => item.id !== photo.id);
    const nextInput: WoFormInput = { ...toFormInput(record), photos: nextPhotos };
    try {
      const { record: updated } = await updateWoRecord(record.id, nextInput);
      setRecords((prev) => prev.map((item) => (item.id === record.id ? updated : item)));
      if (detailRecord?.id === record.id) setDetailRecord(updated);
      await deleteStoredPhoto(photo);
      notify('Foto berhasil dihapus.', 'success');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus foto.', 'error');
    }
  };

  const handleQuickToggleFakeLabeled = async (record: WoRecord, labeled: boolean) => {
    const nextInput: WoFormInput = {
      ...toFormInput(record),
      fake: { ...record.fake, foto_fat_fake_labeled: labeled },
    };
    try {
      const { record: updated } = await updateWoRecord(record.id, nextInput);
      setRecords((prev) => prev.map((r) => (r.id === record.id ? updated : r)));
      notify(
        labeled ? 'Foto FAT Fake ditandai berlabel.' : 'Tanda berlabel FAT Fake dilepas.',
        'success'
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui.', 'error');
    }
  };

  const handleQuickToggleChecklist = async (
    record: WoRecord,
    key: keyof WoRecord['real']['checklist'],
    checked: boolean
  ) => {
    const nextInput: WoFormInput = {
      ...toFormInput(record),
      real: {
        ...record.real,
        checklist: { ...record.real.checklist, [key]: checked },
      },
    };
    try {
      const { record: updated } = await updateWoRecord(record.id, nextInput);
      setRecords((prev) => prev.map((r) => (r.id === record.id ? updated : r)));
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui checklist.', 'error');
    }
  };

  const tabs: Array<{
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'input',
      label: editingRecord ? 'Edit WO' : 'Input & Parser',
      shortLabel: 'Input',
      icon: <PlusCircle className="h-5 w-5" />,
    },
    {
      id: 'list',
      label: 'Daftar WO',
      shortLabel: 'Daftar',
      icon: <ClipboardList className="h-5 w-5" />,
      badge: records.length,
    },
    {
      id: 'rekap',
      label: 'Rekap Fake vs Real',
      shortLabel: 'Rekap',
      icon: <FileSpreadsheet className="h-5 w-5" />,
    },
    {
      id: 'export',
      label: 'Template & Export',
      shortLabel: 'Export',
      icon: <MessageSquareShare className="h-5 w-5" />,
    },
    {
      id: 'settings',
      label: 'Appwrite & Pengaturan',
      shortLabel: 'Setting',
      icon: <Settings className="h-5 w-5" />,
    },
  ];

  const sourceBadge = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
        dataSource === 'appwrite'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-amber-200 bg-amber-50 text-amber-800'
      }`}
    >
      {dataSource === 'appwrite' ? (
        <>
          <Database className="h-3.5 w-3.5" />
          Appwrite
        </>
      ) : (
        <>
          <HardDrive className="h-3.5 w-3.5" />
          Mode Lokal
        </>
      )}
    </span>
  );

  // Login gate: never render the app content before auth is verified.
  if (!authReady) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-950 text-white">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-2xl shadow-sky-500/30">
          <Wifi className="h-7 w-7" />
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Memeriksa sesi login...
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return <LoginScreen onLogin={handleLogin} message={authMessage} />;
  }

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-3 px-5 pb-5 pt-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/25">
            <Wifi className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold tracking-tight">MyNyatat FTTH</h1>
            <p className="truncate text-[11px] text-slate-500">Work Order Teknisi Wi-Fi</p>
          </div>
        </div>

        <div className="px-4">
          <button
            type="button"
            onClick={() => {
              setEditingRecord(null);
              setActiveTab('input');
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
          >
            <PlusCircle className="h-4 w-4" />
            Catat WO Baru
          </button>
        </div>

        <nav className="mt-5 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Menu
          </p>
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                  active
                    ? 'bg-sky-50 text-sky-800 ring-1 ring-sky-100'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                    active ? 'bg-sky-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {tab.icon}
                </span>
                <span className="min-w-0 flex-1 truncate">{tab.label}</span>
                {typeof tab.badge === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-sky-100 text-sky-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
                {active && <ChevronRight className="h-4 w-4 text-sky-500" />}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="mb-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:bg-slate-100"
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Sumber Data
              </span>
              {sourceBadge}
            </div>
            <p className="truncate text-[11px] text-slate-500">
              {dataSource === 'appwrite' ? 'Tersinkron ke Appwrite Cloud' : 'Tersimpan di browser ini'}
            </p>
          </button>
          {sessionUser ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-700">
                  {sessionUser.email}
                </p>
                <p className="text-[10px] text-slate-400">Login Appwrite</p>
              </div>
              <button
                type="button"
                onClick={handleQuickLogout}
                title="Logout Appwrite"
                className="rounded-lg p-2 text-slate-400 hover:bg-white hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <p className="px-1 text-[10px] leading-relaxed text-slate-400">
              Foto & data tersimpan otomatis. Login Appwrite opsional.
            </p>
          )}
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-3.5 pt-[env(safe-area-inset-top)]">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/20">
              <Wifi className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-tight">MyNyatat FTTH</h1>
              <p className="truncate text-[10px] text-slate-500">
                {dataSource === 'appwrite' ? 'Appwrite Cloud' : 'Mode Lokal (Demo)'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {sourceBadge}
            {sessionUser && (
              <button
                type="button"
                onClick={handleQuickLogout}
                title="Logout Appwrite"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl px-3.5 pb-28 pt-4 sm:px-6 sm:pt-6 lg:pb-10">
          {loadError && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <span>
                <strong>Error Koneksi Appwrite:</strong> {loadError}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
              >
                Cek Pengaturan
              </button>
            </div>
          )}

          {activeTab === 'input' && (
            <TabInputParser
              editingRecord={editingRecord}
              preferences={preferences}
              onSaved={handleSavedRecord}
              onCancelEdit={() => setEditingRecord(null)}
              onNotify={notify}
            />
          )}

          {activeTab === 'list' && (
            <TabWoList
              records={records}
              loading={loading}
              preferences={preferences}
              onRefresh={loadRecords}
              onGoToInput={() => {
                setEditingRecord(null);
                setActiveTab('input');
              }}
              onEditRecord={(r) => {
                setEditingRecord(r);
                setActiveTab('input');
              }}
              onSelectDetail={(r) => setDetailRecord(r)}
              onStatusChange={handleStatusChange}
              onNotify={notify}
            />
          )}

          {activeTab === 'rekap' && (
            <TabRekapFakeReal
              records={records}
              onEditRecord={(r) => {
                setEditingRecord(r);
                setActiveTab('input');
              }}
              onQuickToggleFakeLabeled={handleQuickToggleFakeLabeled}
              onQuickToggleChecklist={handleQuickToggleChecklist}
              onNotify={notify}
            />
          )}

          {activeTab === 'export' && (
            <TabExportChat records={records} preferences={preferences} onNotify={notify} />
          )}

          {activeTab === 'settings' && (
            <TabSettingsGuide
              preferences={preferences}
              onUpdatePreferences={handleUpdatePreferences}
              onConnectionUpdated={loadRecords}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="grid grid-cols-5">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 text-[10px] font-semibold transition ${
                  active ? 'text-sky-700' : 'text-slate-500 active:text-slate-800'
                }`}
              >
                <span
                  className={`relative flex h-8 w-8 items-center justify-center rounded-xl transition ${
                    active ? 'bg-sky-100 text-sky-700' : ''
                  }`}
                >
                  {tab.icon}
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span className="absolute -right-1 -top-1 min-w-[16px] rounded-full bg-sky-600 px-1 text-center text-[9px] font-bold leading-4 text-white">
                      {tab.badge > 99 ? '99' : tab.badge}
                    </span>
                  )}
                </span>
                <span className="truncate">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Detail Modal */}
      <WoDetailModal
        record={detailRecord}
        preferences={preferences}
        onClose={() => setDetailRecord(null)}
        onEditFull={(r) => {
          setEditingRecord(r);
          setActiveTab('input');
        }}
        onStatusChange={handleStatusChange}
        onDelete={handleDeleteRecord}
        onDeletePhoto={handleDeletePhoto}
        onNotify={notify}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed inset-x-3 bottom-[calc(72px+env(safe-area-inset-bottom))] z-[60] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:max-w-sm">
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xl ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-600 text-white'
                : toast.type === 'error'
                  ? 'border-rose-200 bg-rose-600 text-white'
                  : 'border-slate-700 bg-slate-900 text-white'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
