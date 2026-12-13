import { Account, Client, Databases, ID, Models, Query, Storage } from 'appwrite';
import {
  createEmptyWoInput,
  FakeFieldData,
  getTodayDateKey,
  KetType,
  PhotoCategory,
  RealFieldData,
  TelegramWoData,
  WaTicketData,
  WoFormInput,
  WoPhotoItem,
  WoRecord,
  WoStatusTag,
} from '@/types/wo';

export interface AppwriteConfig {
  endpoint: string;
  projectId: string;
  databaseId: string;
  collectionId: string;
  bucketId: string;
}

const RUNTIME_CONFIG_KEY = 'mynyatat_appwrite_runtime_config_v1';
const LOCAL_RECORDS_KEY = 'mynyatat_local_wo_records_v1';
const PHOTO_BLOB_URL_CACHE = new Map<string, string>();

export function getEnvAppwriteConfig(): AppwriteConfig {
  return {
    endpoint: (process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1').trim(),
    projectId: (process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || '').trim(),
    databaseId: (process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || '').trim(),
    collectionId: (process.env.NEXT_PUBLIC_APPWRITE_COLLECTION_ID || '').trim(),
    bucketId: (process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID || 'wo_photos').trim(),
  };
}

export function getActiveAppwriteConfig(): AppwriteConfig {
  const envCfg = getEnvAppwriteConfig();
  if (envCfg.projectId && envCfg.databaseId && envCfg.collectionId) {
    return envCfg;
  }

  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(RUNTIME_CONFIG_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AppwriteConfig>;
        return {
          endpoint: parsed.endpoint?.trim() || envCfg.endpoint,
          projectId: parsed.projectId?.trim() || envCfg.projectId,
          databaseId: parsed.databaseId?.trim() || envCfg.databaseId,
          collectionId: parsed.collectionId?.trim() || envCfg.collectionId,
          bucketId: parsed.bucketId?.trim() || envCfg.bucketId,
        };
      }
    } catch {
      // ignore invalid JSON
    }
  }

  return envCfg;
}

export function saveRuntimeAppwriteConfig(config: AppwriteConfig | null): void {
  if (typeof window === 'undefined') return;
  if (!config) {
    window.localStorage.removeItem(RUNTIME_CONFIG_KEY);
    return;
  }
  window.localStorage.setItem(RUNTIME_CONFIG_KEY, JSON.stringify(config));
}

export function isAppwriteConfigured(config: AppwriteConfig = getActiveAppwriteConfig()): boolean {
  return Boolean(config.endpoint && config.projectId && config.databaseId && config.collectionId);
}

