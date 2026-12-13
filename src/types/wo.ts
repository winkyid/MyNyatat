export type WoStatusTag =
  | 'Sudah Terpasang'
  | 'In Progress'
  | 'Pending'
  | 'Pending Aktivasi Only';

export type KetType = 'PSB' | 'CP';

export type PhotoCategory =
  | 'foto_rumah_fake'
  | 'foto_fat_fake'
  | 'foto_rumah_real'
  | 'foto_fat_real'
  | 'foto_modem_belakang'
  | 'foto_kabel_dalam_rumah'
  | 'foto_penempatan_ont'
  | 'foto_jalur_kabel_fat';

export const PHOTO_CATEGORY_META: Record<
  PhotoCategory,
  { label: string; group: 'FAKE' | 'REAL'; shortName: string }
> = {
  foto_rumah_fake: {
    label: 'Foto Rumah Fake',
    group: 'FAKE',
    shortName: 'rumah_fake',
  },
  foto_fat_fake: {
    label: 'Foto FAT Fake (Berlabel)',
    group: 'FAKE',
    shortName: 'fat_fake_berlabel',
  },
  foto_rumah_real: {
    label: 'Foto Rumah Real',
    group: 'REAL',
    shortName: 'rumah_real',
  },
  foto_fat_real: {
    label: 'Foto FAT Real',
    group: 'REAL',
    shortName: 'fat_real',
  },
  foto_modem_belakang: {
    label: 'Foto Modem Belakang',
    group: 'REAL',
    shortName: 'modem_belakang',
  },
  foto_kabel_dalam_rumah: {
    label: 'Foto Kabel Dalam Rumah',
    group: 'REAL',
    shortName: 'kabel_dalam_rumah',
  },
  foto_penempatan_ont: {
    label: 'Foto Penempatan ONT',
    group: 'REAL',
    shortName: 'penempatan_ont',
  },
  foto_jalur_kabel_fat: {
    label: 'Foto Jalur Kabel Dalam FAT',
    group: 'REAL',
    shortName: 'jalur_kabel_fat',
  },
};

export interface WoPhotoItem {
  id: string;
  fileId: string; // Appwrite Storage $id (empty in offline/local mode)
  category: PhotoCategory;
  name: string;
  folder_date: string; // YYYY-MM-DD
  mimeType: string;
  size: number;
  createdAt: string;
  storage?: 'appwrite' | 'local';
  /** Only present while a photo is still being drafted before save. */
  pendingFile?: File;
  /** Legacy offline preview (kept for backward compatibility). */
  localDataUrl?: string;
}

export const CHECKLIST_PHOTO_CATEGORIES: Record<
  keyof EvidentChecklist,
  PhotoCategory
> = {
  foto_modem_belakang: 'foto_modem_belakang',
  foto_kabel_dalam_rumah: 'foto_kabel_dalam_rumah',
  foto_penempatan_ont: 'foto_penempatan_ont',
  foto_jalur_kabel_fat: 'foto_jalur_kabel_fat',
};

export const FAKE_PHOTO_CATEGORIES: PhotoCategory[] = [
  'foto_rumah_fake',
  'foto_fat_fake',
];

export const REAL_PHOTO_CATEGORIES: PhotoCategory[] = [
  'foto_rumah_real',
  'foto_fat_real',
  'foto_modem_belakang',
  'foto_kabel_dalam_rumah',
  'foto_penempatan_ont',
  'foto_jalur_kabel_fat',
];

export function getPhotoCategoryLabel(category: PhotoCategory): string {
  return PHOTO_CATEGORY_META[category]?.label || category;
}

export const WO_STATUS_OPTIONS: WoStatusTag[] = [
  'In Progress',
  'Pending',
  'Pending Aktivasi Only',
  'Sudah Terpasang',
];

export interface ExtraDetectedContact {
  name: string;
  phone: string;
  sourceLine: string;
  kind: 'primary_candidate' | 'alternative' | 'unknown';
}

export interface WaTicketData {
  sales_id: string;
  sales_name: string;
  nama_cust: string;
  hp_cust: string;
  nomor_alternatif: string;
  customer_id: string;
  request_no: string;
  request_date: string;
  city: string;
  cluster: string;
  address: string;
  produk: string;
  promo_list: string;
  pembayaran: string;
  payment_status: string;
  payment_amount: string;
  payment_date: string;
  url_maps: string;
  catatan_foto: string;
  raw_wa_text: string;
}

