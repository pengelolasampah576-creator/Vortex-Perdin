import { StaffMember } from '../constants';

export interface BridgeExpenseItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  isRiil?: boolean;
  riilPercentage?: number;
}

export interface BridgePerson {
  id: string;
  name: string;
  nip: string;
  jabatan: string;
  unitKerja: string;
  expenses: BridgeExpenseItem[];
  ket: string;
  riilDescription: string;
  spdNumber: string;
  spdDate: string;
  riilPercentage: number;
}

export interface BridgeHeaderPatch {
  st?: string;
  stDate?: string;
  spdNumber?: string;
  spdDate?: string;
  tujuan?: string;
  tujuanStartDate?: string;
  tujuanEndDate?: string;
  place?: string;
  signingPlace?: string;
  printDate?: string;
  listMakerName?: string;
  listMakerNip?: string;
  dasarPoints?: string[];
  hasilDescriptive?: string;
  hasilPoints?: string[];
  tahunAnggaran?: string;
  kegiatan?: string;
  subKegiatan?: string;
  kodeRekening?: string;
  penerimaDuit?: string;
  bendaharaName?: string;
  bendaharaNip?: string;
  pptkName?: string;
  pptkNip?: string;
  paName?: string;
  paNip?: string;
  inspectorName?: string;
  inspectorNip?: string;
  inspectorJabatan?: string;
  inspectorUnit?: string;
}