function createAppwriteClient(config: AppwriteConfig): {
  client: Client;
  databases: Databases;
  storage: Storage;
  account: Account;
} {
  const client = new Client().setEndpoint(config.endpoint).setProject(config.projectId);
  return {
    client,
    databases: new Databases(client),
    storage: new Storage(client),
    account: new Account(client),
  };
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

function safeTruncatedJson(obj: unknown, maxLen = 15500): string {
  const full = JSON.stringify(obj);
  if (full.length <= maxLen) return full;

  // Trim raw_wa_text / raw_tg_text first if oversized
  if (typeof obj === 'object' && obj !== null) {
    const clone = { ...(obj as Record<string, unknown>) };
    if (typeof clone.raw_wa_text === 'string') {
      clone.raw_wa_text = clone.raw_wa_text.slice(0, 3000) + '\n...[dipotong]';
    }
    if (typeof clone.raw_tg_text === 'string') {
      clone.raw_tg_text = clone.raw_tg_text.slice(0, 3000) + '\n...[dipotong]';
    }
    const reduced = JSON.stringify(clone);
    if (reduced.length <= maxLen) return reduced;
  }

  return full.slice(0, maxLen);
}

function clampString(val: string | undefined, maxLen: number): string {
  if (!val) return '';
  return val.trim().slice(0, maxLen);
}

function isUnknownAttributeError(err: unknown, attribute: string): boolean {
  if (!err || typeof err !== 'object') return false;
  const message = ((err as { message?: string }).message || '').toLowerCase();
  return message.includes(attribute.toLowerCase()) &&
    (message.includes('unknown attribute') ||
      message.includes('not found') ||
      message.includes('invalid document structure') ||
      message.includes('does not exist'));
}

function withoutFolderDate(payload: Record<string, string>): Record<string, string> {
  const clone = { ...payload };
  delete clone.folder_date;
  return clone;
}

function serializeWoToAppwritePayload(input: WoFormInput): Record<string, string> {
  const customerId = input.wa.customer_id.trim() || input.tg.subscription_id.trim();
  const namaCust = input.wa.nama_cust.trim() || input.tg.customer_name.trim();
  const hpCust = input.wa.hp_cust.trim() || input.tg.contact_number.trim();
  const cluster = input.wa.cluster.trim() || input.tg.cluster_name.trim();

  const sanitizedPhotos = (input.photos || []).map((p) => ({
    id: p.id,
    fileId: p.fileId,
    category: p.category,
    name: p.name,
    folder_date: p.folder_date,
    mimeType: p.mimeType,
    size: p.size,
    createdAt: p.createdAt,
  }));

  return {
    wo_number: clampString(input.tg.wo_number, 100),
    customer_id: clampString(customerId, 100),
    nama_cust: clampString(namaCust, 255),
    hp_cust: clampString(hpCust, 100),
    sales_name: clampString(input.wa.sales_name, 255),
    cluster: clampString(cluster, 255),
    status_tag: clampString(input.status_tag, 50) || 'In Progress',
    ket_type: clampString(input.ket_type, 20) || 'PSB',
    customer_id_lama: clampString(input.customer_id_lama, 100),
    fat_label: clampString(input.tg.fat_label, 150),
    koordinat_fake: clampString(input.fake.koordinat_fake, 100),
    koordinat_real: clampString(input.real.koordinat_real, 100),
    sn_ont: clampString(input.real.sn_ont, 150),
    mac_ont: clampString(input.real.mac_ont, 150),
    url_maps: clampString(input.wa.url_maps, 1000),
    folder_date: clampString(input.folder_date, 20) || getTodayDateKey(),
    wa_payload: safeTruncatedJson(input.wa, 60000),
    tg_payload: safeTruncatedJson(input.tg, 60000),
    field_data: safeTruncatedJson(
      {
        folder_date: clampString(input.folder_date, 20) || getTodayDateKey(),
        fake: input.fake,
        real: input.real,
        photos: sanitizedPhotos,
      },
      60000
    ),
  };
}

function deserializeAppwriteDoc(doc: Models.Document & Record<string, unknown>): WoRecord {
  const empty = createEmptyWoInput();
  const wa = safeJsonParse<WaTicketData>(doc.wa_payload, empty.wa);
  const tg = safeJsonParse<TelegramWoData>(doc.tg_payload, empty.tg);

  let fake: FakeFieldData = empty.fake;
  let real: RealFieldData = empty.real;
  let photos: WoPhotoItem[] = [];
  let fieldFolderDate = '';

  if (typeof doc.field_data === 'string' && doc.field_data.trim()) {
    try {
      const parsedField = JSON.parse(doc.field_data) as {
        folder_date?: string;
        fake?: Partial<FakeFieldData>;
        real?: Partial<RealFieldData>;
        photos?: WoPhotoItem[];
      };
      if (typeof parsedField.folder_date === 'string' && parsedField.folder_date.trim()) {
        fieldFolderDate = parsedField.folder_date.trim().slice(0, 10);
      }
      if (parsedField.fake) {
        fake = { ...empty.fake, ...parsedField.fake };
      }
      if (parsedField.real) {
        real = {
          ...empty.real,
          ...parsedField.real,
          checklist: {
            ...empty.real.checklist,
            ...(parsedField.real.checklist || {}),
          },
        };
      }
      if (Array.isArray(parsedField.photos)) {
        photos = parsedField.photos;
      }
    } catch {
      // ignore malformed JSON
    }
  }

  // Top-level columns act as authoritative quick values if present
  if (typeof doc.wo_number === 'string' && doc.wo_number) tg.wo_number = doc.wo_number;
  if (typeof doc.customer_id === 'string' && doc.customer_id && !wa.customer_id) {
    wa.customer_id = doc.customer_id;
  }
  if (typeof doc.nama_cust === 'string' && doc.nama_cust && !wa.nama_cust) {
    wa.nama_cust = doc.nama_cust;
  }
  if (typeof doc.hp_cust === 'string' && doc.hp_cust && !wa.hp_cust) {
    wa.hp_cust = doc.hp_cust;
  }
  if (typeof doc.sales_name === 'string' && doc.sales_name && !wa.sales_name) {
    wa.sales_name = doc.sales_name;
  }
  if (typeof doc.cluster === 'string' && doc.cluster && !wa.cluster) {
    wa.cluster = doc.cluster;
  }
  if (typeof doc.fat_label === 'string' && doc.fat_label && !tg.fat_label) {
    tg.fat_label = doc.fat_label;
  }
  if (typeof doc.koordinat_fake === 'string' && doc.koordinat_fake) {
    fake.koordinat_fake = doc.koordinat_fake;
  }
  if (typeof doc.koordinat_real === 'string' && doc.koordinat_real) {
    real.koordinat_real = doc.koordinat_real;
  }
  if (typeof doc.sn_ont === 'string' && doc.sn_ont) real.sn_ont = doc.sn_ont;
  if (typeof doc.mac_ont === 'string' && doc.mac_ont) real.mac_ont = doc.mac_ont;
  if (typeof doc.url_maps === 'string' && doc.url_maps && !wa.url_maps) {
    wa.url_maps = doc.url_maps;
  }

  const statusTag = (typeof doc.status_tag === 'string' ? doc.status_tag : 'In Progress') as WoStatusTag;
  const ketType = (doc.ket_type === 'CP' ? 'CP' : 'PSB') as KetType;
  const createdIso = doc.$createdAt || new Date().toISOString();
  const folderDate =
    typeof doc.folder_date === 'string' && doc.folder_date.trim()
      ? doc.folder_date.trim()
      : fieldFolderDate || createdIso.slice(0, 10);

  return {
    id: doc.$id,
    created_at: createdIso,
    updated_at: doc.$updatedAt || createdIso,
    folder_date: folderDate,
    status_tag: statusTag,
    ket_type: ketType,
    customer_id_lama: typeof doc.customer_id_lama === 'string' ? doc.customer_id_lama : '',
    wa,
    tg,
    fake,
    real,
    photos,
  };
}

// --- Local Storage Fallback Helpers ---
function normalizeLocalRecord(record: WoRecord): WoRecord {
  const createdIso = record.created_at || new Date().toISOString();
  const folderDate = record.folder_date || createdIso.slice(0, 10) || getTodayDateKey();
  const photos = Array.isArray(record.photos)
    ? record.photos.map((photo) => ({
        ...photo,
        folder_date: photo.folder_date || folderDate,
        pendingFile: undefined,
      }))
    : [];
  return { ...record, folder_date: folderDate, photos };
}

function readLocalRecords(): WoRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WoRecord[];
    return Array.isArray(parsed) ? parsed.map(normalizeLocalRecord) : [];
  } catch {
    return [];
  }
}

