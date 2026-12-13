import { WoFormInput, WoRecord } from '@/types/wo';

export interface RealExportOptions {
  includeSnMac?: boolean;
  includeRealCoords?: boolean;
  includeAltPhone?: boolean;
}

export function formatKetText(ketType: 'PSB' | 'CP', customerIdLama: string): string {
  if (ketType === 'CP') {
    const oldId = customerIdLama.trim();
    return oldId ? `CP (ID Lama: ${oldId})` : 'CP (ID Lama: -)';
  }
  return 'PSB';
}

function valOrDash(v: string | undefined): string {
  const trimmed = v?.trim();
  return trimmed ? trimmed : '-';
}

/**
 * Format Laporan Real (Format Dasar) siap paste ke WhatsApp/Telegram.
 */
export function formatRealBasicReport(
  record: Pick<WoFormInput, 'wa' | 'tg' | 'real' | 'ket_type' | 'customer_id_lama'>,
  options: RealExportOptions = {}
): string {
  const { wa, tg, real, ket_type, customer_id_lama } = record;
  const customerId = wa.customer_id.trim() || tg.subscription_id.trim();
  const namaCust = wa.nama_cust.trim() || tg.customer_name.trim();
  const hpBase = wa.hp_cust.trim() || tg.contact_number.trim();
  const hpDisplay =
    options.includeAltPhone && wa.nomor_alternatif.trim()
      ? `${valOrDash(hpBase)} / Alt: ${wa.nomor_alternatif.trim()}`
      : valOrDash(hpBase);

  const lines: string[] = [
    `Sales Id: ${valOrDash(wa.sales_id)}`,
    `Sales Name: ${valOrDash(wa.sales_name)}`,
    `-------------------------`,
    `Nama cust : ${valOrDash(namaCust)}`,
    `HP cust : ${hpDisplay}`,
    `Customer ID: ${valOrDash(customerId)}`,
    `Request No: ${valOrDash(wa.request_no)}`,
    `Request Date: ${valOrDash(wa.request_date)}`,
    `City: ${valOrDash(wa.city)}`,
    `Cluster: ${valOrDash(wa.cluster.trim() || tg.cluster_name.trim())}`,
    `Address: ${valOrDash(wa.address.trim() || tg.service_address.trim())}`,
    `Produk: ${valOrDash(wa.produk)}`,
    `Promo LIST: ${valOrDash(wa.promo_list)}`,
    `Pembayaran: ${valOrDash(wa.pembayaran)}`,
    `-------------------------`,
    `Payment Status: ${valOrDash(wa.payment_status)}`,
    `Payment Amount: ${valOrDash(wa.payment_amount)}`,
    `Payment Date: ${valOrDash(wa.payment_date)}`,
    ``,
    `KET : ${formatKetText(ket_type, customer_id_lama)}`,
  ];

  if (options.includeSnMac) {
    lines.push(`SN ONT: ${valOrDash(real.sn_ont)}`);
    lines.push(`MAC ONT: ${valOrDash(real.mac_ont)}`);
  }

  if (options.includeRealCoords) {
    lines.push(`Koordinat Real: ${valOrDash(real.koordinat_real)}`);
    lines.push(`FAT: ${valOrDash(tg.fat_label)}`);
  }

  lines.push(``);
  lines.push(wa.url_maps.trim() || '-');

  return lines.join('\n');
}

/**
 * Format Ringkasan Fake / Aktivasi untuk input aplikasi internal perusahaan.
 */
export function formatFakeActivationSummary(
  record: Pick<WoFormInput, 'wa' | 'tg' | 'fake' | 'ket_type' | 'customer_id_lama' | 'status_tag'>
): string {
  const { wa, tg, fake, ket_type, customer_id_lama, status_tag } = record;
  const customerId = wa.customer_id.trim() || tg.subscription_id.trim();
  const namaCust = wa.nama_cust.trim() || tg.customer_name.trim();
  const hpCust = wa.hp_cust.trim() || tg.contact_number.trim();
  const fatLabel = tg.fat_label.trim() || fake.fat_fake_label.trim();

  const lines: string[] = [
    `*RINGKASAN AKTIVASI (DATA FAKE)*`,
    `Status WO: ${status_tag}`,
    `WO Number: ${valOrDash(tg.wo_number)}`,
    `Ticket No: ${valOrDash(tg.ticket_no)}`,
    `Customer ID: ${valOrDash(customerId)}`,
    `Nama Cust: ${valOrDash(namaCust)}`,
    `HP Cust: ${valOrDash(hpCust)}`,
    `Cluster: ${valOrDash(tg.cluster_name.trim() || wa.cluster.trim())}`,
    `-------------------------`,
    `Homepass ID: ${valOrDash(tg.homepass_id)}`,
    `FAT Label (Auto): ${valOrDash(tg.fat_label)}`,
    `FAT Fake (Input WO/Sales): ${valOrDash(fake.fat_fake_label || fatLabel)}`,
    `Koordinat Fake: ${valOrDash(fake.koordinat_fake || tg.coordinates)}`,
    `Foto FAT Fake Berlabel: ${fake.foto_fat_fake_labeled ? 'SUDAH BERLABEL' : 'BELUM BERLABEL (WAJIB)'}${
      fake.foto_fat_fake_note.trim() ? ` - ${fake.foto_fat_fake_note.trim()}` : ''
    }`,
    `Foto Rumah Fake: ${valOrDash(fake.foto_rumah_fake_note)}`,
    `KET : ${formatKetText(ket_type, customer_id_lama)}`,
  ];

  return lines.join('\n');
}

