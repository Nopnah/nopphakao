import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from './csv';
import {
  extractPlotFeatures,
  sortPolygonPointsClockwise,
  toRenderableImageUrl,
  utmToLatLng,
} from './geo';
import {
  analyzeCategoryDonut,
  analyzeCropTransitions,
  analyzeLaborCosts,
  analyzeSoilSuitability,
  parseLaborCostBaht,
} from './agriAnalytics';
import {
  findBoundaryFeature,
  normalizeThaiAdminName,
  type GeoJsonCollection,
} from './thailandBoundaryMatch';

const samplePath = path.resolve(
  process.cwd(),
  'public/assets/aistudio/________________________Zoning2570______________a7556eb5'
);
const { headers, rows } = parseCsv(fs.readFileSync(samplePath, 'utf8'));

test('utmToLatLng converts UTM Zone 47N and 48N coordinates accurately into Thailand Lat/Lng', () => {
  // Row 1: Zone 47N (817846, 1631905) -> Pak Thong Chai, Nakhon Ratchasima (~14.74 N, ~101.95 E)
  const p47 = utmToLatLng(817846, 1631905, '47');
  assert.ok(p47);
  assert.ok(p47.lat > 14.5 && p47.lat < 15.0);
  assert.ok(p47.lng > 101.8 && p47.lng < 102.2);

  // Row 10: Zone 48N (187318, 1634592) -> Khok Thai, Pak Thong Chai (~14.76 N, ~102.09 E)
  const p48 = utmToLatLng(187318, 1634592, '48');
  assert.ok(p48);
  assert.ok(p48.lat > 14.5 && p48.lat < 15.0);
  assert.ok(p48.lng > 101.9 && p48.lng < 102.3);
});

test('extractPlotFeatures extracts 4-point polygons and resolves mixed 47N/48N zones automatically', () => {
  const { schema, features } = extractPlotFeatures(headers, rows, 'auto');
  assert.equal(schema.pointPairs.length, 4);
  assert.equal(features.length, 10);
  assert.equal(features[0].zoneUsed, '47');
  assert.equal(features[0].polygonPoints.length, 4);
  assert.equal(features[9].zoneUsed, '48');
  assert.equal(features[9].farmerName.replace(/\s+/g, ' '), 'มานพ กล้ากระโทก');

  // Manual override to Zone 48N
  const forced48 = extractPlotFeatures(headers, rows, '48');
  assert.ok(forced48.features.every((f) => f.zoneUsed === '48'));
});

test('analyzeCropTransitions summarizes old vs new crops and transition pairs', () => {
  const analysis = analyzeCropTransitions(headers, rows);
  assert.equal(analysis.totalPlotsAnalyzed, 10);
  assert.equal(analysis.oldCropCol, '4.1 ชนิดพืชเดิมที่ต้องการเปลี่ยน');
  assert.ok(analysis.newCropCol?.includes('5.1 ชนิดพืชใหม่ที่ต้องการเปลี่ยน'));

  const rice = analysis.comparisonItems.find((i) => i.cropName === 'ข้าว');
  assert.ok(rice);
  assert.equal(rice.oldPlotCount, 9);
  assert.equal(rice.oldAreaRai, 18);

  const banana = analysis.comparisonItems.find((i) => i.cropName === 'กล้วย');
  assert.ok(banana);
  assert.equal(banana.newPlotCount, 4);
  assert.equal(banana.newAreaRai, 8);

  // Top pair should be ข้าว -> กล้วย (4 plots)
  const riceToBanana = analysis.transitionPairs.find(
    (p) => p.fromCrop === 'ข้าว' && p.toCrop === 'กล้วย'
  );
  assert.ok(riceToBanana);
  assert.equal(riceToBanana.plotCount, 4);
});

test('parseLaborCostBaht and analyzeLaborCosts handle exact numbers and Thai cost brackets', () => {
  assert.deepEqual(parseLaborCostBaht('1,500'), { value: 1500, isEstimated: false });
  assert.deepEqual(parseLaborCostBaht('น้อยกว่า 1,000 บาท'), { value: 500, isEstimated: true });
  assert.deepEqual(parseLaborCostBaht('1,000-3,000 บาท'), { value: 2000, isEstimated: true });

  const labor = analyzeLaborCosts(headers, rows);
  assert.equal(labor.totalRecordsWithCost, 10);
  assert.equal(labor.isBracketEstimated, true);
  // 9 rows at 500 + 1 row at 2000 => 6500 / 10 = 650
  assert.equal(labor.overallAverageCost, 650);
  assert.ok(labor.byNewCrop.length > 0);
  assert.ok(labor.availableAreaColumns.includes('ตำบล'));
});