function writeLocalRecords(records: WoRecord[]): void {
  if (typeof window === 'undefined') return;
  const serializable = records.map((record) => ({
    ...record,
    photos: (record.photos || []).map((photo) => ({
      ...photo,
      pendingFile: undefined,
      localDataUrl: undefined,
    })),
  }));
  window.localStorage.setItem(LOCAL_RECORDS_KEY, JSON.stringify(serializable));
}

// --- Public Data API ---
export async function fetchWoRecords(): Promise<{
  records: WoRecord[];
  source: 'appwrite' | 'local';
}> {
  const config = getActiveAppwriteConfig();
  if (!isAppwriteConfigured(config)) {
    return { records: readLocalRecords(), source: 'local' };
  }

  const { databases } = createAppwriteClient(config);
  const res = await databases.listDocuments(config.databaseId, config.collectionId, [
    Query.orderDesc('$createdAt'),
    Query.limit(100),
  ]);

  return {
    records: res.documents.map((doc) =>
      deserializeAppwriteDoc(doc as Models.Document & Record<string, unknown>)
    ),
    source: 'appwrite',
  };
}

export async function createWoRecord(input: WoFormInput): Promise<{
  record: WoRecord;
  source: 'appwrite' | 'local';
}> {
  const config = getActiveAppwriteConfig();
  if (!isAppwriteConfigured(config)) {
    const now = new Date().toISOString();
    const localRecord: WoRecord = {
      ...input,
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      created_at: now,
      updated_at: now,
    };
    const current = readLocalRecords();
    writeLocalRecords([localRecord, ...current]);
    return { record: localRecord, source: 'local' };
  }

  const { databases } = createAppwriteClient(config);
  const payload = serializeWoToAppwritePayload(input);
  let created;
  try {
    created = await databases.createDocument(
      config.databaseId,
      config.collectionId,
      ID.unique(),
      payload
    );
  } catch (err: unknown) {
    if (!isUnknownAttributeError(err, 'folder_date')) throw err;
    // Backward compatibility for collections created before folder_date existed.
    created = await databases.createDocument(
      config.databaseId,
      config.collectionId,
      ID.unique(),
      withoutFolderDate(payload)
    );
  }

  return {
    record: deserializeAppwriteDoc(created as Models.Document & Record<string, unknown>),
    source: 'appwrite',
  };
}

