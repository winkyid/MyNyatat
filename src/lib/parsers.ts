import { ExtraDetectedContact, TelegramWoData, WaTicketData } from '@/types/wo';

export interface WaParseResult {
  data: Partial<WaTicketData>;
  extraContacts: ExtraDetectedContact[];
  extractedMapsCoords: string;
  matchedFieldsCount: number;
  warnings: string[];
}

export interface TgParseResult {
  data: Partial<TelegramWoData>;
  matchedFieldsCount: number;
  warnings: string[];
}

const MAPS_URL_REGEX =
  /https?:\/\/(?:www\.)?(?:maps\.google\.com|google\.com\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)[^\s<>"]*/i;

const GENERIC_URL_REGEX = /https?:\/\/[^\s<>"]+/gi;

const PHONE_REGEX =
  /(?:\+?62|0)[\s\-./]*(?:8\d{1,3}|[2-9]\d{1,2})(?:[\s\-./]*\d{2,5}){2,5}/g;

function cleanInvisibleAndTrim(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
}

function stripLeadingDecorations(line: string): string {
  return line
    .replace(
      /^(?:[\s\-*•>▪▫●○◆◇\uFE0F]|📌|📍|📲|📞|☎️|☎|🏠|📝|🔗|✅|⚡)+/u,
      ''
    )
    .replace(/\*\*|__|`/g, '')
    .trim();
}

function normalizeKey(rawKey: string): string {
  return rawKey
    .replace(/[*_`]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function isSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  return /^[-=_*~─━•.]{3,}$/.test(trimmed);
}

function cleanPhoneNumber(rawPhone: string): string {
  return rawPhone.replace(/\s+/g, ' ').replace(/^[:;\-.\s]+|[:;\-.\s]+$/g, '').trim();
}

function digitCount(value: string): number {
  return value.replace(/\D/g, '').length;
}

/**
 * Mengambil koordinat `lat, lng` dari URL Google Maps jika tersedia (misal ?q=-2.21,113.91 atau @-2.21,113.91).
 */
export function extractCoordsFromMapsUrl(url: string): string {
  if (!url) return '';
  const patterns = [
    /@(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/,
    /[?&](?:q|ll|query|destination|center)=(-?\d{1,2}\.\d{3,}),(?:\+|%20|\s)*(-?\d{1,3}\.\d{3,})/,
    /\/search\/(-?\d{1,2}\.\d{3,}),(?:\+|%20|\s)*(-?\d{1,3}\.\d{3,})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1] && match?.[2]) {
      return `${match[1]}, ${match[2]}`;
    }
  }
  return '';
}

/**
 * Mengekstrak segmen FAT dari Homepass ID:
 * Contoh: `PLK.100.0301.PLK.GR1124.BTG-9.001.A08.1156452`
 * - Segmen setelah titik ke-5 s/d sebelum ID akhir -> `BTG-9.001.A08`
 * - Label FAT terbaca -> `BTG-9.001 FAT.A08`
 */
export function extractFatFromHomepass(homepassId: string): {
  rawSegment: string;
  formattedLabel: string;
} {
  const cleaned = homepassId.trim();
  if (!cleaned) {
    return { rawSegment: '', formattedLabel: '' };
  }

  const parts = cleaned
    .split('.')
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length >= 7) {
    const middleSegments = parts.slice(5, -1);
    const rawSegment = middleSegments.join('.');
    if (middleSegments.length === 0) {
      return { rawSegment: '', formattedLabel: '' };
    }
    const lastSeg = middleSegments[middleSegments.length - 1];
    const prefixSegs = middleSegments.slice(0, -1).join('.');
    const fatPart = /^fat/i.test(lastSeg) ? lastSeg.toUpperCase() : `FAT.${lastSeg}`;
    const formattedLabel = prefixSegs ? `${prefixSegs} ${fatPart}` : fatPart;
    return { rawSegment, formattedLabel };
  }

  return { rawSegment: '', formattedLabel: '' };
}

type WaFieldKey = keyof Omit<WaTicketData, 'raw_wa_text'>;