export interface TelegramWoData {
  wo_number: string;
  subscription_id: string;
  coordinates: string;
  task_type: string;
  task_status: string;
  team: string;
  customer_name: string;
  contact_number: string;
  ikr_date: string;
  slot_time: string;
  area: string;
  cluster_name: string;
  homepass_id: string;
  fat_code_raw: string;
  fat_label: string;
  ticket_no: string;
  service_address: string;
  raw_tg_text: string;
}

export interface FakeFieldData {
  koordinat_fake: string;
  fat_fake_label: string;
  foto_rumah_fake_note: string;
  foto_fat_fake_note: string;
  foto_fat_fake_labeled: boolean;
}

export interface EvidentChecklist {
  foto_modem_belakang: boolean;
  foto_kabel_dalam_rumah: boolean;
  foto_penempatan_ont: boolean;
  foto_jalur_kabel_fat: boolean;
}

export interface RealFieldData {
  koordinat_real: string;
  foto_rumah_real_note: string;
  foto_fat_real_note: string;
  sn_ont: string;
  mac_ont: string;
  checklist: EvidentChecklist;
  catatan_evident: string;
}

export interface WoRecord {
  id: string; // Appwrite $id or local id
  created_at: string;
  updated_at: string;
  folder_date: string; // YYYY-MM-DD
  status_tag: WoStatusTag;
  ket_type: KetType;
  customer_id_lama: string;
  wa: WaTicketData;
  tg: TelegramWoData;
  fake: FakeFieldData;
  real: RealFieldData;
  photos: WoPhotoItem[];
}

export type WoFormInput = Omit<WoRecord, 'id' | 'created_at' | 'updated_at'>;

export interface ExportPreferences {
  defaultStatusTag: WoStatusTag;
  includeSnMacByDefault: boolean;
  includeRealCoordsInExport: boolean;
  includeAltPhoneInExport: boolean;
  autoFillFakeFromTelegram: boolean;
}

export const DEFAULT_EXPORT_PREFERENCES: ExportPreferences = {
  defaultStatusTag: 'In Progress',
  includeSnMacByDefault: false,
  includeRealCoordsInExport: false,
  includeAltPhoneInExport: false,
  autoFillFakeFromTelegram: true,
};

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateKey(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createEmptyWoInput(
  defaultStatus: WoStatusTag = 'In Progress',
  folderDate: string = getTodayDateKey()
): WoFormInput {
  return {
    folder_date: folderDate,
    status_tag: defaultStatus,
    ket_type: 'PSB',
    customer_id_lama: '',
    wa: {
      sales_id: '',
      sales_name: '',
      nama_cust: '',
      hp_cust: '',
      nomor_alternatif: '',
      customer_id: '',
      request_no: '',
      request_date: '',
      city: '',
      cluster: '',
      address: '',
      produk: '',
      promo_list: '',
      pembayaran: '',
      payment_status: '',
      payment_amount: '',
      payment_date: '',
      url_maps: '',
      catatan_foto: '',
      raw_wa_text: '',
    },
    tg: {
      wo_number: '',
      subscription_id: '',
      coordinates: '',
      task_type: '',
      task_status: '',
      team: '',
      customer_name: '',
      contact_number: '',
      ikr_date: '',
      slot_time: '',
      area: '',
      cluster_name: '',
      homepass_id: '',
      fat_code_raw: '',
      fat_label: '',
      ticket_no: '',
      service_address: '',
      raw_tg_text: '',
    },
    fake: {
      koordinat_fake: '',
      fat_fake_label: '',
      foto_rumah_fake_note: '',
      foto_fat_fake_note: '',
      foto_fat_fake_labeled: false,
    },
    real: {
      koordinat_real: '',
      foto_rumah_real_note: '',
      foto_fat_real_note: '',
      sn_ont: '',
      mac_ont: '',
      checklist: {
        foto_modem_belakang: false,
        foto_kabel_dalam_rumah: false,
        foto_penempatan_ont: false,
        foto_jalur_kabel_fat: false,
      },
      catatan_evident: '',
    },
    photos: [],
  };
}