export async function updateWoRecord(
  id: string,
  input: WoFormInput
): Promise<{
  record: WoRecord;
  source: 'appwrite' | 'local';
}> {
  const config = getActiveAppwriteConfig();
  if (!isAppwriteConfigured(config) || id.startsWith('local_')) {
    const current = readLocalRecords();
    const now = new Date().toISOString();
    const updatedList = current.map((item) =>
      item.id === id ? { ...item, ...input, updated_at: now } : item
    );
    writeLocalRecords(updatedList);
    const updated = updatedList.find((item) => item.id === id) || {
      ...input,
      id,
      created_at: now,
      updated_at: now,
    };
    return { record: updated, source: 'local' };
  }

  const { databases } = createAppwriteClient(config);
  const payload = serializeWoToAppwritePayload(input);
  let updated;
  try {
    updated = await databases.updateDocument(
      config.databaseId,
      config.collectionId,
      id,
      payload
    );
  } catch (err: unknown) {
    if (!isUnknownAttributeError(err, 'folder_date')) throw err;
    updated = await databases.updateDocument(
      config.databaseId,
      config.collectionId,
      id,
      withoutFolderDate(payload)
    );
  }

  return {
    record: deserializeAppwriteDoc(updated as Models.Document & Record<string, unknown>),
    source: 'appwrite',
  };
}

export async function updateWoStatusOnly(
  id: string,
  statusTag: WoStatusTag
): Promise<{ source: 'appwrite' | 'local' }> {
  const config = getActiveAppwriteConfig();
  if (!isAppwriteConfigured(config) || id.startsWith('local_')) {
    const current = readLocalRecords();
    const now = new Date().toISOString();
    writeLocalRecords(
      current.map((item) =>
        item.id === id ? { ...item, status_tag: statusTag, updated_at: now } : item
      )
    );
    return { source: 'local' };
  }

  const { databases } = createAppwriteClient(config);
  await databases.updateDocument(config.databaseId, config.collectionId, id, {
    status_tag: statusTag,
  });
  return { source: 'appwrite' };
}

export async function deleteWoRecord(id: string): Promise<{ source: 'appwrite' | 'local' }> {
  const config = getActiveAppwriteConfig();
  if (!isAppwriteConfigured(config) || id.startsWith('local_')) {
    const current = readLocalRecords();
    writeLocalRecords(current.filter((item) => item.id !== id));
    return { source: 'local' };
  }

  const { databases } = createAppwriteClient(config);
  await databases.deleteDocument(config.databaseId, config.collectionId, id);
  return { source: 'appwrite' };
}

