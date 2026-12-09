import { EARTH_GREEN_PALETTE } from './agriAnalytics';

export interface CropStat {
  name: string;
  plots: number;
  rai: number;
  percent: number; // สัดส่วนเทียบกับจำนวนแปลงทั้งหมดที่กรองได้
}

export interface TransitionTargetStat {
  newCrop: string;
  plots: number;
  rai: number;
  percentOfOldCrop: number; // (plots / totalPlots) * 100
}

export interface TransitionGroup {
  oldCrop: string;
  totalPlots: number;
  totalRai: number;
  targets: TransitionTargetStat[];
}

export interface CategoryShareStat {
  name: string;
  count: number;
  percent: number;
  color: string;
}

export interface CropAnalyticsColumns {
  areaCol: string | null;
  oldCropCol: string | null;
  newCropCol: string | null;
  plantingTypeCol: string | null;
  participationCol: string | null;
}

export interface CropAnalyticsResult {
  columns: CropAnalyticsColumns;
  totalFilteredPlots: number;
  totalFilteredRai: number;
  oldCropStats: CropStat[];
  newCropStats: CropStat[];
  transitionGroups: TransitionGroup[];
  plantingTypeStats: {
    total: number;
    items: CategoryShareStat[];
  };
  participationStats: {
    total: number;
    items: CategoryShareStat[];
  };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Parses area in Rai after stripping commas and the Thai word "ไร่".
 * Returns 0 if empty or unparseable.
 */
export function parseRaiValue(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw
    .replace(/,/g, '')
    .replace(/ไร่/g, '')
    .trim();
  if (!cleaned) return 0;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * Cleans old crop text. Empty values or "-" are normalized to "ไม่ระบุ".
 */
export function parseOldCropValue(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed === '-' || trimmed === '—' || trimmed === '–') {
    return 'ไม่ระบุ';
  }
  return trimmed;
}

/**
 * Splits multi-select new crops using /[,、/\n]+/, trims each item,
 * drops empty/"-" values, and deduplicates within the same plot using Set.
 */
export function parseNewCropValues(raw: string): string[] {
  if (!raw) return [];
  const parts = raw
    .split(/[,、/\n]+/)
    .map((s) => s.trim())
    .filter((s) => Boolean(s) && s !== '-' && s !== '—' && s !== '–');
  return Array.from(new Set(parts));
}

function hasPopulatedData(col: string, rows: Record<string, string>[]): boolean {
  return rows.some((r) => {
    const v = (r[col] ?? '').trim();
    return Boolean(v) && v !== '-';
  });
}

function pickBestColumn(
  headers: string[],
  rows: Record<string, string>[],
  candidates: Array<(header: string) => boolean>
): string | null {
  // First pass: prefer columns that actually contain non-empty data
  for (const matcher of candidates) {
    const matched = headers.filter((h) => matcher(h));
    const populated = matched.find((h) => hasPopulatedData(h, rows));
    if (populated) return populated;
  }
  // Fallback pass: header name match only (e.g. when filteredRows is temporarily empty)
  for (const matcher of candidates) {
    const found = headers.find((h) => matcher(h));
    if (found) return found;
  }
  return null;
}

/**
 * Flexible column matching supporting Thai prefixes, spacing, and avoiding empty duplicate columns
 * such as "5.1 ชนิดพืชใหม่ ลำดับที่ 1" or "3.2 อธิบาย...".
 */
export function detectCropAnalyticsColumns(
  headers: string[],
  rows: Record<string, string>[]
): CropAnalyticsColumns {
  const areaCol = pickBestColumn(headers, rows, [
    (h) => /3\.2\s*ขนาดพื้นที่เข้าร่วมโครงการ/i.test(h),
    (h) => /ขนาดพื้นที่เข้าร่วมโครงการ/i.test(h),
    (h) => /(?:^|\s)3\.2(?:\s|$)/.test(h) && /พื้นที่|ไร่/i.test(h),
    (h) => /(?:^|\s)3\.2(?:\s|$)/.test(h),
  ]);

  const oldCropCol = pickBestColumn(headers, rows, [
    (h) => /4\.1\s*ชนิดพืชเดิมที่ต้องการเปลี่ยน/i.test(h),
    (h) => /ชนิดพืชเดิมที่ต้องการเปลี่ยน/i.test(h),
    (h) => /(?:^|\s)4\.1(?!\.\d)/.test(h) && /พืชเดิม/i.test(h),
    (h) => /(?:^|\s)4\.1(?!\.\d)/.test(h),
  ]);

  const newCropCol = pickBestColumn(headers, rows, [
    (h) => /5\.1.*ชนิดพืชใหม่ที่ต้องการเปลี่ยน.*เลือกได้มากกว่า\s*1\s*ชนิด/i.test(h),
    (h) => /เลือกได้มากกว่า\s*1\s*ชนิด/i.test(h) && /พืชใหม่/i.test(h),
    (h) =>
      /5\.1\s*ชนิดพืชใหม่ที่ต้องการเปลี่ยน/i.test(h) &&
      !/ลำดับที่\s*1/i.test(h),
    (h) =>
      /ชนิดพืชใหม่ที่ต้องการเปลี่ยน/i.test(h) &&
      !/ลำดับที่\s*1/i.test(h),
  ]);

  const plantingTypeCol = pickBestColumn(headers, rows, [
    (h) => /^ประเภทการปลูกพืช$/i.test(h.trim()),
    (h) => /ประเภทการปลูกพืช/i.test(h),
  ]);

  const participationCol = pickBestColumn(headers, rows, [
    (h) => /เคยเข้าร่วม/i.test(h),
  ]);

  return {
    areaCol,
    oldCropCol,
    newCropCol,
    plantingTypeCol,
    participationCol,
  };
}

function buildCategoryStats(
  col: string | null,
  rows: Record<string, string>[]
): { total: number; items: CategoryShareStat[] } {
  if (!col) return { total: 0, items: [] };
  const map = new Map<string, number>();
  let total = 0;

  for (const row of rows) {
    const val = (row[col] ?? '').trim();
    if (!val || val === '-') continue;
    map.set(val, (map.get(val) ?? 0) + 1);
    total += 1;
  }

  if (total === 0) return { total: 0, items: [] };

  const items: CategoryShareStat[] = Array.from(map.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0], 'th');
    })
    .map(([name, count], idx) => ({
      name,
      count,
      percent: round1((count / total) * 100),
      color: EARTH_GREEN_PALETTE[idx % EARTH_GREEN_PALETTE.length],
    }));

  return { total, items };
}

