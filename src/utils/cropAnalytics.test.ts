import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCropAnalytics,
  detectCropAnalyticsColumns,
  parseNewCropValues,
  parseOldCropValue,
  parseRaiValue,
} from './cropAnalytics';

test('parseRaiValue strips commas and Thai unit ไร่ safely and falls back to 0', () => {
  assert.equal(parseRaiValue('2'), 2);
  assert.equal(parseRaiValue('1,250.5 ไร่'), 1250.5);
  assert.equal(parseRaiValue('3.25ไร่'), 3.25);
  assert.equal(parseRaiValue(''), 0);
  assert.equal(parseRaiValue('-'), 0);
  assert.equal(parseRaiValue('ไม่ระบุ'), 0);
});

test('parseOldCropValue and parseNewCropValues clean, split by /[,、/\\n]+/, and deduplicate per plot', () => {
  assert.equal(parseOldCropValue('  ข้าว  '), 'ข้าว');
  assert.equal(parseOldCropValue('-'), 'ไม่ระบุ');
  assert.equal(parseOldCropValue('   '), 'ไม่ระบุ');

  assert.deepEqual(
    parseNewCropValues('กล้วย, ฝรั่ง / มะม่วง\nกล้วย、 - ,  ฝรั่ง '),
    ['กล้วย', 'ฝรั่ง', 'มะม่วง']
  );
  assert.deepEqual(parseNewCropValues(' - / , '), []);
});

test('detectCropAnalyticsColumns ignores empty 5.1 ลำดับที่ 1 and empty 3.2 columns', () => {
  const headers = [
    '3.2 อธิบายการผลิตและประสิทธิภาพการผลิตพืชเดิมในปัจจุบัน (ผลผลิต)',
    '3.2 ขนาดพื้นที่เข้าร่วมโครงการฯ (ไร่)',
    '4.1 ชนิดพืชเดิมที่ต้องการเปลี่ยน',
    '5.1 ชนิดพืชใหม่ ลำดับที่ 1 ที่ต้องการเปลี่ยน',
    '5.1 ชนิดพืชใหม่ที่ต้องการเปลี่ยน (เลือกได้มากกว่า 1 ชนิด )',
    'ประเภทการปลูกพืช',
    'เคยเข้าร่วม โครงการปรับเพิ่มผลิตภาพฯ หรือไม่?',
  ];
  const rows = [
    {
      [headers[0]]: '',
      [headers[1]]: '2.5 ไร่',
      [headers[2]]: 'ข้าว',
      [headers[3]]: '',
      [headers[4]]: 'กล้วย, ฝรั่ง, กล้วย',
      [headers[5]]: 'เกษตรผสมผสาน',
      [headers[6]]: 'ไม่เคย',
    },
  ];

  const cols = detectCropAnalyticsColumns(headers, rows);
  assert.equal(cols.areaCol, '3.2 ขนาดพื้นที่เข้าร่วมโครงการฯ (ไร่)');
  assert.equal(cols.oldCropCol, '4.1 ชนิดพืชเดิมที่ต้องการเปลี่ยน');
  assert.equal(
    cols.newCropCol,
    '5.1 ชนิดพืชใหม่ที่ต้องการเปลี่ยน (เลือกได้มากกว่า 1 ชนิด )'
  );
  assert.equal(cols.plantingTypeCol, 'ประเภทการปลูกพืช');
  assert.equal(cols.participationCol, 'เคยเข้าร่วม โครงการปรับเพิ่มผลิตภาพฯ หรือไม่?');
});

test('computeCropAnalytics produces exact CropStat, TransitionGroup, and combined planting/participation stats', () => {
  const headers = [
    '3.2 ขนาดพื้นที่เข้าร่วมโครงการฯ (ไร่)',
    '4.1 ชนิดพืชเดิมที่ต้องการเปลี่ยน',
    '5.1 ชนิดพืชใหม่ ลำดับที่ 1 ที่ต้องการเปลี่ยน',
    '5.1 ชนิดพืชใหม่ที่ต้องการเปลี่ยน (เลือกได้มากกว่า 1 ชนิด )',
    'ประเภทการปลูกพืช',
    'เคยเข้าร่วม',
  ];

  const rows = [
    {
      [headers[0]]: '2 ไร่',
      [headers[1]]: 'ข้าว',
      [headers[2]]: '',
      [headers[3]]: 'กล้วย, ฝรั่ง, กล้วย', // duplicate กล้วย must count once!
      [headers[4]]: 'เกษตรผสมผสาน',
      [headers[5]]: 'ไม่เคย',
    },
    {
      [headers[0]]: '3',
      [headers[1]]: 'ข้าว',
      [headers[2]]: '',
      [headers[3]]: 'กล้วย / มะม่วง',
      [headers[4]]: 'ไม้ผล',
      [headers[5]]: 'เคยเข้าร่วม',
    },
    {
      [headers[0]]: '5 ไร่',
      [headers[1]]: 'มันสำปะหลัง',
      [headers[2]]: '',
      [headers[3]]: 'มะพร้าว\nฝรั่ง',
      [headers[4]]: 'เกษตรผสมผสาน',
      [headers[5]]: 'ไม่เคย',
    },
    {
      [headers[0]]: '-',
      [headers[1]]: '-',
      [headers[2]]: '',
      [headers[3]]: '-',
      [headers[4]]: 'ไม้ผล',
      [headers[5]]: 'ไม่เคย',
    },
  ];

  const res = computeCropAnalytics(headers, rows);
  assert.equal(res.totalFilteredPlots, 4);
  assert.equal(res.totalFilteredRai, 10);

  // Old crops: ข้าว (2 plots, 5 rai, 50%), มันสำปะหลัง (1 plot, 5 rai, 25%), ไม่ระบุ (1 plot, 0 rai, 25%)
  assert.deepEqual(res.oldCropStats[0], {
    name: 'ข้าว',
    plots: 2,
    rai: 5,
    percent: 50,
  });
  assert.deepEqual(res.oldCropStats[1], {
    name: 'มันสำปะหลัง',
    plots: 1,
    rai: 5,
    percent: 25,
  });

  // New crops (deduplicated per plot): กล้วย (2 plots, 5 rai, 50%), ฝรั่ง (2 plots, 7 rai, 50%)
  const banana = res.newCropStats.find((c) => c.name === 'กล้วย');
  assert.deepEqual(banana, { name: 'กล้วย', plots: 2, rai: 5, percent: 50 });

  const guava = res.newCropStats.find((c) => c.name === 'ฝรั่ง');
  assert.deepEqual(guava, { name: 'ฝรั่ง', plots: 2, rai: 7, percent: 50 });

  // Transition group for ข้าว: totalPlots=2, totalRai=5 -> กล้วย (2 plots, 100%), ฝรั่ง (1 plot, 50%), มะม่วง (1 plot, 50%)
  const riceGroup = res.transitionGroups.find((g) => g.oldCrop === 'ข้าว');
  assert.ok(riceGroup);
  assert.equal(riceGroup.totalPlots, 2);
  assert.equal(riceGroup.totalRai, 5);
  assert.deepEqual(riceGroup.targets[0], {
    newCrop: 'กล้วย',
    plots: 2,
    rai: 5,
    percentOfOldCrop: 100,
  });

  // Planting type & participation combined stats
  assert.equal(res.plantingTypeStats.total, 4);
  assert.equal(res.plantingTypeStats.items[0].count, 2);
  assert.equal(res.participationStats.total, 4);
  assert.equal(res.participationStats.items[0].name, 'ไม่เคย');
  assert.equal(res.participationStats.items[0].percent, 75);
});
