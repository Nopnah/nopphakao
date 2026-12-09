import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseDataSourceUrl } from './sheetsUrl';
import { parseCsv, normalizeJsonPayload, toCsvString } from './csv';
import {
  profileDataset,
  filterDatasetRows,
  computeNumericSummary,
  countTodayEntries,
  buildDistribution,
  buildTimeSeries,
  countNewIncomingRows,
  parseFlexibleTimestamp,
  detectLocationColumns,
  getCascadingLocationOptions,
} from './analytics';
import {
  AUTO_REFRESH_24H_MS,
  DEFAULT_AUTO_REFRESH_SEC,
  formatRefreshRemaining,
  LOCKED_FALLBACK_CSV_URL,
  LOCKED_PRIMARY_CSV_URL,
} from '../config/defaultSource';
import { isForbiddenHeader } from './sanitize';

test('parseDataSourceUrl converts standard Google Sheets edit URL to CSV export URL', () => {
  const parsed = parseDataSourceUrl(
    'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=12345'
  );
  assert.equal(parsed.isValid, true);
  assert.equal(parsed.sourceType, 'google-sheet');
  assert.equal(parsed.spreadsheetId, '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms');
  assert.equal(parsed.gid, '12345');
  assert.equal(
    parsed.normalizedFetchUrl,
    'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/export?format=csv&gid=12345'
  );
});

test('parseDataSourceUrl handles published sheet, Apps Script web app, and Google Forms URL', () => {
  const pub = parseDataSourceUrl(
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vTestSheet/pubhtml?gid=99'
  );
  assert.equal(pub.sourceType, 'google-sheet-published');
  assert.equal(
    pub.normalizedFetchUrl,
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vTestSheet/pub?output=csv&gid=99'
  );

  const webApp = parseDataSourceUrl('https://script.google.com/macros/s/AKfycb123/exec');
  assert.equal(webApp.sourceType, 'web-app');
  assert.equal(webApp.isValid, true);

  const form = parseDataSourceUrl('https://docs.google.com/forms/d/1AbCdEfGhI/edit');
  assert.equal(form.sourceType, 'google-form');
  assert.equal(form.formId, '1AbCdEfGhI');
});

test('parseCsv parses quoted multiline headers and commas accurately', () => {
  const sample =
    'ประทับเวลา,ชื่อ,"5.1 ชนิดพืชใหม่\n(เลือกได้มากกว่า 1)",อายุ\r\n' +
    '"23/11/2026, 9:11:39",สมชาย,"กล้วย, ฝรั่ง, มะม่วง",55\r\n' +
    '"23/11/2026, 10:00:00",สมหญิง,"มะพร้าว, ""พิเศษ""",48\r\n';
  const parsed = parseCsv(sample);
  assert.equal(parsed.headers.length, 4);
  assert.equal(parsed.headers[2], '5.1 ชนิดพืชใหม่ (เลือกได้มากกว่า 1)');
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0]['ประทับเวลา'], '23/11/2026, 9:11:39');
  assert.equal(parsed.rows[1]['5.1 ชนิดพืชใหม่ (เลือกได้มากกว่า 1)'], 'มะพร้าว, "พิเศษ"');

  const roundTrip = parseCsv(toCsvString(parsed.headers, parsed.rows));
  assert.equal(roundTrip.rows.length, 2);
  assert.equal(roundTrip.rows[0]['ชื่อ'], 'สมชาย');
});

test('normalizeJsonPayload handles array of objects and values matrix', () => {
  const fromObjs = normalizeJsonPayload({
    data: [
      { ชื่อ: 'ก', คะแนน: 10 },
      { ชื่อ: 'ข', คะแนน: 20 },
    ],
  });
  assert.deepEqual(fromObjs.headers, ['ชื่อ', 'คะแนน']);
  assert.equal(fromObjs.rows[1]['คะแนน'], '20');
});