export async function testAppwriteConnection(
  customConfig?: AppwriteConfig
): Promise<{ ok: boolean; message: string; totalDocs?: number }> {
  const config = customConfig || getActiveAppwriteConfig();
  if (!isAppwriteConfigured(config)) {
    return {
      ok: false,
      message:
        'Konfigurasi Appwrite belum lengkap. Isi Endpoint, Project ID, Database ID, dan Collection ID.',
    };
  }

  try {
    const { databases } = createAppwriteClient(config);
    const res = await databases.listDocuments(config.databaseId, config.collectionId, [
      Query.limit(1),
    ]);
    return {
      ok: true,
      message: `Terhubung ke Appwrite! Total dokumen saat ini: ${res.total}.`,
      totalDocs: res.total,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal terhubung ke Appwrite.';
    return {
      ok: false,
      message: `Koneksi Appwrite gagal: ${message}`,
    };
  }
}

export async function getAppwriteAccountSession(): Promise<{
  email: string;
  name: string;
} | null> {
  const config = getActiveAppwriteConfig();
  if (!config.endpoint || !config.projectId) return null;
  try {
    const { account } = createAppwriteClient(config);
    const user = await account.get();
    return { email: user.email, name: user.name };
  } catch {
    return null;
  }
}

export async function loginAppwriteEmail(email: string, password: string): Promise<void> {
  const config = getActiveAppwriteConfig();
  if (!config.endpoint || !config.projectId) {
    throw new Error('Endpoint dan Project ID Appwrite belum diisi.');
  }
  const { account } = createAppwriteClient(config);
  await account.createEmailPasswordSession(email.trim(), password);
}

export async function logoutAppwriteSession(): Promise<void> {
  const config = getActiveAppwriteConfig();
  if (!config.endpoint || !config.projectId) return;
  const { account } = createAppwriteClient(config);
  await account.deleteSession('current');
}

export function isAppwriteUnauthorizedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: number }).code;
  const msg = ((err as { message?: string }).message || '').toLowerCase();
  return (
    code === 401 ||
    msg.includes('not authorized') ||
    msg.includes('missing scope') ||
    msg.includes('guests')
  );
}

// --- Photo Storage API ---

export async function uploadWoPhotoFile(
  file: File
): Promise<{ fileId: string; size: number; mimeType: string }> {
  const config = getActiveAppwriteConfig();
  if (!isAppwriteConfigured(config)) {
    throw new Error('Appwrite belum dikonfigurasi.');
  }
  if (!config.bucketId) {
    throw new Error('Bucket foto belum diisi (NEXT_PUBLIC_APPWRITE_BUCKET_ID).');
  }

  const { storage } = createAppwriteClient(config);
  const created = await storage.createFile(config.bucketId, ID.unique(), file);
  return {
    fileId: created.$id,
    size: created.sizeOriginal || file.size,
    mimeType: created.mimeType || file.type || 'image/jpeg',
  };
}

export async function deleteWoPhotoFile(fileId: string): Promise<void> {
  if (!fileId || fileId.startsWith('local_')) return;
  const config = getActiveAppwriteConfig();
  if (!isAppwriteConfigured(config) || !config.bucketId) return;
  const { storage } = createAppwriteClient(config);
  await storage.deleteFile(config.bucketId, fileId);
}

export function getWoPhotoPreviewUrl(
  fileId: string,
  width = 900,
  quality = 75
): string | null {
  if (!fileId || fileId.startsWith('local_')) return null;
  const config = getActiveAppwriteConfig();
  if (!config.endpoint || !config.projectId || !config.bucketId) return null;
  const { storage } = createAppwriteClient(config);
  return storage.getFilePreview(config.bucketId, fileId, width, width, undefined, quality);
}

export function getWoPhotoDownloadUrl(fileId: string): string | null {
  if (!fileId || fileId.startsWith('local_')) return null;
  const config = getActiveAppwriteConfig();
  if (!config.endpoint || !config.projectId || !config.bucketId) return null;
  const { storage } = createAppwriteClient(config);
  return storage.getFileDownload(config.bucketId, fileId);
}

export async function testAppwriteStorage(
  customConfig?: AppwriteConfig
): Promise<{ ok: boolean; message: string }> {
  const config = customConfig || getActiveAppwriteConfig();
  if (!isAppwriteConfigured(config)) {
    return { ok: false, message: 'Konfigurasi Appwrite belum lengkap.' };
  }
  if (!config.bucketId) {
    return { ok: false, message: 'Bucket ID foto belum diisi.' };
  }
  try {
    const { storage } = createAppwriteClient(config);
    const res = await storage.listFiles(config.bucketId, [Query.limit(1)]);
    return {
      ok: true,
      message: `Bucket foto "${config.bucketId}" terhubung. Total file: ${res.total}.`,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal terhubung ke bucket foto.';
    return { ok: false, message: `Bucket foto gagal: ${message}` };
  }
}