test('findBoundaryFeature resolves Thailand GeoJSON boundaries at province, district, and subdistrict levels', () => {
  assert.equal(normalizeThaiAdminName('จ.นครราชสีมา'), 'นครราชสีมา');
  assert.equal(normalizeThaiAdminName('อำเภอปักธงชัย'), 'ปักธงชัย');
  assert.equal(normalizeThaiAdminName('ต.ตะคุ'), 'ตะคุ');

  const geoDir = path.resolve(process.cwd(), 'data/geo');
  const provinces = JSON.parse(
    fs.readFileSync(path.join(geoDir, 'provinces.geojson'), 'utf8')
  ) as GeoJsonCollection;
  const districts = JSON.parse(
    fs.readFileSync(path.join(geoDir, 'districts.geojson'), 'utf8')
  ) as GeoJsonCollection;
  const subdistricts = JSON.parse(
    fs.readFileSync(path.join(geoDir, 'subdistricts.geojson'), 'utf8')
  ) as GeoJsonCollection;

  const provMatch = findBoundaryFeature(
    { provinces, districts, subdistricts },
    { province: 'จ.นครราชสีมา' }
  );
  assert.equal(provMatch.level, 'province');
  assert.equal(provMatch.feature?.properties.pro_th, 'นครราชสีมา');

  const distMatch = findBoundaryFeature(
    { provinces, districts, subdistricts },
    { province: 'นครราชสีมา', district: 'ปักธงชัย' }
  );
  assert.equal(distMatch.level, 'district');
  assert.equal(distMatch.feature?.properties.amp_th, 'ปักธงชัย');

  const subMatch = findBoundaryFeature(
    { provinces, districts, subdistricts },
    { province: 'นครราชสีมา', district: 'ปักธงชัย', subdistrict: 'ตะคุ' }
  );
  assert.equal(subMatch.level, 'subdistrict');
  assert.equal(subMatch.feature?.properties.tam_th, 'ตะคุ');
});

test('sortPolygonPointsClockwise orders bowtie vertices clockwise without crossing edges', () => {
  // Intentionally scrambled bowtie order: BL -> TR -> TL -> BR
  const scrambled = [
    { lat: 14.0, lng: 101.0, easting: 0, northing: 0, pointIndex: 1 },
    { lat: 14.1, lng: 101.1, easting: 0, northing: 0, pointIndex: 2 },
    { lat: 14.1, lng: 101.0, easting: 0, northing: 0, pointIndex: 3 },
    { lat: 14.0, lng: 101.1, easting: 0, northing: 0, pointIndex: 4 },
  ];
  const sorted = sortPolygonPointsClockwise(scrambled);
  assert.deepEqual(
    sorted.map((p) => p.pointIndex),
    [3, 2, 4, 1]
  );
});

test('toRenderableImageUrl normalizes Google Drive links and extractPlotFeatures captures suitability & images', () => {
  assert.equal(
    toRenderableImageUrl('https://drive.google.com/open?id=AbC123_xyz'),
    'https://drive.google.com/thumbnail?id=AbC123_xyz&sz=w1000'
  );
  assert.equal(
    toRenderableImageUrl('https://drive.google.com/file/d/FileId999/view?usp=sharing'),
    'https://drive.google.com/thumbnail?id=FileId999&sz=w1000'
  );

  const customHeaders = [
    ...headers,
    'รูปถ่ายแปลงเกษตร',
  ];
  const customRow = {
    ...rows[0],
    'รูปถ่ายแปลงเกษตร': 'https://drive.google.com/open?id=TestPlotImg1',
  };
  const { features } = extractPlotFeatures(customHeaders, [customRow], 'auto');
  assert.equal(features.length, 1);
  assert.equal(features[0].oldSuitability, 'N');
  assert.equal(features[0].newSuitability, 'S2');
  assert.equal(features[0].images.length, 1);
  assert.equal(
    features[0].images[0].previewUrl,
    'https://drive.google.com/thumbnail?id=TestPlotImg1&sz=w1000'
  );
});

test('analyzeSoilSuitability computes S1/S2/S3/N distribution with standard agricultural colors', () => {
  const result = analyzeSoilSuitability(headers, rows);
  assert.equal(result.column, '4.2 ระดับชั้นความเหมาะสมของดินกับพืชเดิม');
  assert.equal(result.totalCount, 10);
  assert.deepEqual(
    result.segments.map((s) => ({ code: s.code, color: s.color, count: s.count })),
    [
      { code: 'S1', color: '#60A04B', count: 0 },
      { code: 'S2', color: '#92C55A', count: 0 },
      { code: 'S3', color: '#F4D55D', count: 7 },
      { code: 'N', color: '#B8B8B8', count: 3 },
    ]
  );
});