/**
 * Format Laporan Evident Tim Maintenance Lokal (Data Real & Checklist).
 */
export function formatRealEvidentSummary(
  record: Pick<WoFormInput, 'wa' | 'tg' | 'real' | 'ket_type' | 'customer_id_lama' | 'status_tag'>
): string {
  const { wa, tg, real, ket_type, customer_id_lama, status_tag } = record;
  const customerId = wa.customer_id.trim() || tg.subscription_id.trim();
  const namaCust = wa.nama_cust.trim() || tg.customer_name.trim();
  const chk = real.checklist;

  const lines: string[] = [
    `*LAPORAN EVIDENT MAINTENANCE (DATA REAL)*`,
    `Status WO: ${status_tag}`,
    `WO Number: ${valOrDash(tg.wo_number)}`,
    `Customer ID: ${valOrDash(customerId)}`,
    `Nama Cust: ${valOrDash(namaCust)}`,
    `Cluster: ${valOrDash(wa.cluster.trim() || tg.cluster_name.trim())}`,
    `KET : ${formatKetText(ket_type, customer_id_lama)}`,
    `-------------------------`,
    `FAT Real: ${valOrDash(tg.fat_label)}`,
    `Koordinat Real: ${valOrDash(real.koordinat_real)}`,
    `SN ONT: ${valOrDash(real.sn_ont)}`,
    `MAC ONT: ${valOrDash(real.mac_ont)}`,
    `Foto Rumah Real: ${valOrDash(real.foto_rumah_real_note)}`,
    `Foto FAT Real: ${valOrDash(real.foto_fat_real_note)}`,
    `Checklist Dokumentasi:`,
    `- [${chk.foto_modem_belakang ? 'x' : ' '}] Foto modem belakang`,
    `- [${chk.foto_kabel_dalam_rumah ? 'x' : ' '}] Foto kabel dalam rumah`,
    `- [${chk.foto_penempatan_ont ? 'x' : ' '}] Foto penempatan ONT`,
    `- [${chk.foto_jalur_kabel_fat ? 'x' : ' '}] Foto jalur kabel dalam FAT`,
  ];

  if (real.catatan_evident.trim()) {
    lines.push(`Catatan Lapangan: ${real.catatan_evident.trim()}`);
  }
  if (wa.url_maps.trim()) {
    lines.push(`Maps: ${wa.url_maps.trim()}`);
  }

  return lines.join('\n');
}

export interface RecordReadiness {
  fakeMissing: string[];
  realMissing: string[];
  checklistDoneCount: number;
  isFakeReady: boolean;
  isRealReady: boolean;
}

export function getRecordReadiness(record: WoRecord | WoFormInput): RecordReadiness {
  const fakeMissing: string[] = [];
  const realMissing: string[] = [];

  if (!record.fake.koordinat_fake.trim()) fakeMissing.push('Koordinat Fake');
  if (!record.fake.fat_fake_label.trim() && !record.tg.fat_label.trim()) {
    fakeMissing.push('Label FAT Fake');
  }
  if (!record.fake.foto_fat_fake_labeled) {
    fakeMissing.push('Foto FAT Fake (wajib berlabel)');
  }
  if (record.ket_type === 'CP' && !record.customer_id_lama.trim()) {
    fakeMissing.push('Customer ID Lama (wajib untuk CP)');
    realMissing.push('Customer ID Lama (wajib untuk CP)');
  }

  if (!record.real.koordinat_real.trim()) realMissing.push('Koordinat Real');
  if (!record.real.sn_ont.trim()) realMissing.push('SN ONT');
  if (!record.real.mac_ont.trim()) realMissing.push('MAC ONT');

  const chk = record.real.checklist;
  const checklistDoneCount = [
    chk.foto_modem_belakang,
    chk.foto_kabel_dalam_rumah,
    chk.foto_penempatan_ont,
    chk.foto_jalur_kabel_fat,
  ].filter(Boolean).length;

  if (checklistDoneCount < 4) {
    realMissing.push(`Checklist Foto (${checklistDoneCount}/4)`);
  }

  return {
    fakeMissing,
    realMissing,
    checklistDoneCount,
    isFakeReady: fakeMissing.length === 0,
    isRealReady: realMissing.length === 0,
  };
}