export interface SppdSyncResult {
  headerPatch: BridgeHeaderPatch;
  persons: BridgePerson[] | null;
  source: 'url' | 'postMessage' | 'manual';
  summary: {
    tujuan?: string;
    place?: string;
    tanggal?: string;
    personCount: number;
    personNames: string[];
  };
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

const DEGREE_PREFIXES_OR_SUFFIXES = new Set([
  's.pd', 's.pd.', 'spd', 'm.pd', 'm.pd.', 'mpd',
  's.e', 's.e.', 'se', 'm.m', 'm.m.', 'mm', 'm.si', 'm.si.', 'msi',
  's.sos', 's.sos.', 'ssos', 's.h', 's.h.', 'sh', 'm.h', 'm.h.', 'mh',
  's.t', 's.t.', 'st', 'm.t', 'm.t.', 'mt', 's.kom', 's.kom.', 'skom',
  'a.md', 'a.md.', 'a.md.ak', 'a.md.ak.', 'a.ks', 'a.ks.',
  's.ak', 's.ak.', 's.ab', 's.a.b', 's.a.b.', 's.ap', 's.ap.',
  's.ip', 's.ip.', 's.m', 's.m.', 's.tr.m', 's.tr.i.p', 's.tr.i.p.',
  's.hut', 's.hut.', 's.kep', 's.kep.', 'ns', 's.stp', 's.stp.',
  's.st', 's.s.t', 's.s.t.', 'frmp', 'dr', 'dr.', 'h.', 'hj.', 'drs.', 'dra.'
]);

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

function normalizeNip(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

function stripTitlesForMatch(name: string): string {
  // Remove common front titles (Dr., H., Hj.) and everything after first comma (degrees)
  const beforeComma = name.split(',')[0] || name;
  return beforeComma
    .replace(/^(dr\.?|prof\.?|ir\.?|drs\.?|dra\.?|h\.?|hj\.?)\s+/gi, '')
    .replace(/[.'’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function matchStaffMember(
  rawName: string,
  rawNip: string | undefined,
  staffList: StaffMember[]
): StaffMember | null {
  const cleanNip = rawNip ? normalizeNip(rawNip) : '';
  if (cleanNip && cleanNip.length >= 8) {
    const byNip = staffList.find((s) => normalizeNip(s.nip) === cleanNip);
    if (byNip) return byNip;
  }

  const cleanName = normalizeText(rawName);
  if (!cleanName) return null;

  // 1. Exact case-insensitive match
  const exact = staffList.find((s) => normalizeText(s.name) === cleanName);
  if (exact) return exact;

  // 2. Match ignoring punctuation/spacing differences
  const baseInput = stripTitlesForMatch(rawName);
  if (!baseInput) return null;

  const byBase = staffList.find((s) => stripTitlesForMatch(s.name) === baseInput);
  if (byBase) return byBase;

  // 3. Partial containment match (only if reasonably specific)
  if (baseInput.length >= 5) {
    const byContains = staffList.find((s) => {
      const staffBase = stripTitlesForMatch(s.name);
      return staffBase.includes(baseInput) || baseInput.includes(staffBase);
    });
    if (byContains) return byContains;
  }

  return null;
}

export function formatIndonesianDate(raw: string): string {
  const val = raw.trim();
  if (!val) return '';

  // ISO YYYY-MM-DD
  const isoMatch = val.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/);
  if (isoMatch) {
    const year = isoMatch[1];
    const monthIdx = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${INDONESIAN_MONTHS[monthIdx]} ${year}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = val.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const monthIdx = parseInt(dmyMatch[2], 10) - 1;
    const year = dmyMatch[3];
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${INDONESIAN_MONTHS[monthIdx]} ${year}`;
    }
  }

  return val;
}

export function parseDateRange(
  rawRange: string | undefined,
  rawStart?: string,
  rawEnd?: string
): { startDate?: string; endDate?: string; year?: string } {
  const formattedStart = rawStart ? formatIndonesianDate(rawStart) : '';
  const formattedEnd = rawEnd ? formatIndonesianDate(rawEnd) : '';

  if (formattedStart || formattedEnd) {
    const s = formattedStart || formattedEnd;
    const e = formattedEnd || formattedStart;
    const compressed = compressSameMonthRange(s, e);
    const yearMatch = (e || s).match(/\b(20\d{2})\b/);
    return {
      startDate: compressed.startDate,
      endDate: compressed.endDate,
      year: yearMatch ? yearMatch[1] : undefined
    };
  }

  if (!rawRange || !rawRange.trim()) {
    return {};
  }

  const text = rawRange.trim();
  const yearMatch = text.match(/\b(20\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : undefined;

  // Match separators like "s.d.", "s.d", "s/d", "sd", "-", "–", "hingga", "sampai"
  const rangeParts = text.split(/\s*(?:s\.?\s*d\.?|s\/d|hingga|sampai(?:\s+dengan)?|–|—|\s-\s)\s*/i);
  if (rangeParts.length >= 2) {
    const part1 = formatIndonesianDate(rangeParts[0]);
    const part2 = formatIndonesianDate(rangeParts[1]);
    const compressed = compressSameMonthRange(part1, part2);
    return {
      startDate: compressed.startDate,
      endDate: compressed.endDate,
      year: year || ((part2 || part1).match(/\b(20\d{2})\b/)?.[1])
    };
  }

  const single = formatIndonesianDate(text);
  return {
    startDate: single,
    endDate: single,
    year: year || single.match(/\b(20\d{2})\b/)?.[1]
  };
}

function compressSameMonthRange(startStr: string, endStr: string): { startDate: string; endDate: string } {
  const s = startStr.trim();
  const e = endStr.trim();
  if (!s || !e) return { startDate: s || e, endDate: e || s };

  // Pattern: "15" and "18 Oktober 2025" -> already compressed
  if (/^\d{1,2}$/.test(s)) {
    return { startDate: s, endDate: e };
  }

  // Pattern: "15 Oktober 2025" and "18 Oktober 2025" -> "15" and "18 Oktober 2025"
  const sMatch = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  const eMatch = e.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (sMatch && eMatch && sMatch[2].toLowerCase() === eMatch[2].toLowerCase() && sMatch[3] === eMatch[3]) {
    return {
      startDate: sMatch[1],
      endDate: `${eMatch[1]} ${eMatch[2]} ${eMatch[3]}`
    };
  }

  return { startDate: s, endDate: e };
}

function isDegreeToken(token: string): boolean {
  const normalized = token.trim().toLowerCase().replace(/\s+/g, '');
  if (!normalized) return false;
  if (DEGREE_PREFIXES_OR_SUFFIXES.has(normalized)) return true;
  // Matches typical Indonesian academic degrees like S.Pd, S.Sos, M.Si, A.Md, S.Tr.IP, etc.
  return /^(?:[sdm]\.(?:[a-z]{1,4}\.?)+|a\.md\.?(?:[a-z]{1,4}\.?)?|se|sh|mh|mm|st|mt|dr\.?|h\.?|hj\.?|ns\.?)$/i.test(normalized);
}

function splitNamesString(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Try JSON array first
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => (typeof x === 'string' ? x : x?.nama || x?.name || '')).filter(Boolean);
      }
    } catch {
      // fall through
    }
  }

  // Split by newlines, semicolons, or pipes
  if (/[\n;|]/.test(trimmed)) {
    return trimmed
      .split(/[\n;|]+/)
      .map((s) => s.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean);
  }

  // Handle " & " or " dan " only if both sides look like separate names without degrees or clear multi-word names
  // Be cautious with commas because of degrees like "Wahyu Gunawan, S.Pd."
  if (trimmed.includes(',')) {
    const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
    const reconstructed: string[] = [];
    for (const part of parts) {
      if (reconstructed.length > 0 && isDegreeToken(part)) {
        reconstructed[reconstructed.length - 1] = `${reconstructed[reconstructed.length - 1]}, ${part}`;
      } else {
        reconstructed.push(part);
      }
    }
    if (reconstructed.length > 1) {
      return reconstructed;
    }
  }

  return [trimmed.replace(/^\d+[.)]\s*/, '').trim()];
}

function pickFirstString(obj: Record<string, any>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    if (typeof val === 'number' && !Number.isNaN(val)) {
      return String(val);
    }
  }
  return undefined;
}

function normalizeDasar(raw: any): string[] | undefined {
  if (!raw) return undefined;
  if (Array.isArray(raw)) {
    const clean = raw.map((item) => String(item).trim()).filter(Boolean);
    return clean.length > 0 ? clean : undefined;
  }
  if (typeof raw === 'string' && raw.trim()) {
    if (raw.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
      } catch {
        // fall through
      }
    }
    const lines = raw
      .split(/[\n;|]+/)
      .map((s) => s.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean);
    return lines.length > 0 ? lines : undefined;
  }
  return undefined;
}

function buildPerson(
  rawEntry: any,
  staffList: StaffMember[],
  defaultSpdNumber: string,
  defaultSpdDate: string
): BridgePerson | null {
  if (!rawEntry) return null;

  let rawName = '';
  let rawNip = '';
  let rawJabatan = '';
  let rawUnitKerja = '';
  let rawSpdNumber = '';
  let rawSpdDate = '';
  let rawKet = '';
  let rawExpenses: BridgeExpenseItem[] | null = null;

  if (typeof rawEntry === 'string') {
    rawName = rawEntry.trim();
  } else if (typeof rawEntry === 'object') {
    rawName = pickFirstString(rawEntry, ['name', 'nama', 'namaLengkap', 'nama_lengkap', 'pegawai', 'pelaksana']) || '';
    rawNip = pickFirstString(rawEntry, ['nip', 'NIP', 'nip_pegawai']) || '';
    rawJabatan = pickFirstString(rawEntry, ['jabatan', 'pangkat', 'role', 'posisi']) || '';
    rawUnitKerja = pickFirstString(rawEntry, ['unitKerja', 'unit_kerja', 'skpd', 'instansi', 'unit']) || '';
    rawSpdNumber = pickFirstString(rawEntry, ['spdNumber', 'spd', 'noSpd', 'no_spd', 'nomorSpd', 'nomor_spd']) || '';
    rawSpdDate = pickFirstString(rawEntry, ['spdDate', 'tglSpd', 'tgl_spd', 'tanggalSpd', 'tanggal_spd']) || '';
    rawKet = pickFirstString(rawEntry, ['ket', 'keterangan', 'catatan']) || '';

    if (Array.isArray(rawEntry.expenses) && rawEntry.expenses.length > 0) {
      rawExpenses = rawEntry.expenses.map((exp: any) => ({
        id: exp.id || crypto.randomUUID(),
        description: exp.description || exp.uraian || exp.keterangan || 'Biaya Perjalanan Dinas',
        quantity: Number(exp.quantity ?? exp.qty ?? exp.jumlah ?? 1) || 1,
        unit: exp.unit || exp.satuan || 'Hari',
        rate: Number(exp.rate ?? exp.harga ?? exp.nominal ?? 0) || 0,
        isRiil: Boolean(exp.isRiil ?? exp.is_riil ?? false),
        riilPercentage: Number(exp.riilPercentage ?? exp.persen_riil ?? 30)
      }));
    }
  }

  if (!rawName && !rawNip) return null;

  const matched = matchStaffMember(rawName, rawNip, staffList);

  const finalName = matched?.name || rawName;
  const finalNip = rawNip || matched?.nip || '';
  const finalJabatan = rawJabatan || matched?.jabatan || '';
  const finalUnitKerja = rawUnitKerja || matched?.unitKerja || 'Inspektorat Daerah Kabupaten Tabalong';

  return {
    id: crypto.randomUUID(),
    name: finalName,
    nip: finalNip,
    jabatan: finalJabatan,
    unitKerja: finalUnitKerja,
    ket: rawKet || '',
    riilDescription: 'Biaya penginapan pegawai dibawah ini yang tidak dapat diperoleh bukti-bukti pengeluaran meliputi :',
    spdNumber: rawSpdNumber || defaultSpdNumber,
    spdDate: rawSpdDate ? formatIndonesianDate(rawSpdDate) : defaultSpdDate,
    riilPercentage: 30,
    expenses: rawExpenses || [
      { id: crypto.randomUUID(), description: 'Uang Harian', quantity: 1, unit: 'Hari', rate: 0, isRiil: false, riilPercentage: 30 }
    ]
  };
}

/**
 * Normalizes any SPPD Smart payload (URL params, postMessage object, or JSON import)
 * into a Vortex Perdin header patch and list of persons matched against the Staff Database.
 */
export function normalizeSppdPayload(
  rawInput: Record<string, any>,
  staffList: StaffMember[],
  source: 'url' | 'postMessage' | 'manual'
): SppdSyncResult | null {
  if (!rawInput || typeof rawInput !== 'object') return null;

  // Unwrap nested payload/data if present
  const nested =
    (rawInput.payload && typeof rawInput.payload === 'object' ? rawInput.payload : null) ||
    (rawInput.data && typeof rawInput.data === 'object' && !Array.isArray(rawInput.data) ? rawInput.data : null);

  const data: Record<string, any> = nested ? { ...rawInput, ...nested } : { ...rawInput };

  // If payload itself is already a full Vortex SavedWorksheet format ({ header, persons })
  if (data.header && typeof data.header === 'object') {
    const h = data.header;
    const rawPersons = Array.isArray(data.persons) ? data.persons : [];
    const mappedPersons = rawPersons
      .map((p: any) => buildPerson(p, staffList, h.spdNumber || '', h.spdDate || ''))
      .filter((p): p is BridgePerson => p !== null);

    return {
      headerPatch: { ...h },
      persons: mappedPersons.length > 0 ? mappedPersons : null,
      source,
      summary: {
        tujuan: h.tujuan,
        place: h.place,
        tanggal: h.tujuanStartDate && h.tujuanEndDate ? `${h.tujuanStartDate} - ${h.tujuanEndDate}` : h.tujuanStartDate,
        personCount: mappedPersons.length,
        personNames: mappedPersons.map((p) => p.name)
      }
    };
  }

  // Extract raw fields using common SPPD Smart / Indonesian naming conventions
  const rawTema = pickFirstString(data, [
    'tema', 'maksud', 'perihal', 'kegiatan_perdin', 'uraian', 'judul', 'aktivitas', 'nama_kegiatan'
  ]);
  const rawTujuan = pickFirstString(data, [
    'tujuan', 'destination', 'tujuan_perjalanan', 'kota_tujuan', 'tempat_tujuan'
  ]);
  const rawPlace = pickFirstString(data, [
    'place', 'tempat', 'lokasi', 'kota', 'daerah', 'alamat_tujuan', 'tempat_acara'
  ]);

  let finalTujuan: string | undefined;
  let finalPlace: string | undefined = rawPlace;

  if (rawTema && rawTujuan) {
    // SPPD Smart passes ?tema=<maksud/kegiatan>&tujuan=<kota/lokasi>
    // unless `tujuan` itself is already the long description
    const tujuanLooksLikePlace =
      rawTujuan.length <= 60 &&
      !/^(mengikuti|menghadiri|melaksanakan|melakukan|dalam rangka|monitoring|evaluasi|audit|reviu|konsultasi|koordinasi)/i.test(rawTujuan);

    if (!finalPlace && tujuanLooksLikePlace) {
      finalPlace = rawTujuan;
    }

    if (rawTema.toLowerCase().includes(rawTujuan.toLowerCase())) {
      finalTujuan = rawTema;
    } else if (tujuanLooksLikePlace) {
      finalTujuan = `${rawTema} di ${rawTujuan}`;
    } else {
      finalTujuan = rawTema;
    }
  } else if (rawTema) {
    finalTujuan = rawTema;
  } else if (rawTujuan) {
    finalTujuan = rawTujuan;
  }

  const rawTanggal = pickFirstString(data, [
    'tanggal', 'tgl', 'tanggal_kegiatan', 'waktu', 'periode', 'tgl_pelaksanaan'
  ]);
  const rawStart = pickFirstString(data, [
    'tujuanStartDate', 'tanggal_mulai', 'tgl_mulai', 'tanggalMulai', 'tglMulai',
    'tanggal_berangkat', 'tgl_berangkat', 'tanggalBerangkat', 'startDate', 'start_date'
  ]);
  const rawEnd = pickFirstString(data, [
    'tujuanEndDate', 'tanggal_selesai', 'tgl_selesai', 'tanggalSelesai', 'tglSelesai',
    'tanggal_kembali', 'tgl_kembali', 'tanggalKembali', 'endDate', 'end_date'
  ]);

  const parsedDates = parseDateRange(rawTanggal, rawStart, rawEnd);

  const st = pickFirstString(data, ['st', 'no_st', 'noSt', 'nomor_st', 'nomorSt', 'stNumber', 'surat_tugas']);
  const rawStDate = pickFirstString(data, ['stDate', 'tgl_st', 'tglSt', 'tanggal_st', 'tanggalSt']);
  const stDate = rawStDate ? formatIndonesianDate(rawStDate) : undefined;

  const spdNumber = pickFirstString(data, ['spdNumber', 'spd', 'no_spd', 'noSpd', 'nomor_spd', 'nomorSpd']);
  const rawSpdDate = pickFirstString(data, ['spdDate', 'tgl_spd', 'tglSpd', 'tanggal_spd', 'tanggalSpd']);
  const spdDate = rawSpdDate ? formatIndonesianDate(rawSpdDate) : undefined;

  const rawPrintDate = pickFirstString(data, ['printDate', 'tgl_cetak', 'tglCetak', 'tanggal_cetak', 'tanggalCetak']);
  const printDate = rawPrintDate ? formatIndonesianDate(rawPrintDate) : undefined;

  const signingPlace = pickFirstString(data, ['signingPlace', 'tempat_ttd', 'tempatTtd']);
  const tahunAnggaran =
    pickFirstString(data, ['tahunAnggaran', 'tahun_anggaran', 'tahun', 'year']) ||
    parsedDates.year;

  const dasarPoints = normalizeDasar(data.dasarPoints ?? data.dasar ?? data.dasar_surat);
  const hasilPoints = normalizeDasar(data.hasilPoints ?? data.hasil);
  const hasilDescriptive = pickFirstString(data, ['hasilDescriptive', 'hasil_deskripsi']);

  const kegiatan = pickFirstString(data, ['kegiatan', 'program_kegiatan']);
  const subKegiatan = pickFirstString(data, ['subKegiatan', 'sub_kegiatan']);
  const kodeRekening = pickFirstString(data, ['kodeRekening', 'kode_rekening', 'rekening']);
  const penerimaDuit = pickFirstString(data, ['penerimaDuit', 'sudah_terima_dari']);

  const bendaharaName = pickFirstString(data, ['bendaharaName', 'bendahara', 'nama_bendahara']);
  const bendaharaNip = pickFirstString(data, ['bendaharaNip', 'nip_bendahara']);
  const pptkName = pickFirstString(data, ['pptkName', 'pptk', 'nama_pptk']);
  const pptkNip = pickFirstString(data, ['pptkNip', 'nip_pptk']);
  const paName = pickFirstString(data, ['paName', 'pa', 'nama_pa', 'pengguna_anggaran']);
  const paNip = pickFirstString(data, ['paNip', 'nip_pa']);
  const inspectorName = pickFirstString(data, ['inspectorName', 'inspektur', 'nama_inspektur']);
  const inspectorNip = pickFirstString(data, ['inspectorNip', 'nip_inspektur']);

  // Parse persons from arrays or string fields
  const personEntries: any[] = [];
  const arraySource = data.persons || data.pelaksana || data.pegawai || data.peserta || data.anggota;
  if (Array.isArray(arraySource)) {
    personEntries.push(...arraySource);
  } else if (typeof arraySource === 'string' && arraySource.trim()) {
    const names = splitNamesString(arraySource);
    names.forEach((n) => personEntries.push(n));
  }

  // Fallback to singular/comma-separated nama fields if array wasn't provided
  if (personEntries.length === 0) {
    const rawNama = pickFirstString(data, ['nama', 'name', 'nama_pegawai', 'namaPegawai', 'person']);
    const rawNip = pickFirstString(data, ['nip', 'nip_pegawai', 'nipPegawai']);
    const rawJabatan = pickFirstString(data, ['jabatan', 'pangkat']);
    const rawUnitKerja = pickFirstString(data, ['unitKerja', 'unit_kerja', 'skpd']);

    if (rawNama) {
      const splitNames = splitNamesString(rawNama);
      if (splitNames.length === 1) {
        personEntries.push({
          name: splitNames[0],
          nip: rawNip,
          jabatan: rawJabatan,
          unitKerja: rawUnitKerja
        });
      } else {
        const splitNips = rawNip ? rawNip.split(/[\n;|,]+/).map((n) => n.trim()) : [];
        splitNames.forEach((n, idx) => {
          personEntries.push({
            name: n,
            nip: splitNips[idx] || undefined
          });
        });
      }
    }
  }

  const mappedPersons = personEntries
    .map((entry) => buildPerson(entry, staffList, spdNumber || '', spdDate || ''))
    .filter((p): p is BridgePerson => p !== null);

  // Check if anything meaningful was extracted at all
  const hasAnyHeaderField = Boolean(
    finalTujuan ||
      finalPlace ||
      parsedDates.startDate ||
      parsedDates.endDate ||
      st ||
      stDate ||
      spdNumber ||
      spdDate ||
      dasarPoints
  );

  if (!hasAnyHeaderField && mappedPersons.length === 0) {
    return null;
  }

  const explicitPenerimaName = pickFirstString(data, ['listMakerName', 'penerima', 'nama_penerima']);
  const explicitPenerimaNip = pickFirstString(data, ['listMakerNip', 'nip_penerima']);

  const firstPerson = mappedPersons[0];
  const headerPatch: BridgeHeaderPatch = {};

  if (finalTujuan) headerPatch.tujuan = finalTujuan;
  if (finalPlace) headerPatch.place = finalPlace;
  if (parsedDates.startDate) headerPatch.tujuanStartDate = parsedDates.startDate;
  if (parsedDates.endDate) headerPatch.tujuanEndDate = parsedDates.endDate;
  if (st) headerPatch.st = st;
  if (stDate) headerPatch.stDate = stDate;
  if (spdNumber) headerPatch.spdNumber = spdNumber;
  if (spdDate) headerPatch.spdDate = spdDate;
  if (printDate) headerPatch.printDate = printDate;
  if (signingPlace) headerPatch.signingPlace = signingPlace;
  if (tahunAnggaran) headerPatch.tahunAnggaran = tahunAnggaran;
  if (dasarPoints) headerPatch.dasarPoints = dasarPoints;
  if (hasilPoints) headerPatch.hasilPoints = hasilPoints;
  if (hasilDescriptive) headerPatch.hasilDescriptive = hasilDescriptive;
  if (kegiatan) headerPatch.kegiatan = kegiatan;
  if (subKegiatan) headerPatch.subKegiatan = subKegiatan;
  if (kodeRekening) headerPatch.kodeRekening = kodeRekening;
  if (penerimaDuit) headerPatch.penerimaDuit = penerimaDuit;
  if (bendaharaName) headerPatch.bendaharaName = bendaharaName;
  if (bendaharaNip) headerPatch.bendaharaNip = bendaharaNip;
  if (pptkName) headerPatch.pptkName = pptkName;
  if (pptkNip) headerPatch.pptkNip = pptkNip;
  if (paName) headerPatch.paName = paName;
  if (paNip) headerPatch.paNip = paNip;
  if (inspectorName) headerPatch.inspectorName = inspectorName;
  if (inspectorNip) headerPatch.inspectorNip = inspectorNip;

  if (explicitPenerimaName) {
    const matchedPenerima = matchStaffMember(explicitPenerimaName, explicitPenerimaNip, staffList);
    headerPatch.listMakerName = matchedPenerima?.name || explicitPenerimaName;
    headerPatch.listMakerNip = explicitPenerimaNip || matchedPenerima?.nip || '';
  } else if (firstPerson) {
    headerPatch.listMakerName = firstPerson.name;
    headerPatch.listMakerNip = firstPerson.nip;
  }

  return {
    headerPatch,
    persons: mappedPersons.length > 0 ? mappedPersons : null,
    source,
    summary: {
      tujuan: finalTujuan,
      place: finalPlace,
      tanggal:
        parsedDates.startDate && parsedDates.endDate && parsedDates.startDate !== parsedDates.endDate
          ? `${parsedDates.startDate} s.d ${parsedDates.endDate}`
          : parsedDates.startDate || parsedDates.endDate,
      personCount: mappedPersons.length,
      personNames: mappedPersons.map((p) => p.name)
    }
  };
}

/**
 * Extracts SPPD Smart parameters from window.location.search or hash query string.
 */
export function extractSppdFromUrl(staffList: StaffMember[]): SppdSyncResult | null {
  if (typeof window === 'undefined') return null;

  let queryString = window.location.search;
  if (!queryString && window.location.hash.includes('?')) {
    queryString = window.location.hash.slice(window.location.hash.indexOf('?'));
  }

  if (!queryString || queryString.length <= 1) return null;

  const params = new URLSearchParams(queryString);
  const rawObj: Record<string, any> = {};

  params.forEach((value, key) => {
    if (value && value.trim()) {
      rawObj[key] = value.trim();
    }
  });

  // Check if a JSON/Base64 payload was passed inside `data` or `payload` or `json`
  const encodedPayload = rawObj.data || rawObj.payload || rawObj.json;
  if (encodedPayload) {
    try {
      const parsed = JSON.parse(encodedPayload);
      if (parsed && typeof parsed === 'object') {
        Object.assign(rawObj, parsed);
      }
    } catch {
      try {
        const decoded = decodeURIComponent(escape(atob(encodedPayload)));
        const parsed = JSON.parse(decoded);
        if (parsed && typeof parsed === 'object') {
          Object.assign(rawObj, parsed);
        }
      } catch {
        // ignore invalid encoded payload
      }
    }
  }

  return normalizeSppdPayload(rawObj, staffList, 'url');
}

/**
 * Parses pasted JSON or plain key-value text from SPPD Smart ("Salin Teks" / "Download JSON").
 */
export function parsePastedSppdText(rawText: string, staffList: StaffMember[]): SppdSyncResult | null {
  const text = rawText.trim();
  if (!text) return null;

  // 1. Try JSON parse (object or array)
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      const target = Array.isArray(parsed) ? parsed[0] : parsed;
      if (target && typeof target === 'object') {
        return normalizeSppdPayload(target, staffList, 'manual');
      }
    } catch {
      // fall through to text parsing
    }
  }

  // 2. Try URL string paste (e.g. https://vortex-perdin.vercel.app?nama=...)
  if (text.includes('?') && (text.includes('nama=') || text.includes('tujuan=') || text.includes('tema='))) {
    try {
      const qIdx = text.indexOf('?');
      const params = new URLSearchParams(text.slice(qIdx));
      const rawObj: Record<string, any> = {};
      params.forEach((v, k) => {
        if (v.trim()) rawObj[k] = v.trim();
      });
      return normalizeSppdPayload(rawObj, staffList, 'manual');
    } catch {
      // fall through
    }
  }

  // 3. Parse key-value lines (e.g., "Nama: ...", "Tanggal: ...", "Tema: ...", "Tujuan: ...")
  const rawObj: Record<string, any> = {};
  const lines = text.split(/\r?\n/);
  let currentKey = '';

  for (const line of lines) {
    const cleanLine = line.trim();
    if (!cleanLine) continue;

    const kvMatch = cleanLine.match(/^([A-Za-z0-9\s/._-]+?)\s*:\s*(.+)$/);
    if (kvMatch) {
      const label = kvMatch[1].toLowerCase().trim();
      const value = kvMatch[2].trim();

      if (label.includes('nama') || label.includes('pelaksana') || label.includes('pegawai') || label.includes('petugas')) {
        currentKey = 'nama';
        rawObj.nama = rawObj.nama ? `${rawObj.nama}\n${value}` : value;
      } else if (label === 'nip' || label.includes('nip ')) {
        currentKey = 'nip';
        rawObj.nip = rawObj.nip ? `${rawObj.nip}\n${value}` : value;
      } else if (label.includes('tema') || label.includes('maksud') || label.includes('kegiatan') || label.includes('perihal')) {
        currentKey = 'tema';
        rawObj.tema = value;
      } else if (label.includes('tujuan') || label.includes('tempat') || label.includes('lokasi')) {
        currentKey = 'tujuan';
        rawObj.tujuan = value;
      } else if (label.includes('tanggal st') || label.includes('tgl st')) {
        currentKey = 'stDate';
        rawObj.stDate = value;
      } else if (label.includes('tanggal spd') || label.includes('tgl spd')) {
        currentKey = 'spdDate';
        rawObj.spdDate = value;
      } else if (label.includes('tanggal') || label.includes('tgl') || label.includes('waktu')) {
        currentKey = 'tanggal';
        rawObj.tanggal = value;
      } else if (label.includes('st') || label.includes('surat tugas')) {
        currentKey = 'st';
        rawObj.st = value;
      } else if (label.includes('spd')) {
        currentKey = 'spdNumber';
        rawObj.spdNumber = value;
      } else if (label.includes('dasar')) {
        currentKey = 'dasar';
        rawObj.dasar = value;
      } else {
        currentKey = '';
      }
    } else if (currentKey === 'nama') {
      rawObj.nama = `${rawObj.nama}\n${cleanLine.replace(/^[-•\d.)]+\s*/, '')}`;
    } else if (currentKey === 'dasar') {
      rawObj.dasar = `${rawObj.dasar}\n${cleanLine}`;
    }
  }

  return normalizeSppdPayload(rawObj, staffList, 'manual');
}