test('analyzeCategoryDonut summarizes ประเภทการปลูกพืช and เคยเข้าร่วม with earth-green palette', () => {
  const fullPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/________________________Zoning2570______________f4c9055a'
  );
  const parsed20 = parseCsv(fs.readFileSync(fullPath, 'utf8'));

  const planting = analyzeCategoryDonut(parsed20.headers, parsed20.rows, [
    /^ประเภทการปลูกพืช$/i,
    /ประเภทการปลูกพืช/i,
  ]);
  assert.equal(planting.column, 'ประเภทการปลูกพืช');
  assert.equal(planting.totalCount, 20);
  assert.equal(planting.slices.length, 2);
  assert.equal(planting.slices[0].color, '#2D7A31');
  assert.equal(planting.slices[1].color, '#559E45');
  assert.equal(planting.slices[0].percentage, 50);
  assert.equal(planting.slices[1].percentage, 50);

  const participation = analyzeCategoryDonut(parsed20.headers, parsed20.rows, [/เคยเข้าร่วม/i]);
  assert.ok(participation.column?.includes('เคยเข้าร่วม'));
  assert.equal(participation.totalCount, 20);
  assert.equal(participation.slices[0].name, 'ไม่เคย');
  assert.equal(participation.slices[0].percentage, 100);
  assert.equal(participation.slices[0].color, '#2D7A31');
});

test('computeOverviewKpis computes total plots, total area in Rai, avg labor cost, and target area counts', async () => {
  const { computeOverviewKpis } = await import('./agriAnalytics');
  const kpis = computeOverviewKpis(headers, rows);
  assert.equal(kpis.totalPlots, 10);
  assert.ok(kpis.totalAreaRai > 0);
  assert.ok(kpis.averageAreaRai > 0);
  assert.ok(kpis.averageLaborCost > 0);
  assert.ok(kpis.provinceCount >= 1);
  assert.ok(kpis.districtCount >= 1);
  assert.ok(kpis.subdistrictCount >= 1);
});

test('analyzeSoilProblems, analyzeMarketChannels, analyzeNewCropSkills, and analyzeKnowledgeSources parse and aggregate accurately', async () => {
  const {
    analyzeSoilProblems,
    analyzeMarketChannels,
    analyzeNewCropSkills,
    analyzeKnowledgeSources,
  } = await import('./agriAnalytics');

  const syntheticHeaders = [
    '4.3 การผลิตและประสิทธิภาพการผลิตพืชเดิมในปัจจุบัน (สภาพดิน)',
    '4.6 ช่องการตลาด',
    '5.3 ทักษะ ความรู้พืชใหม่ ชนิดที่ 1',
    '5.4 ที่มาความรู้ และวิธีถ่ายทอดองค์ความรู้ของพืชชนิดใหม่ที่ได้รับ',
  ];
  const syntheticRows = [
    {
      [syntheticHeaders[0]]: 'ขาดธาตุอาหารพืช, ไม่กักเก็บน้ำ',
      [syntheticHeaders[1]]: 'ตลาดในชุมชน, โรงงานอุตสาหกรรม',
      [syntheticHeaders[2]]: 'ไม่มีความรู้ ไม่มีทักษะ/ประสบการณ์',
      [syntheticHeaders[3]]: 'การฝึกอบรมจากเจ้าหน้าที่,  ติดตามจากสื่อต่างๆ , ',
    },
    {
      [syntheticHeaders[0]]: 'ขาดธาตุอาหารพืช',
      [syntheticHeaders[1]]: 'ตลาดในชุมชน',
      [syntheticHeaders[2]]: 'มีความรู้ มีทักษะ/ประสบการณ์ เล็กน้อย',
      [syntheticHeaders[3]]: 'การฝึกอบรมจากเจ้าหน้าที่, เข้ารับฟังบรรยายจากตัวอย่างเกษตรกร, ทดลองทำด้วยตัวเอง',
    },
    {
      [syntheticHeaders[0]]: '  ',
      [syntheticHeaders[1]]: 'โรงงานอุตสาหกรรม',
      [syntheticHeaders[2]]: 'มีความรู้ มีทักษะ/ประสบการณ์ที่นำไปใช้ได้จริง',
      [syntheticHeaders[3]]: 'ติดตามจากสื่อต่างๆ, ทดลองทำด้วยตัวเอง',
    },
  ];

  const soil = analyzeSoilProblems(syntheticHeaders, syntheticRows);
  assert.equal(soil.column, syntheticHeaders[0]);
  assert.equal(soil.totalRespondents, 2);
  assert.equal(soil.totalSelections, 3);
  assert.equal(soil.items[0].name, 'ขาดธาตุอาหารพืช');
  assert.equal(soil.items[0].count, 2);
  assert.equal(soil.items[0].respondentPct, 100);
  assert.equal(soil.items[1].name, 'ไม่กักเก็บน้ำ');
  assert.equal(soil.items[1].count, 1);

  const market = analyzeMarketChannels(syntheticHeaders, syntheticRows);
  assert.equal(market.column, syntheticHeaders[1]);
  assert.equal(market.totalRespondents, 3);
  assert.equal(market.totalSelections, 4);
  assert.equal(market.items.length, 2);
  assert.equal(market.items[0].percentage, 50);
  assert.equal(market.items[1].percentage, 50);

  const skills = analyzeNewCropSkills(syntheticHeaders, syntheticRows);
  assert.equal(skills.column, syntheticHeaders[2]);
  assert.equal(skills.totalRespondents, 3);
  // Ordered by skill progression: ไม่มี -> เล็กน้อย -> นำไปใช้ได้จริง
  assert.deepEqual(
    skills.items.map((i) => i.name),
    [
      'ไม่มีความรู้ ไม่มีทักษะ/ประสบการณ์',
      'มีความรู้ มีทักษะ/ประสบการณ์ เล็กน้อย',
      'มีความรู้ มีทักษะ/ประสบการณ์ที่นำไปใช้ได้จริง',
    ]
  );

  const knowledge = analyzeKnowledgeSources(syntheticHeaders, syntheticRows);
  assert.equal(knowledge.column, syntheticHeaders[3]);
  assert.equal(knowledge.totalRespondents, 3);
  assert.equal(knowledge.totalSelections, 7);
  const officer = knowledge.items.find((i) => i.name === 'การฝึกอบรมจากเจ้าหน้าที่');
  assert.ok(officer);
  assert.equal(officer.count, 2);
  assert.equal(knowledge.items.some((i) => i.name === ''), false);
});