test('parseFlexibleTimestamp supports DD/MM/YYYY, HH:mm:ss and Buddhist Era years', () => {
  const dt1 = parseFlexibleTimestamp('23/11/2026, 9:11:39');
  assert.ok(dt1);
  assert.equal(dt1.getFullYear(), 2026);
  assert.equal(dt1.getMonth(), 10);
  assert.equal(dt1.getDate(), 23);
  assert.equal(dt1.getHours(), 9);

  const dt2 = parseFlexibleTimestamp('23/11/2569, 14:05:00');
  assert.ok(dt2);
  assert.equal(dt2.getFullYear(), 2026);
});

test('analytics engine profiles and analyzes real Zoning 2570 attachment data', () => {
  const filePath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/________________________Zoning2570______________a7556eb5'
  );
  const rawCsv = fs.readFileSync(filePath, 'utf8');
  const { headers, rows } = parseCsv(rawCsv);

  assert.equal(rows.length, 10);

  const profile = profileDataset(headers, rows);
  assert.equal(profile.timestampColumn, 'ประทับเวลา');
  assert.ok(profile.numericColumns.includes('อายุ'));
  assert.ok(profile.numericColumns.includes('3.2 ขนาดพื้นที่เข้าร่วมโครงการฯ (ไร่)'));
  assert.ok(!profile.numericColumns.includes('เลขบัตรประชาชน'));
  assert.ok(!profile.numericColumns.includes('เบอร์โทร'));
  assert.ok(profile.categoricalColumns.includes('ตำบล'));
  assert.ok(profile.multiSelectColumns.some((c) => c.includes('5.1 ชนิดพืชใหม่ที่ต้องการเปลี่ยน')));

  const areaSummary = computeNumericSummary(rows, '3.2 ขนาดพื้นที่เข้าร่วมโครงการฯ (ไร่)');
  assert.ok(areaSummary);
  assert.equal(areaSummary.sum, 20);
  assert.equal(areaSummary.average, 2);

  const todayStats = countTodayEntries(rows, profile.timestampColumn, new Date(2026, 10, 23, 12, 0, 0));
  assert.equal(todayStats.todayCount, 10);

  const filtered = filterDatasetRows(rows, profile, {
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    columnFilters: { 'ตำบล': 'โคกไทย' },
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]['ชื่อ - นามสกุล'], 'มานพ  กล้ากระโทก');

  const multiCol = profile.multiSelectColumns.find((c) => c.includes('5.1 ชนิดพืชใหม่'))!;
  const newCropDist = buildDistribution(rows, multiCol, true);
  assert.ok(newCropDist.some((d) => d.name === 'กล้วย' && d.value === 4));

  const series = buildTimeSeries(rows, profile.timestampColumn);
  assert.equal(series.granularity, 'hour');
  assert.deepEqual(
    series.points.map((p) => p.label),
    ['09:00', '10:00']
  );
  assert.equal(series.points[0].count, 4);
  assert.equal(series.points[1].count, 6);
});

test('countNewIncomingRows detects newly arrived submissions accurately', () => {
  const headers = ['ประทับเวลา', 'ชื่อ'];
  const prev = [
    { ประทับเวลา: '23/11/2026, 9:00:00', ชื่อ: 'A' },
    { ประทับเวลา: '23/11/2026, 9:05:00', ชื่อ: 'B' },
  ];
  const next = [
    ...prev,
    { ประทับเวลา: '23/11/2026, 9:10:00', ชื่อ: 'C' },
  ];
  assert.equal(countNewIncomingRows(prev, next, headers), 1);
  assert.equal(countNewIncomingRows(prev, prev, headers), 0);
});