const WA_KEY_MAP: Record<string, WaFieldKey> = {
  'sales id': 'sales_id',
  salesid: 'sales_id',
  'id sales': 'sales_id',
  'sales name': 'sales_name',
  salesname: 'sales_name',
  'nama sales': 'sales_name',
  sales: 'sales_name',
  'nama cust': 'nama_cust',
  namacust: 'nama_cust',
  'nama customer': 'nama_cust',
  'customer name': 'nama_cust',
  nama: 'nama_cust',
  name: 'nama_cust',
  'hp cust': 'hp_cust',
  hpcust: 'hp_cust',
  'no hp': 'hp_cust',
  nohp: 'hp_cust',
  'nomor hp': 'hp_cust',
  hp: 'hp_cust',
  no: 'hp_cust',
  phone: 'hp_cust',
  'phone number': 'hp_cust',
  telp: 'hp_cust',
  'no telp': 'hp_cust',
  wa: 'hp_cust',
  whatsapp: 'hp_cust',
  'contact number': 'hp_cust',
  contact: 'hp_cust',
  'nomor alternatif': 'nomor_alternatif',
  'no alternatif': 'nomor_alternatif',
  'hp alternatif': 'nomor_alternatif',
  'alt phone': 'nomor_alternatif',
  alternatif: 'nomor_alternatif',
  'no cadangan': 'nomor_alternatif',
  'customer id': 'customer_id',
  customerid: 'customer_id',
  'cust id': 'customer_id',
  'id pelanggan': 'customer_id',
  'subscription id': 'customer_id',
  'request no': 'request_no',
  requestno: 'request_no',
  'no request': 'request_no',
  'req no': 'request_no',
  'request date': 'request_date',
  requestdate: 'request_date',
  'tgl request': 'request_date',
  'tanggal request': 'request_date',
  city: 'city',
  kota: 'city',
  cluster: 'cluster',
  'cluster name': 'cluster',
  komplek: 'cluster',
  perumahan: 'cluster',
  address: 'address',
  alamat: 'address',
  'service address': 'address',
  produk: 'produk',
  product: 'produk',
  paket: 'produk',
  'promo list': 'promo_list',
  promolist: 'promo_list',
  promo: 'promo_list',
  pembayaran: 'pembayaran',
  'metode pembayaran': 'pembayaran',
  'payment method': 'pembayaran',
  'payment status': 'payment_status',
  paymentstatus: 'payment_status',
  'status pembayaran': 'payment_status',
  'payment amount': 'payment_amount',
  paymentamount: 'payment_amount',
  nominal: 'payment_amount',
  'jumlah bayar': 'payment_amount',
  amount: 'payment_amount',
  'payment date': 'payment_date',
  paymentdate: 'payment_date',
  'tanggal bayar': 'payment_date',
  'tgl bayar': 'payment_date',
  maps: 'url_maps',
  'link maps': 'url_maps',
  'google maps': 'url_maps',
  url: 'url_maps',
  lokasi: 'url_maps',
  'catatan foto': 'catatan_foto',
  'foto rumah': 'catatan_foto',
  patokan: 'catatan_foto',
  catatan: 'catatan_foto',
  notes: 'catatan_foto',
};

/**
 * Parser defensif untuk teks tiket WhatsApp dengan format acak/tidak seragam.
 */