test('normalizePriceBracket cleans valid Thai price ranges and rejects empty or garbled text', async () => {
  const { normalizePriceBracket, analyzeCostStructure } = await import('./agriAnalytics');

  assert.deepEqual(normalizePriceBracket('น้อยกว่า 1,000 บาท'), {
    label: 'น้อยกว่า 1,000 บาท',
    sortKey: 0,
  });
  assert.deepEqual(normalizePriceBracket('1,000 - 3,000 บาท'), {
    label: '1,000–3,000 บาท',
    sortKey: 1000,
  });
  // 3,000-5,000 and 3,001-5,000 align into the same canonical tier
  assert.deepEqual(normalizePriceBracket('3,000-5,000 บาท'), {
    label: '3,001–5,000 บาท',
    sortKey: 3001,
  });
  assert.deepEqual(normalizePriceBracket('3,001-5,000 บาท'), {
    label: '3,001–5,000 บาท',
    sortKey: 3001,
  });
  assert.deepEqual(normalizePriceBracket('5,000-8,000 บาท'), {
    label: '5,000–8,000 บาท',
    sortKey: 5000,
  });
  assert.deepEqual(normalizePriceBracket('8,000-12,000 บาท'), {
    label: '8,000–12,000 บาท',
    sortKey: 8000,
  });
  assert.deepEqual(normalizePriceBracket('มากกว่า 8,000 บาท'), {
    label: 'มากกว่า 8,000 บาท',
    sortKey: 8000.5,
  });

  // Malformed / garbled / empty values return null
  assert.equal(normalizePriceBracket(''), null);
  assert.equal(normalizePriceBracket('   '), null);
  assert.equal(normalizePriceBracket('้ืืืืืืืืืืืืืืืื ท'), null);
  assert.equal(normalizePriceBracket('ไม่ระบุ'), null);

  const costHeaders = [
    '4.5 ต้นทุนรวมการผลิตของพืชเดิม (บาท/ไร่)',
    '4.5.1 ต้นทุนค่าแรงงานเฉลี่ย (บาทต่อไร่)',
    '4.5.2 ต้นทุนค่าวัสดุทางการเกษตรเฉลี่ย (บาทต่อไร่)',
    '4.5.3 ค่าใช้จ่ายอื่น ๆ',
  ];
  const costRows = [
    {
      [costHeaders[0]]: '5,000-8,000 บาท',
      [costHeaders[1]]: '1,000-3,000 บาท',
      [costHeaders[2]]: '3,000-5,000 บาท',
      [costHeaders[3]]: 'น้อยกว่า 1,000 บาท',
    },
    {
      [costHeaders[0]]: '้ืืืืืืืืืืืืืืืื ท',
      [costHeaders[1]]: 'น้อยกว่า 1,000 บาท',
      [costHeaders[2]]: '1,000-3,000 บาท',
      [costHeaders[3]]: '1,000-3,000 บาท',
    },
    {
      [costHeaders[0]]: '3,001-5,000 บาท',
      [costHeaders[1]]: '1,000-3,000 บาท',
      [costHeaders[2]]: '1,000-3,000 บาท',
      [costHeaders[3]]: '1,000-3,000 บาท',
    },
  ];

  const analysis = analyzeCostStructure(costHeaders, costRows);
  assert.equal(analysis.hasAnyData, true);
  assert.equal(analysis.totalInvalidOrEmpty, 1);
  assert.deepEqual(
    analysis.brackets.map((b) => b.label),
    [
      'น้อยกว่า 1,000 บาท',
      '1,000–3,000 บาท',
      '3,001–5,000 บาท',
      '5,000–8,000 บาท',
    ]
  );

  // Verify 4.5 valid count is 2 (excluding garbled row), so 1/2 = 50%
  const totalSeries = analysis.series.find((s) => s.key === 'totalCost');
  assert.equal(totalSeries?.validCount, 2);
  assert.equal(totalSeries?.invalidOrEmptyCount, 1);
  const b3k = analysis.brackets.find((b) => b.label === '3,001–5,000 บาท');
  assert.equal(b3k?.cells.totalCost.count, 1);
  assert.equal(b3k?.cells.totalCost.percentage, 50);
  assert.equal(b3k?.cells.materialCost.count, 1);
  assert.equal(b3k?.cells.materialCost.percentage, 33.3);
});