test('detectLocationColumns and getCascadingLocationOptions support numbered headers and cascading filter hierarchy', () => {
  const headers = ['1. จังหวัด', '2. อำเภอ', '3. ตำบล', 'ชื่อ'];
  const rows = [
    { '1. จังหวัด': 'นครราชสีมา', '2. อำเภอ': 'ปักธงชัย', '3. ตำบล': 'ตะคุ', ชื่อ: 'ก' },
    { '1. จังหวัด': 'นครราชสีมา', '2. อำเภอ': 'ปักธงชัย', '3. ตำบล': 'โคกไทย', ชื่อ: 'ข' },
    { '1. จังหวัด': 'นครราชสีมา', '2. อำเภอ': 'สีคิ้ว', '3. ตำบล': 'ลาดบัวขาว', ชื่อ: 'ค' },
    { '1. จังหวัด': 'ขอนแก่น', '2. อำเภอ': 'เมืองขอนแก่น', '3. ตำบล': 'ในเมือง', ชื่อ: 'ง' },
  ];

  const cols = detectLocationColumns(headers, rows);
  assert.equal(cols.provinceCol, '1. จังหวัด');
  assert.equal(cols.districtCol, '2. อำเภอ');
  assert.equal(cols.subdistrictCol, '3. ตำบล');

  const allOpts = getCascadingLocationOptions(rows, cols, '__ALL__', '__ALL__');
  assert.deepEqual(allOpts.provinces, ['ขอนแก่น', 'นครราชสีมา']);
  assert.equal(allOpts.districts.length, 3);
  assert.equal(allOpts.subdistricts.length, 4);

  const koratOpts = getCascadingLocationOptions(rows, cols, 'นครราชสีมา', '__ALL__');
  assert.deepEqual(koratOpts.districts, ['ปักธงชัย', 'สีคิ้ว']);
  assert.deepEqual(koratOpts.subdistricts, ['โคกไทย', 'ตะคุ', 'ลาดบัวขาว']);

  const pakThongChaiOpts = getCascadingLocationOptions(rows, cols, 'นครราชสีมา', 'ปักธงชัย');
  assert.deepEqual(pakThongChaiOpts.subdistricts, ['โคกไทย', 'ตะคุ']);
});

test('locked Google Sheets primary/fallback CSV URLs and 24-hour auto-refresh are configured properly', () => {
  assert.equal(AUTO_REFRESH_24H_MS, 86_400_000);
  assert.equal(DEFAULT_AUTO_REFRESH_SEC, 86400);
  assert.equal(formatRefreshRemaining(86400), '24 ชม.');
  assert.equal(formatRefreshRemaining(86340), '23 ชม. 59 น.');
  assert.equal(formatRefreshRemaining(180), '3 น.');
  assert.equal(formatRefreshRemaining(45), '45 วิ');
  assert.equal(
    LOCKED_PRIMARY_CSV_URL,
    'https://docs.google.com/spreadsheets/d/1rxduQdZPWbxlToQOayTn2_z8cMrW-0WWKRXcFyYMG9Q/gviz/tq?tqx=out:csv&gid=1874202512'
  );
  assert.equal(
    LOCKED_FALLBACK_CSV_URL,
    'https://docs.google.com/spreadsheets/d/1rxduQdZPWbxlToQOayTn2_z8cMrW-0WWKRXcFyYMG9Q/export?format=csv&gid=1874202512'
  );
  const parsedPrimary = parseDataSourceUrl(LOCKED_PRIMARY_CSV_URL);
  const parsedFallback = parseDataSourceUrl(LOCKED_FALLBACK_CSV_URL);
  assert.equal(parsedPrimary.isValid, true);
  assert.equal(parsedPrimary.gid, '1874202512');
  assert.equal(parsedFallback.isValid, true);
  assert.equal(parsedFallback.gid, '1874202512');
});