/**
 * Pure utility computing CropStat (old & new), TransitionGroup (old -> new),
 * and combined planting type / participation stats from filteredRows.
 */
export function computeCropAnalytics(
  headers: string[],
  filteredRows: Record<string, string>[]
): CropAnalyticsResult {
  const columns = detectCropAnalyticsColumns(headers, filteredRows);
  const totalFilteredPlots = filteredRows.length;

  const oldMap = new Map<string, { plots: number; rai: number }>();
  const newMap = new Map<string, { plots: number; rai: number }>();
  const transitionMap = new Map<
    string,
    {
      totalPlots: number;
      totalRai: number;
      targets: Map<string, { plots: number; rai: number }>;
    }
  >();

  let totalFilteredRai = 0;

  for (const row of filteredRows) {
    const rai = columns.areaCol ? parseRaiValue(row[columns.areaCol] ?? '') : 0;
    totalFilteredRai += rai;

    const oldCrop = columns.oldCropCol
      ? parseOldCropValue(row[columns.oldCropCol] ?? '')
      : null;
    const newCrops = columns.newCropCol
      ? parseNewCropValues(row[columns.newCropCol] ?? '')
      : [];

    if (oldCrop) {
      const prevOld = oldMap.get(oldCrop);
      if (prevOld) {
        prevOld.plots += 1;
        prevOld.rai += rai;
      } else {
        oldMap.set(oldCrop, { plots: 1, rai });
      }
    }

    for (const crop of newCrops) {
      const prevNew = newMap.get(crop);
      if (prevNew) {
        prevNew.plots += 1;
        prevNew.rai += rai;
      } else {
        newMap.set(crop, { plots: 1, rai });
      }
    }

    if (oldCrop) {
      let group = transitionMap.get(oldCrop);
      if (!group) {
        group = { totalPlots: 0, totalRai: 0, targets: new Map() };
        transitionMap.set(oldCrop, group);
      }
      group.totalPlots += 1;
      group.totalRai += rai;

      for (const targetCrop of newCrops) {
        const prevTarget = group.targets.get(targetCrop);
        if (prevTarget) {
          prevTarget.plots += 1;
          prevTarget.rai += rai;
        } else {
          group.targets.set(targetCrop, { plots: 1, rai });
        }
      }
    }
  }

  const denomPlots = Math.max(1, totalFilteredPlots);

  const oldCropStats: CropStat[] = Array.from(oldMap.entries())
    .sort((a, b) => {
      if (b[1].plots !== a[1].plots) return b[1].plots - a[1].plots;
      if (b[1].rai !== a[1].rai) return b[1].rai - a[1].rai;
      return a[0].localeCompare(b[0], 'th');
    })
    .map(([name, stat]) => ({
      name,
      plots: stat.plots,
      rai: round2(stat.rai),
      percent: totalFilteredPlots > 0 ? round1((stat.plots / denomPlots) * 100) : 0,
    }));

  const newCropStats: CropStat[] = Array.from(newMap.entries())
    .sort((a, b) => {
      if (b[1].plots !== a[1].plots) return b[1].plots - a[1].plots;
      if (b[1].rai !== a[1].rai) return b[1].rai - a[1].rai;
      return a[0].localeCompare(b[0], 'th');
    })
    .map(([name, stat]) => ({
      name,
      plots: stat.plots,
      rai: round2(stat.rai),
      percent: totalFilteredPlots > 0 ? round1((stat.plots / denomPlots) * 100) : 0,
    }));

  const transitionGroups: TransitionGroup[] = Array.from(transitionMap.entries())
    .sort((a, b) => {
      if (b[1].totalPlots !== a[1].totalPlots) return b[1].totalPlots - a[1].totalPlots;
      return b[1].totalRai - a[1].totalRai;
    })
    .map(([oldCrop, group]) => ({
      oldCrop,
      totalPlots: group.totalPlots,
      totalRai: round2(group.totalRai),
      targets: Array.from(group.targets.entries())
        .sort((a, b) => {
          if (b[1].plots !== a[1].plots) return b[1].plots - a[1].plots;
          if (b[1].rai !== a[1].rai) return b[1].rai - a[1].rai;
          return a[0].localeCompare(b[0], 'th');
        })
        .map(([newCrop, stat]) => ({
          newCrop,
          plots: stat.plots,
          rai: round2(stat.rai),
          percentOfOldCrop:
            group.totalPlots > 0 ? round1((stat.plots / group.totalPlots) * 100) : 0,
        })),
    }));

  return {
    columns,
    totalFilteredPlots,
    totalFilteredRai: round2(totalFilteredRai),
    oldCropStats,
    newCropStats,
    transitionGroups,
    plantingTypeStats: buildCategoryStats(columns.plantingTypeCol, filteredRows),
    participationStats: buildCategoryStats(columns.participationCol, filteredRows),
  };
}