test('analyzeCropPathways separates old/new crops with comma splitting and computes per-old-crop transition pathways', async () => {
  const { analyzeCropPathways } = await import('./agriAnalytics');

  const h = [
    '4.1 ชนิดพืชเดิมที่ต้องการเปลี่ยน',
    '5.1 ชนิดพืชใหม่ที่ต้องการเปลี่ยน (เลือกได้มากกว่า 1 ชนิด)',
    '3.2 ขนาดพื้นที่เข้าร่วมโครงการฯ (ไร่)',
  ];
  const sampleRows = [
    { [h[0]]: 'ข้าว', [h[1]]: 'ทุเรียน, เงาะ ', [h[2]]: '3' },
    { [h[0]]: 'ข้าว', [h[1]]: 'ทุเรียน, ฝรั่ง', [h[2]]: '2' },
    { [h[0]]: 'ข้าวโพดเลี้ยงสัตว์', [h[1]]: 'เงาะ, ฝรั่ง', [h[2]]: '5' },
  ];

  const res = analyzeCropPathways(h, sampleRows);
  assert.equal(res.totalOldPlots, 3);
  assert.equal(res.totalOldAreaRai, 10);
  assert.equal(res.oldCrops.length, 2);
  assert.equal(res.oldCrops[0].cropName, 'ข้าว');
  assert.equal(res.oldCrops[0].plotCount, 2);
  assert.equal(res.oldCrops[0].areaRai, 5);
  assert.equal(res.oldCrops[0].plotPct, 66.7);

  // Every entry has > 0 plotCount
  assert.ok(res.oldCrops.every((i) => i.plotCount > 0));
  assert.ok(res.newCrops.every((i) => i.plotCount > 0));
  assert.equal(res.newCrops.length, 3); // ทุเรียน (2), เงาะ (2), ฝรั่ง (2)

  // Rice pathway: 2 plots (5 Rai) -> ทุเรียน 2 (100%, 5 Rai), เงาะ 1 (50%, 3 Rai), ฝรั่ง 1 (50%, 2 Rai)
  const ricePathway = res.pathways.find((p) => p.oldCrop === 'ข้าว');
  assert.ok(ricePathway);
  assert.equal(ricePathway.plotCount, 2);
  assert.equal(ricePathway.areaRai, 5);
  assert.equal(ricePathway.targets[0].newCrop, 'ทุเรียน');
  assert.equal(ricePathway.targets[0].plotCount, 2);
  assert.equal(ricePathway.targets[0].shareOfOldPlotsPct, 100);
  assert.equal(ricePathway.targets[0].areaRai, 5);
});