test('isForbiddenHeader blocks all 5 restricted personal/land-tenure categories without false positives', () => {
  // Forbidden headers (including numbered prefixes)
  const shouldBlock = [
    'เลขบัตรประชาชน',
    '1.2 เลขบัตรประชาชน',
    'บัตรประชาชน',
    'เลขประจำตัวประชาชน',
    'รหัสประจำตัว',
    'ID Card',
    'เบอร์โทร',
    '2.1 เบอร์โทรศัพท์',
    'เบอร์ติดต่อ',
    'มือถือ',
    'Phone Number',
    'Tel',
    'บ้านเลขที่',
    '1.3 เลขที่บ้าน',
    'หมู่',
    '1.2 หมู่',
    '2.3 หมู่ที่',
    'หมู่บ้าน',
    '3.1 ประเภท การถือครองที่ดิน (เลือกตอบอย่างใดอย่างหนึ่ง)',
    'ประเภทการถือครองที่ดิน',
    'ชื่อ-สกุล เจ้าของ(ตามเอกสารสิทธิ์)',
    'เนื้อที่:ไร่ (มีเอกสารสิทธิ์)',
    'สิทธิ์ในที่ดิน',
  ];
  for (const h of shouldBlock) {
    assert.equal(isForbiddenHeader(h), true, `Expected header to be blocked: ${h}`);
  }

  // Allowed headers (must NOT be blocked)
  const shouldAllow = [
    'ประทับเวลา',
    'ชื่อ - นามสกุล',
    'อายุ',
    'เพศ',
    'ตำบล',
    'อำเภอ',
    'จังหวัด',
    'ข้อมูลเพิ่มเติม',
    'หมวดหมู่',
    '2.1 หมวดหมู่พืช',
    'ข้อมูลแปลงเกษตร',
    'ประเภทการปลูกพืช',
    'Satellite Layer',
    '4.1 ชนิดพืชเดิมที่ต้องการเปลี่ยน',
  ];
  for (const h of shouldAllow) {
    assert.equal(isForbiddenHeader(h), false, `Expected header to be allowed: ${h}`);
  }
});

test('parseCsv, search filter, and toCsvString completely strip restricted fields from real Zoning 2570 data', () => {
  const filePath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/________________________Zoning2570______________a7556eb5'
  );
  const rawCsv = fs.readFileSync(filePath, 'utf8');
  const { headers, rows } = parseCsv(rawCsv);

  // None of the 5 forbidden columns may remain in headers or row keys
  for (const h of headers) {
    assert.equal(isForbiddenHeader(h), false, `Leaked header: ${h}`);
  }
  assert.ok(!headers.includes('เลขบัตรประชาชน'));
  assert.ok(!headers.includes('เบอร์โทร'));
  assert.ok(!headers.includes('บ้านเลขที่'));
  assert.ok(!headers.includes('หมู่'));
  assert.ok(!headers.some((h) => h.includes('ถือครอง') || h.includes('เอกสารสิทธิ์')));

  // Verify searching by a real ID card or phone number from row 1 returns 0 results
  const profile = profileDataset(headers, rows);
  const searchById = filterDatasetRows(rows, profile, {
    searchQuery: '3301300609534',
    dateFrom: '',
    dateTo: '',
    columnFilters: {},
  });
  assert.equal(searchById.length, 0);

  const searchByPhone = filterDatasetRows(rows, profile, {
    searchQuery: '0634628294',
    dateFrom: '',
    dateTo: '',
    columnFilters: {},
  });
  assert.equal(searchByPhone.length, 0);

  // Verify CSV export never includes restricted columns or values
  const exported = toCsvString(profile.activeHeaders, rows);
  assert.ok(!exported.includes('3301300609534'));
  assert.ok(!exported.includes('0634628294'));
  assert.ok(!exported.includes('เลขบัตรประชาชน'));
  assert.ok(!exported.includes('เบอร์โทร'));
  assert.ok(!exported.includes('บ้านเลขที่'));
  assert.ok(!exported.includes('ถือครอง'));
  assert.ok(!exported.includes('เอกสารสิทธิ์'));
});