export function parseWaTicket(rawText: string): WaParseResult {
  const normalizedText = cleanInvisibleAndTrim(rawText);
  const data: Partial<WaTicketData> = {
    raw_wa_text: rawText,
  };
  const extraContacts: ExtraDetectedContact[] = [];
  const photoNoteLines: string[] = [];
  const warnings: string[] = [];

  if (!normalizedText) {
    return {
      data,
      extraContacts,
      extractedMapsCoords: '',
      matchedFieldsCount: 0,
      warnings: ['Teks tiket WA masih kosong.'],
    };
  }

  const lines = normalizedText.split('\n');
  let primaryNameFromMainBlock = '';
  let primaryPhoneFromMainBlock = '';
  const detectedAltPhones: string[] = [];
  const detectedExtraNames: string[] = [];

  for (const originalLine of lines) {
    const trimmed = originalLine.trim();
    if (!trimmed || isSeparatorLine(trimmed)) {
      continue;
    }

    // 1. Cek apakah ada link Google Maps pada baris ini
    const mapsMatch = trimmed.match(MAPS_URL_REGEX);
    if (mapsMatch?.[0]) {
      if (!data.url_maps) {
        data.url_maps = mapsMatch[0];
      }
      const leftover = trimmed.replace(mapsMatch[0], '').replace(/^[:;\-\s]+|[:;\-\s]+$/g, '').trim();
      const leftoverNorm = normalizeKey(leftover);
      if (
        leftover &&
        !['maps', 'link maps', 'google maps', 'lokasi', 'shareloc', 'share loc', 'pin'].includes(leftoverNorm)
      ) {
        photoNoteLines.push(leftover);
      }
      continue;
    }

    // 2. Cek apakah baris berupa Key [:;=] Value
    const cleanedLine = stripLeadingDecorations(trimmed);
    const kvMatch = cleanedLine.match(/^([^:;=]{1,40}?)\s*[:;=]\s*(.*)$/);

    if (kvMatch) {
      const rawKey = kvMatch[1];
      const rawVal = kvMatch[2].replace(/\s+/g, ' ').trim();
      const normKey = normalizeKey(rawKey);
      const mappedField = WA_KEY_MAP[normKey];

      if (mappedField) {
        if (mappedField === 'url_maps') {
          const innerUrl = rawVal.match(GENERIC_URL_REGEX)?.[0];
          if (innerUrl) {
            data.url_maps = data.url_maps || innerUrl;
          } else if (rawVal) {
            photoNoteLines.push(`${rawKey}: ${rawVal}`);
          }
          continue;
        }

        if (mappedField === 'catatan_foto') {
          if (rawVal) photoNoteLines.push(rawVal);
          continue;
        }

        if (mappedField === 'nama_cust') {
          const isExplicitCust = normKey.includes('cust');
          if (rawVal) {
            if (isExplicitCust) {
              primaryNameFromMainBlock = rawVal;
            } else if (!detectedExtraNames.includes(rawVal)) {
              detectedExtraNames.push(rawVal);
              extraContacts.push({
                name: rawVal,
                phone: '',
                sourceLine: trimmed,
                kind: 'primary_candidate',
              });
            }
            if (!data.nama_cust) {
              data.nama_cust = rawVal;
            }
          }
          continue;
        }

        if (mappedField === 'hp_cust') {
          const isExplicitCust = normKey.includes('cust');
          const cleanedPhone = cleanPhoneNumber(rawVal);
          if (cleanedPhone) {
            if (isExplicitCust) {
              primaryPhoneFromMainBlock = cleanedPhone;
            } else {
              extraContacts.push({
                name: '',
                phone: cleanedPhone,
                sourceLine: trimmed,
                kind: 'primary_candidate',
              });
              if (!primaryPhoneFromMainBlock && !data.hp_cust) {
                data.hp_cust = cleanedPhone;
              } else if (cleanedPhone !== data.hp_cust) {
                detectedAltPhones.push(cleanedPhone);
              }
            }
            if (!data.hp_cust) {
              data.hp_cust = cleanedPhone;
            }
          }
          continue;
        }

        if (mappedField === 'nomor_alternatif') {
          const cleanedPhone = cleanPhoneNumber(rawVal);
          if (cleanedPhone) {
            detectedAltPhones.push(cleanedPhone);
            extraContacts.push({
              name: '',
              phone: cleanedPhone,
              sourceLine: trimmed,
              kind: 'alternative',
            });
          }
          continue;
        }

        // Standard field assignment (keep first non-empty unless blank)
        if (rawVal && !data[mappedField]) {
          data[mappedField] = rawVal;
        }
        continue;
      }
    }

    // 3. Cek baris bebas di luar blok utama: misal "📲 Nomor Alternatif 0812..." atau "Zakh +62 812-3456-7890"
    const phoneMatches = trimmed.match(PHONE_REGEX);
    if (phoneMatches && phoneMatches.length > 0) {
      const validPhones = phoneMatches
        .map((m) => cleanPhoneNumber(m))
        .filter((p) => digitCount(p) >= 9 && digitCount(p) <= 15);

      if (validPhones.length > 0) {
        let labelPart = trimmed;
        for (const p of phoneMatches) {
          labelPart = labelPart.replace(p, ' ');
        }
        const strippedLabel = stripLeadingDecorations(labelPart)
          .replace(/\b(?:nomor\s*alternatif|no\s*alternatif|hp\s*alternatif|alternatif|alt|cp|wa|whatsapp|telp|hp|no|nomor|phone|name|nama)\b/gi, ' ')
          .replace(/[:;\-()]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        const isExplicitAlt = /alternatif|alt|cadangan/i.test(trimmed);

        for (const phone of validPhones) {
          extraContacts.push({
            name: strippedLabel,
            phone,
            sourceLine: trimmed,
            kind: isExplicitAlt ? 'alternative' : 'primary_candidate',
          });

          if (isExplicitAlt) {
            detectedAltPhones.push(phone);
          } else if (!data.hp_cust) {
            data.hp_cust = phone;
          } else if (phone !== data.hp_cust) {
            detectedAltPhones.push(phone);
          }
        }

        if (strippedLabel) {
          if (!data.nama_cust) {
            data.nama_cust = strippedLabel;
          } else if (!detectedExtraNames.includes(strippedLabel)) {
            detectedExtraNames.push(strippedLabel);
          }
        }
        continue;
      }
    }

    // 4. Sisa baris deskriptif (misal catatan rumah / patokan / foto)
    photoNoteLines.push(trimmed);
  }

  // Prefer explicit main block customer name/phone if outside-block wasn't detected;
  // if both exist and differ, keep the extra contact visible in extraContacts!
  if (primaryNameFromMainBlock) {
    if (!data.nama_cust) {
      data.nama_cust = primaryNameFromMainBlock;
    } else if (primaryNameFromMainBlock !== data.nama_cust) {
      extraContacts.push({
        name: primaryNameFromMainBlock,
        phone: primaryPhoneFromMainBlock,
        sourceLine: `Nama cust: ${primaryNameFromMainBlock}`,
        kind: 'primary_candidate',
      });
    }
  }
  if (primaryPhoneFromMainBlock) {
    if (!data.hp_cust) {
      data.hp_cust = primaryPhoneFromMainBlock;
    } else if (primaryPhoneFromMainBlock !== data.hp_cust) {
      detectedAltPhones.push(primaryPhoneFromMainBlock);
      if (!primaryNameFromMainBlock || primaryNameFromMainBlock === data.nama_cust) {
        extraContacts.push({
          name: '',
          phone: primaryPhoneFromMainBlock,
          sourceLine: `HP cust: ${primaryPhoneFromMainBlock}`,
          kind: 'primary_candidate',
        });
      }
    }
  }

  // Deduplicate alternative numbers and remove primary phone if duplicated
  const uniqueAltPhones = Array.from(
    new Set(detectedAltPhones.filter((p) => p && p !== data.hp_cust))
  );
  if (uniqueAltPhones.length > 0) {
    data.nomor_alternatif = uniqueAltPhones.join(' / ');
  }

  if (photoNoteLines.length > 0) {
    data.catatan_foto = photoNoteLines.join('\n');
  }

  const extractedMapsCoords = data.url_maps ? extractCoordsFromMapsUrl(data.url_maps) : '';

  const coreKeys: WaFieldKey[] = [
    'sales_id',
    'sales_name',
    'nama_cust',
    'hp_cust',
    'customer_id',
    'request_no',
    'request_date',
    'city',
    'cluster',
    'address',
    'produk',
    'promo_list',
    'pembayaran',
    'payment_status',
    'payment_amount',
    'payment_date',
    'url_maps',
  ];
  const matchedFieldsCount = coreKeys.filter((k) => Boolean(data[k]?.trim())).length;

  if (!data.customer_id) {
    warnings.push('Customer ID tidak ditemukan di teks WA.');
  }
  if (!data.nama_cust || !data.hp_cust) {
    warnings.push('Nama atau Nomor HP customer perlu dicek manual.');
  }

  return {
    data,
    extraContacts,
    extractedMapsCoords,
    matchedFieldsCount,
    warnings,
  };
}

type TgFieldKey = keyof Omit<TelegramWoData, 'raw_tg_text' | 'fat_code_raw' | 'fat_label'>;

const TG_KEY_MAP: Record<string, TgFieldKey> = {
  'wo number': 'wo_number',
  'wo no': 'wo_number',
  'no wo': 'wo_number',
  'work order': 'wo_number',
  'work order number': 'wo_number',
  'subscription id': 'subscription_id',
  'sub id': 'subscription_id',
  'customer id': 'subscription_id',
  'cust id': 'subscription_id',
  coordinates: 'coordinates',
  coordinate: 'coordinates',
  koordinat: 'coordinates',
  'lat lng': 'coordinates',
  'lat long': 'coordinates',
  'task type': 'task_type',
  'task status': 'task_status',
  team: 'team',
  tim: 'team',
  'customer name': 'customer_name',
  'nama customer': 'customer_name',
  'contact number': 'contact_number',
  'no kontak': 'contact_number',
  contact: 'contact_number',
  'ikr date': 'ikr_date',
  'tanggal ikr': 'ikr_date',
  'slot time': 'slot_time',
  slot: 'slot_time',
  area: 'area',
  'cluster name': 'cluster_name',
  cluster: 'cluster_name',
  'homepass id': 'homepass_id',
  homepass: 'homepass_id',
  'hp id': 'homepass_id',
  'ticket no': 'ticket_no',
  'ticket number': 'ticket_no',
  'no ticket': 'ticket_no',
  'no tiket': 'ticket_no',
  'service address': 'service_address',
  address: 'service_address',
  alamat: 'service_address',
};

/**
 * Parser defensif untuk teks Data WO Telegram.
 */
export function parseTelegramWo(rawText: string): TgParseResult {
  const normalizedText = cleanInvisibleAndTrim(rawText);
  const data: Partial<TelegramWoData> = {
    raw_tg_text: rawText,
  };
  const warnings: string[] = [];

  if (!normalizedText) {
    return {
      data,
      matchedFieldsCount: 0,
      warnings: ['Teks WO Telegram masih kosong.'],
    };
  }

  const lines = normalizedText.split('\n');

  for (const originalLine of lines) {
    const trimmed = originalLine.trim();
    if (!trimmed || isSeparatorLine(trimmed)) {
      continue;
    }

    const cleanedLine = stripLeadingDecorations(trimmed);
    const kvMatch = cleanedLine.match(/^([^:;=]{1,40}?)\s*[:;=]\s*(.*)$/);
    if (!kvMatch) continue;

    const normKey = normalizeKey(kvMatch[1]);
    const rawVal = kvMatch[2].replace(/\s+/g, ' ').trim();
    const mappedField = TG_KEY_MAP[normKey];

    if (mappedField && rawVal) {
      data[mappedField] = rawVal;
    }
  }

  if (data.homepass_id) {
    const fatInfo = extractFatFromHomepass(data.homepass_id);
    data.fat_code_raw = fatInfo.rawSegment;
    data.fat_label = fatInfo.formattedLabel;
    if (!fatInfo.formattedLabel) {
      warnings.push(
        'Format Homepass ID tidak memiliki segmen titik yang cukup untuk auto-extract FAT.'
      );
    }
  } else {
    warnings.push('Homepass ID belum ditemukan di teks WO Telegram.');
  }

  if (!data.wo_number) {
    warnings.push('WO Number tidak terdeteksi.');
  }

  const tgCoreKeys: TgFieldKey[] = [
    'wo_number',
    'subscription_id',
    'coordinates',
    'task_type',
    'task_status',
    'team',
    'customer_name',
    'contact_number',
    'ikr_date',
    'slot_time',
    'area',
    'cluster_name',
    'homepass_id',
    'ticket_no',
    'service_address',
  ];
  const matchedFieldsCount = tgCoreKeys.filter((k) => Boolean(data[k]?.trim())).length;

  return {
    data,
    matchedFieldsCount,
    warnings,
  };
}