test('findLatestRowIndex and detectIncomingNewRows identify newly submitted Google Forms rows accurately', async () => {
  const { detectIncomingNewRows, findLatestRowIndex, getRowFingerprint } = await import(
    './analytics'
  );
  const testHeaders = ['ประทับเวลา', 'ชื่อ-สกุล', 'จังหวัด'];
  const initialRows = [
    { ประทับเวลา: '10/01/2026 09:00:00', 'ชื่อ-สกุล': 'เกษตรกร ก', จังหวัด: 'ชัยภูมิ' },
    { ประทับเวลา: '12/01/2026 14:30:00', 'ชื่อ-สกุล': 'เกษตรกร ข', จังหวัด: 'นครราชสีมา' },
  ];
  const nextRows = [
    ...initialRows,
    { ประทับเวลา: '15/01/2026 16:45:00', 'ชื่อ-สกุล': 'เกษตรกร ค', จังหวัด: 'ขอนแก่น' },
    { ประทับเวลา: '16/01/2026 08:15:00', 'ชื่อ-สกุล': 'เกษตรกร ง', จังหวัด: 'ชัยภูมิ' },
  ];

  assert.equal(findLatestRowIndex(initialRows, 'ประทับเวลา'), 1);
  assert.equal(findLatestRowIndex(nextRows, 'ประทับเวลา'), 3);

  const prevFps = initialRows.map((r) => getRowFingerprint(r, testHeaders));
  const detected = detectIncomingNewRows(
    prevFps,
    initialRows.length,
    nextRows,
    testHeaders,
    'ประทับเวลา'
  );

  assert.equal(detected.addedCount, 2);
  assert.equal(detected.newRowFingerprints.length, 2);
  assert.equal(detected.latestRowIndex, 3);
  assert.equal(
    detected.latestRowFingerprint,
    getRowFingerprint(nextRows[3], testHeaders)
  );

  // First visit with no previous snapshot reports addedCount 0 but still marks the latest row
  const firstVisit = detectIncomingNewRows([], 0, nextRows, testHeaders, 'ประทับเวลา');
  assert.equal(firstVisit.addedCount, 0);
  assert.equal(firstVisit.latestRowIndex, 3);
  assert.equal(
    firstVisit.latestRowFingerprint,
    getRowFingerprint(nextRows[3], testHeaders)
  );
});

test('buildDirectSheetFetchUrl targets Google Sheets /gviz/tq?tqx=out:csv directly without /api proxy', async () => {
  const { buildDirectSheetFetchUrl } = await import('../services/dataFetcher');
  const { LOCKED_PRIMARY_CSV_URL, LOCKED_FALLBACK_CSV_URL } = await import(
    '../config/defaultSource'
  );

  const primaryDirect = buildDirectSheetFetchUrl(LOCKED_PRIMARY_CSV_URL, 1700000000000);
  assert.ok(primaryDirect.startsWith('https://docs.google.com/spreadsheets/d/1rxduQdZPWbxlToQOayTn2_z8cMrW-0WWKRXcFyYMG9Q/gviz/tq'));
  assert.ok(primaryDirect.includes('tqx=out%3Acsv') || primaryDirect.includes('tqx=out:csv'));
  assert.ok(primaryDirect.includes('gid=1874202512'));
  assert.ok(primaryDirect.includes('_t=1700000000000'));
  assert.ok(!primaryDirect.includes('/api/'));

  const fallbackDirect = buildDirectSheetFetchUrl(LOCKED_FALLBACK_CSV_URL, 1700000000000);
  assert.ok(fallbackDirect.startsWith('https://docs.google.com/spreadsheets/d/1rxduQdZPWbxlToQOayTn2_z8cMrW-0WWKRXcFyYMG9Q/export'));
  assert.ok(fallbackDirect.includes('format=csv'));
  assert.ok(fallbackDirect.includes('gid=1874202512'));
  assert.ok(!fallbackDirect.includes('/api/'));
});



