import { parseNumericValue } from './analytics';

export interface CropComparisonItem {
  cropName: string;
  oldPlotCount: number;
  newPlotCount: number;
  oldAreaRai: number;
  newAreaRai: number;
}

export interface CropTransitionPair {
  fromCrop: string;
  toCrop: string;
  plotCount: number;
  totalAreaRai: number;
  sharePct: number;
}

export interface CropTransitionAnalysis {
  oldCropCol: string | null;
  newCropCol: string | null;
  areaCol: string | null;
  totalPlotsAnalyzed: number;
  comparisonItems: CropComparisonItem[];
  transitionPairs: CropTransitionPair[];
}

export interface LaborCostGroupItem {
  groupName: string;
  averageCost: number;
  minCost: number;
  maxCost: number;
  plotCount: number;
}

export interface LaborCostAnalysis {
  laborCol: string | null;
  totalRecordsWithCost: number;
  overallAverageCost: number;
  overallMinCost: number;
  overallMaxCost: number;
  isBracketEstimated: boolean;
  bracketBreakdown: Array<{ label: string; count: number; percentage: number }>;
  availableAreaColumns: string[];
  byNewCrop: LaborCostGroupItem[];
  byAreaByColumn: Record<string, LaborCostGroupItem[]>;
}

function findPopulatedColumn(
  headers: string[],
  rows: Record<string, string>[],
  patterns: RegExp[]
): string | null {
  for (const pat of patterns) {
    const matches = headers.filter((h) => pat.test(h));
    if (matches.length === 0) continue;
    const populated = matches.find((h) => rows.some((r) => (r[h] ?? '').trim() !== ''));
    if (populated) return populated;
  }
  return null;
}

export function splitMultiCropCell(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function analyzeCropTransitions(
  headers: string[],
  rows: Record<string, string>[]
): CropTransitionAnalysis {
  const oldCropCol = findPopulatedColumn(headers, rows, [
    /ชนิดพืชเดิมที่ต้องการเปลี่ยน/i,
    /พืชเดิม/i,
  ]);
  const newCropCol = findPopulatedColumn(headers, rows, [
    /ชนิดพืชใหม่ที่ต้องการเปลี่ยน/i,
    /5\.1\s*ชนิดพืชใหม่/i,
    /พืชใหม่/i,
  ]);
  const areaCol = findPopulatedColumn(headers, rows, [
    /3\.2\s*ขนาดพื้นที่เข้าร่วมโครงการ/i,
    /ขนาดพื้นที่เข้าร่วมโครงการ/i,
    /พื้นที่รวม/i,
  ]);

  if (!oldCropCol && !newCropCol) {
    return {
      oldCropCol: null,
      newCropCol: null,
      areaCol,
      totalPlotsAnalyzed: 0,
      comparisonItems: [],
      transitionPairs: [],
    };
  }

  const cropMap = new Map<string, CropComparisonItem>();
  const pairMap = new Map<
    string,
    { fromCrop: string; toCrop: string; plotCount: number; totalAreaRai: number }
  >();

  let totalPlotsAnalyzed = 0;

  const ensureCrop = (name: string): CropComparisonItem => {
    const existing = cropMap.get(name);
    if (existing) return existing;
    const created: CropComparisonItem = {
      cropName: name,
      oldPlotCount: 0,
      newPlotCount: 0,
      oldAreaRai: 0,
      newAreaRai: 0,
    };
    cropMap.set(name, created);
    return created;
  };

  for (const row of rows) {
    const oldVal = oldCropCol ? (row[oldCropCol] ?? '').trim() : '';
    const newVal = newCropCol ? (row[newCropCol] ?? '').trim() : '';
    if (!oldVal && !newVal) continue;

    totalPlotsAnalyzed++;
    const areaRai = areaCol ? parseNumericValue(row[areaCol] ?? '') ?? 0 : 0;

    const oldCrops = oldVal ? splitMultiCropCell(oldVal) : [];
    const newCrops = newVal ? splitMultiCropCell(newVal) : [];

    for (const c of oldCrops) {
      const item = ensureCrop(c);
      item.oldPlotCount += 1;
      item.oldAreaRai += areaRai;
    }

    for (const c of newCrops) {
      const item = ensureCrop(c);
      item.newPlotCount += 1;
      item.newAreaRai += areaRai;
    }

    if (oldCrops.length > 0 && newCrops.length > 0) {
      for (const fromCrop of oldCrops) {
        for (const toCrop of newCrops) {
          const key = `${fromCrop}\u0001${toCrop}`;
          const prev = pairMap.get(key);
          if (prev) {
            prev.plotCount += 1;
            prev.totalAreaRai += areaRai;
          } else {
            pairMap.set(key, {
              fromCrop,
              toCrop,
              plotCount: 1,
              totalAreaRai: areaRai,
            });
          }
        }
      }
    }
  }

  const comparisonItems = Array.from(cropMap.values()).sort((a, b) => {
    const maxA = Math.max(a.oldPlotCount, a.newPlotCount);
    const maxB = Math.max(b.oldPlotCount, b.newPlotCount);
    if (maxB !== maxA) return maxB - maxA;
    return b.oldPlotCount + b.newPlotCount - (a.oldPlotCount + a.newPlotCount);
  });

  const denom = Math.max(1, totalPlotsAnalyzed);
  const transitionPairs: CropTransitionPair[] = Array.from(pairMap.values())
    .sort((a, b) => {
      if (b.plotCount !== a.plotCount) return b.plotCount - a.plotCount;
      return b.totalAreaRai - a.totalAreaRai;
    })
    .map((p) => ({
      ...p,
      totalAreaRai: Math.round(p.totalAreaRai * 100) / 100,
      sharePct: Math.round((p.plotCount / denom) * 1000) / 10,
    }));

  return {
    oldCropCol,
    newCropCol,
    areaCol,
    totalPlotsAnalyzed,
    comparisonItems,
    transitionPairs,
  };
}

/**
 * Parses exact labor cost numbers (e.g. "1,500", "2500 บาท") or Thai survey ranges
 * (e.g. "น้อยกว่า 1,000 บาท" -> 500, "1,000-3,000 บาท" -> 2000, "มากกว่า 5,000 บาท" -> 6000).
 */
export function parseLaborCostBaht(raw: string): {
  value: number;
  isEstimated: boolean;
} | null {
  const text = raw.trim();
  if (!text) return null;

  const exact = parseNumericValue(text.replace(/บาท(\/ไร่|ต่อไร่)?/g, '').trim());
  if (exact !== null) {
    return { value: exact, isEstimated: false };
  }

  const cleaned = text.replace(/,/g, '');

  // Range: "1000-3000" or "3001 - 5000"
  const rangeMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*[-–ถึง]\s*(\d+(?:\.\d+)?)/);
  if (rangeMatch) {
    const low = Number(rangeMatch[1]);
    const high = Number(rangeMatch[2]);
    if (Number.isFinite(low) && Number.isFinite(high)) {
      return { value: (low + high) / 2, isEstimated: true };
    }
  }

  // Less than: "น้อยกว่า 1000" / "< 1000"
  const lessMatch = cleaned.match(/(?:น้อยกว่า|<|ไม่เกิน)\s*(\d+(?:\.\d+)?)/);
  if (lessMatch) {
    const cap = Number(lessMatch[1]);
    if (Number.isFinite(cap)) {
      return { value: cap / 2, isEstimated: true };
    }
  }

  // Greater than: "มากกว่า 5000" / "> 5000"
  const moreMatch = cleaned.match(/(?:มากกว่า|>|เกิน)\s*(\d+(?:\.\d+)?)/);
  if (moreMatch) {
    const floor = Number(moreMatch[1]);
    if (Number.isFinite(floor)) {
      return { value: Math.round(floor * 1.2), isEstimated: true };
    }
  }

  return null;
}

function aggregateLaborByGroups(
  entries: Array<{ cost: number; groups: string[] }>
): LaborCostGroupItem[] {
  const map = new Map<string, { sum: number; min: number; max: number; count: number }>();

  for (const entry of entries) {
    for (const group of entry.groups) {
      const prev = map.get(group);
      if (prev) {
        prev.sum += entry.cost;
        prev.min = Math.min(prev.min, entry.cost);
        prev.max = Math.max(prev.max, entry.cost);
        prev.count += 1;
      } else {
        map.set(group, {
          sum: entry.cost,
          min: entry.cost,
          max: entry.cost,
          count: 1,
        });
      }
    }
  }

  return Array.from(map.entries())
    .map(([groupName, stats]) => ({
      groupName,
      averageCost: Math.round(stats.sum / stats.count),
      minCost: Math.round(stats.min),
      maxCost: Math.round(stats.max),
      plotCount: stats.count,
    }))
    .sort((a, b) => b.averageCost - a.averageCost);
}

export function analyzeLaborCosts(
  headers: string[],
  rows: Record<string, string>[]
): LaborCostAnalysis {
  const laborCol = findPopulatedColumn(headers, rows, [
    /ต้นทุนค่าแรงงานเฉลี่ย/i,
    /ค่าแรงงาน.*บาท/i,
    /ค่าแรงงาน/i,
  ]);
  const newCropCol = findPopulatedColumn(headers, rows, [
    /ชนิดพืชใหม่ที่ต้องการเปลี่ยน/i,
    /5\.1\s*ชนิดพืชใหม่/i,
    /พืชใหม่/i,
  ]);

  const areaCandidates = [
    findPopulatedColumn(headers, rows, [/^ตำบล$/i, /ตำบล/i]),
    findPopulatedColumn(headers, rows, [/^อำเภอ$/i, /อำเภอ/i]),
    findPopulatedColumn(headers, rows, [/^จังหวัด$/i, /จังหวัด/i]),
  ].filter((c): c is string => Boolean(c));

  const availableAreaColumns = Array.from(new Set(areaCandidates));

  if (!laborCol) {
    return {
      laborCol: null,
      totalRecordsWithCost: 0,
      overallAverageCost: 0,
      overallMinCost: 0,
      overallMaxCost: 0,
      isBracketEstimated: false,
      bracketBreakdown: [],
      availableAreaColumns,
      byNewCrop: [],
      byAreaByColumn: {},
    };
  }

  let totalCost = 0;
  let minCost = Infinity;
  let maxCost = -Infinity;
  let count = 0;
  let isBracketEstimated = false;

  const bracketCounts = new Map<string, number>();
  const cropEntries: Array<{ cost: number; groups: string[] }> = [];
  const areaEntriesByCol: Record<string, Array<{ cost: number; groups: string[] }>> = {};
  for (const col of availableAreaColumns) {
    areaEntriesByCol[col] = [];
  }

  for (const row of rows) {
    const rawCost = (row[laborCol] ?? '').trim();
    if (!rawCost) continue;
    const parsed = parseLaborCostBaht(rawCost);
    if (!parsed) continue;

    count++;
    totalCost += parsed.value;
    minCost = Math.min(minCost, parsed.value);
    maxCost = Math.max(maxCost, parsed.value);
    if (parsed.isEstimated) isBracketEstimated = true;

    bracketCounts.set(rawCost, (bracketCounts.get(rawCost) ?? 0) + 1);

    if (newCropCol) {
      const crops = splitMultiCropCell(row[newCropCol] ?? '');
      if (crops.length > 0) {
        cropEntries.push({ cost: parsed.value, groups: crops });
      }
    }

    for (const areaCol of availableAreaColumns) {
      const areaVal = (row[areaCol] ?? '').trim();
      if (areaVal) {
        areaEntriesByCol[areaCol].push({ cost: parsed.value, groups: [areaVal] });
      }
    }
  }

  const bracketBreakdown = Array.from(bracketCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, c]) => ({
      label,
      count: c,
      percentage: Math.round((c / Math.max(1, count)) * 1000) / 10,
    }));

  const byAreaByColumn: Record<string, LaborCostGroupItem[]> = {};
  for (const col of availableAreaColumns) {
    byAreaByColumn[col] = aggregateLaborByGroups(areaEntriesByCol[col]);
  }

  return {
    laborCol,
    totalRecordsWithCost: count,
    overallAverageCost: count > 0 ? Math.round(totalCost / count) : 0,
    overallMinCost: count > 0 ? Math.round(minCost) : 0,
    overallMaxCost: count > 0 ? Math.round(maxCost) : 0,
    isBracketEstimated,
    bracketBreakdown,
    availableAreaColumns,
    byNewCrop: aggregateLaborByGroups(cropEntries),
    byAreaByColumn: byAreaByColumn,
  };
}

export type SoilSuitabilityCode = 'S1' | 'S2' | 'S3' | 'N';

export interface SoilSuitabilitySegment {
  code: SoilSuitabilityCode;
  label: string;
  description: string;
  color: string;
  count: number;
  percentage: number;
  filterValue: string;
}

export interface SoilSuitabilityAnalysis {
  column: string | null;
  totalCount: number;
  segments: SoilSuitabilitySegment[];
}

export const SOIL_SUITABILITY_SPEC: ReadonlyArray<{
  code: SoilSuitabilityCode;
  label: string;
  description: string;
  color: string;
}> = [
  { code: 'S1', label: 'S1', description: 'เหมาะสมสูง', color: '#60A04B' },
  { code: 'S2', label: 'S2', description: 'เหมาะสมปานกลาง', color: '#92C55A' },
  { code: 'S3', label: 'S3', description: 'เหมาะสมเล็กน้อย', color: '#F4D55D' },
  { code: 'N', label: 'N', description: 'ไม่เหมาะสม', color: '#B8B8B8' },
];

export function normalizeSoilSuitabilityCode(raw: string): SoilSuitabilityCode | null {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;
  const match = cleaned.match(/^(S1|S2|S3|N)(?:\b|\s|\(|-|$)/);
  if (match) {
    return match[1] as SoilSuitabilityCode;
  }
  return null;
}

export function analyzeSoilSuitability(
  headers: string[],
  rows: Record<string, string>[]
): SoilSuitabilityAnalysis {
  const column = findPopulatedColumn(headers, rows, [
    /4\.2\s*ระดับชั้นความเหมาะสมของดินกับพืชเดิม/i,
    /ระดับชั้นความเหมาะสมของดินกับพืชเดิม/i,
    /ความเหมาะสมของดินกับพืชเดิม/i,
    /ชั้นความเหมาะสม.*ดิน/i,
  ]);

  if (!column) {
    return {
      column: null,
      totalCount: 0,
      segments: SOIL_SUITABILITY_SPEC.map((spec) => ({
        ...spec,
        count: 0,
        percentage: 0,
        filterValue: spec.code,
      })),
    };
  }

  const counts: Record<SoilSuitabilityCode, number> = { S1: 0, S2: 0, S3: 0, N: 0 };
  const rawSample: Partial<Record<SoilSuitabilityCode, string>> = {};
  let totalCount = 0;

  for (const row of rows) {
    const raw = (row[column] ?? '').trim();
    if (!raw) continue;
    const code = normalizeSoilSuitabilityCode(raw);
    if (!code) continue;
    counts[code] += 1;
    totalCount += 1;
    if (!rawSample[code]) {
      rawSample[code] = raw;
    }
  }

  const denom = Math.max(1, totalCount);
  const segments: SoilSuitabilitySegment[] = SOIL_SUITABILITY_SPEC.map((spec) => ({
    ...spec,
    count: counts[spec.code],
    percentage: totalCount > 0 ? Math.round((counts[spec.code] / denom) * 1000) / 10 : 0,
    filterValue: rawSample[spec.code] ?? spec.code,
  }));

  return {
    column,
    totalCount,
    segments,
  };
}

export const EARTH_GREEN_PALETTE = [
  '#2D7A31',
  '#559E45',
  '#8CC656',
  '#E8D58E',
  '#B7B97E',
  '#6E8B63',
] as const;

export interface CategoryDonutSlice {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

export interface CategoryDonutAnalysis {
  column: string | null;
  totalCount: number;
  slices: CategoryDonutSlice[];
}

export function analyzeCategoryDonut(
  headers: string[],
  rows: Record<string, string>[],
  patterns: RegExp[],
  palette: readonly string[] = EARTH_GREEN_PALETTE
): CategoryDonutAnalysis {
  const column = findPopulatedColumn(headers, rows, patterns);
  if (!column) {
    return { column: null, totalCount: 0, slices: [] };
  }

  const countMap = new Map<string, number>();
  let totalCount = 0;

  for (const row of rows) {
    const val = (row[column] ?? '').trim();
    if (!val) continue;
    countMap.set(val, (countMap.get(val) ?? 0) + 1);
    totalCount += 1;
  }

  if (totalCount === 0) {
    return { column, totalCount: 0, slices: [] };
  }

  const sorted = Array.from(countMap.entries()).sort((a, b) => b[1] - a[1]);
  const slices: CategoryDonutSlice[] = sorted.map(([name, count], idx) => ({
    name,
    count,
    percentage: Math.round((count / totalCount) * 1000) / 10,
    color: palette[idx % palette.length],
  }));

  return {
    column,
    totalCount,
    slices,
  };
}

export interface OverviewKpiMetrics {
  totalPlots: number;
  areaColumn: string | null;
  totalAreaRai: number;
  averageAreaRai: number;
  plotsWithArea: number;
  averageLaborCost: number;
  minLaborCost: number;
  maxLaborCost: number;
  laborPlotCount: number;
  isLaborBracketEstimated: boolean;
  provinceCount: number;
  districtCount: number;
  subdistrictCount: number;
}

export function computeOverviewKpis(
  headers: string[],
  rows: Record<string, string>[]
): OverviewKpiMetrics {
  const areaColumn = findPopulatedColumn(headers, rows, [
    /3\.2\s*ขนาดพื้นที่เข้าร่วมโครงการ/i,
    /ขนาดพื้นที่เข้าร่วมโครงการ/i,
    /พื้นที่เข้าร่วม/i,
    /พื้นที่รวม/i,
    /ขนาดพื้นที่/i,
    /ไร่/i,
  ]);

  let totalAreaRai = 0;
  let plotsWithArea = 0;
  if (areaColumn) {
    for (const row of rows) {
      const val = parseNumericValue(row[areaColumn] ?? '');
      if (val !== null && val >= 0) {
        totalAreaRai += val;
        plotsWithArea += 1;
      }
    }
  }

  const labor = analyzeLaborCosts(headers, rows);

  const provinceCol = findPopulatedColumn(headers, rows, [/จังหวัด/i]);
  const districtCol = findPopulatedColumn(headers, rows, [/อำเภอ/i, /เขต/i]);
  const subdistrictCol = findPopulatedColumn(headers, rows, [/ตำบล/i, /แขวง/i]);

  const provinces = new Set<string>();
  const districts = new Set<string>();
  const subdistricts = new Set<string>();

  for (const row of rows) {
    if (provinceCol) {
      const p = (row[provinceCol] ?? '').trim();
      if (p) provinces.add(p);
    }
    if (districtCol) {
      const d = (row[districtCol] ?? '').trim();
      if (d) districts.add(d);
    }
    if (subdistrictCol) {
      const s = (row[subdistrictCol] ?? '').trim();
      if (s) subdistricts.add(s);
    }
  }

  return {
    totalPlots: rows.length,
    areaColumn,
    totalAreaRai: Math.round(totalAreaRai * 100) / 100,
    averageAreaRai:
      plotsWithArea > 0 ? Math.round((totalAreaRai / plotsWithArea) * 100) / 100 : 0,
    plotsWithArea,
    averageLaborCost: labor.overallAverageCost,
    minLaborCost: labor.overallMinCost,
    maxLaborCost: labor.overallMaxCost,
    laborPlotCount: labor.totalRecordsWithCost,
    isLaborBracketEstimated: labor.isBracketEstimated,
    provinceCount: provinces.size,
    districtCount: districts.size,
    subdistrictCount: subdistricts.size,
  };
}

export interface FrequencyItem {
  name: string;
  count: number;
  /** Share of total selections (sums to ~100%) */
  percentage: number;
  /** Share of respondents/plots mentioning this item */
  respondentPct: number;
  color: string;
  isGroupedOther?: boolean;
  subItems?: Array<{ name: string; count: number }>;
}

export interface FrequencyAnalysis {
  column: string | null;
  totalRespondents: number;
  totalSelections: number;
  items: FrequencyItem[];
}

function findColumnWithFallback(
  headers: string[],
  rows: Record<string, string>[],
  patterns: RegExp[]
): string | null {
  const populated = findPopulatedColumn(headers, rows, patterns);
  if (populated) return populated;
  for (const pat of patterns) {
    const match = headers.find((h) => pat.test(h));
    if (match) return match;
  }
  return null;
}

const MARKET_EARTH_PALETTE = [
  '#1B6035',
  '#3A8442',
  '#6BAE4F',
  '#A5CF66',
  '#DFC86B',
  '#8A9B83',
] as const;

const SOIL_PROBLEM_PALETTE = [
  '#1B6035',
  '#3D8547',
  '#6BA858',
  '#9DC46C',
  '#C9B664',
  '#7D8F7B',
] as const;

const KNOWLEDGE_SOURCE_PALETTE = [
  '#124E2A',
  '#23703C',
  '#489451',
  '#78B663',
  '#A8CC75',
  '#7D9682',
] as const;

function getSkillLevelRank(label: string): number {
  const norm = label.trim();
  if (/ไม่มีความรู้|ไม่มีทักษะ/.test(norm)) return 0;
  if (/เล็กน้อย|เบื้องต้น|ปานกลาง/.test(norm)) return 1;
  if (/นำไปใช้ได้จริง|เชี่ยวชาญ|ดีมาก|สูง/.test(norm)) return 2;
  return 3;
}

function getSkillLevelColor(label: string, fallbackIndex: number): string {
  const rank = getSkillLevelRank(label);
  if (rank === 0) return '#D9822B'; // Needs intensive training
  if (rank === 1) return '#6BAE4F'; // Basic/moderate skill
  if (rank === 2) return '#1B6035'; // Practical/ready skill
  return EARTH_GREEN_PALETTE[fallbackIndex % EARTH_GREEN_PALETTE.length];
}

export function analyzeColumnFrequency(
  headers: string[],
  rows: Record<string, string>[],
  patterns: RegExp[],
  options: {
    splitComma?: boolean;
    maxItemsBeforeOther?: number;
    palette?: readonly string[];
    sortMode?: 'desc' | 'skillLevel';
  } = {}
): FrequencyAnalysis {
  const {
    splitComma = false,
    maxItemsBeforeOther,
    palette = EARTH_GREEN_PALETTE,
    sortMode = 'desc',
  } = options;

  const column = findColumnWithFallback(headers, rows, patterns);
  if (!column) {
    return {
      column: null,
      totalRespondents: 0,
      totalSelections: 0,
      items: [],
    };
  }

  const countMap = new Map<string, number>();
  let totalRespondents = 0;
  let totalSelections = 0;

  for (const row of rows) {
    const raw = (row[column] ?? '').trim();
    if (!raw) continue;

    const tokens = splitComma
      ? Array.from(
          new Set(
            raw
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          )
        )
      : [raw];

    if (tokens.length === 0) continue;

    totalRespondents += 1;
    for (const token of tokens) {
      countMap.set(token, (countMap.get(token) ?? 0) + 1);
      totalSelections += 1;
    }
  }

  if (totalSelections === 0) {
    return {
      column,
      totalRespondents: 0,
      totalSelections: 0,
      items: [],
    };
  }

  const entries = Array.from(countMap.entries());
  if (sortMode === 'skillLevel') {
    entries.sort((a, b) => {
      const rankDiff = getSkillLevelRank(a[0]) - getSkillLevelRank(b[0]);
      if (rankDiff !== 0) return rankDiff;
      return b[1] - a[1];
    });
  } else {
    entries.sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0], 'th');
    });
  }

  let finalItems: FrequencyItem[];
  if (maxItemsBeforeOther && entries.length > maxItemsBeforeOther + 1) {
    const head = entries.slice(0, maxItemsBeforeOther);
    const tail = entries.slice(maxItemsBeforeOther);
    const otherCount = tail.reduce((acc, [, c]) => acc + c, 0);

    finalItems = head.map(([name, count], idx) => ({
      name,
      count,
      percentage: Math.round((count / totalSelections) * 1000) / 10,
      respondentPct: Math.round((count / totalRespondents) * 1000) / 10,
      color:
        sortMode === 'skillLevel'
          ? getSkillLevelColor(name, idx)
          : palette[idx % palette.length],
    }));

    finalItems.push({
      name: `ช่องทางอื่นๆ (${tail.length} รายการ)`,
      count: otherCount,
      percentage: Math.round((otherCount / totalSelections) * 1000) / 10,
      respondentPct: Math.round((otherCount / totalRespondents) * 1000) / 10,
      color: palette[maxItemsBeforeOther % palette.length],
      isGroupedOther: true,
      subItems: tail.map(([name, count]) => ({ name, count })),
    });
  } else {
    finalItems = entries.map(([name, count], idx) => ({
      name,
      count,
      percentage: Math.round((count / totalSelections) * 1000) / 10,
      respondentPct: Math.round((count / totalRespondents) * 1000) / 10,
      color:
        sortMode === 'skillLevel'
          ? getSkillLevelColor(name, idx)
          : palette[idx % palette.length],
    }));
  }

  return {
    column,
    totalRespondents,
    totalSelections,
    items: finalItems,
  };
}

export function analyzeSoilProblems(
  headers: string[],
  rows: Record<string, string>[]
): FrequencyAnalysis {
  return analyzeColumnFrequency(
    headers,
    rows,
    [
      /4\.3.*สภาพดิน/i,
      /ประสิทธิภาพการผลิตพืชเดิม.*สภาพดิน/i,
      /สภาพดิน/i,
    ],
    {
      splitComma: true,
      palette: SOIL_PROBLEM_PALETTE,
      sortMode: 'desc',
    }
  );
}

export function analyzeMarketChannels(
  headers: string[],
  rows: Record<string, string>[]
): FrequencyAnalysis {
  return analyzeColumnFrequency(
    headers,
    rows,
    [
      /4\.6\s*ช่อง.*ตลาด/i,
      /ช่องการตลาด/i,
      /ช่องทางการตลาด/i,
    ],
    {
      splitComma: true,
      maxItemsBeforeOther: 5,
      palette: MARKET_EARTH_PALETTE,
      sortMode: 'desc',
    }
  );
}

export function analyzeNewCropSkills(
  headers: string[],
  rows: Record<string, string>[]
): FrequencyAnalysis {
  return analyzeColumnFrequency(
    headers,
    rows,
    [
      /5\.3\s*ทักษะ.*ความรู้พืชใหม่/i,
      /5\.3.*ทักษะ/i,
      /ทักษะ\s*ความรู้พืชใหม่/i,
    ],
    {
      splitComma: false,
      sortMode: 'skillLevel',
    }
  );
}

export function analyzeKnowledgeSources(
  headers: string[],
  rows: Record<string, string>[]
): FrequencyAnalysis {
  return analyzeColumnFrequency(
    headers,
    rows,
    [
      /5\.4\s*ที่มาความรู้/i,
      /วิธีถ่ายทอดองค์ความรู้/i,
      /ที่มาความรู้/i,
    ],
    {
      splitComma: true,
      palette: KNOWLEDGE_SOURCE_PALETTE,
      sortMode: 'desc',
    }
  );
}

export type CostStructureSeriesKey =
  | 'totalCost'
  | 'laborCost'
  | 'materialCost'
  | 'otherCost';

export interface CostStructureSeriesMeta {
  key: CostStructureSeriesKey;
  code: string;
  shortLabel: string;
  fullLabel: string;
  column: string | null;
  color: string;
  validCount: number;
  invalidOrEmptyCount: number;
}

export interface CostStructureBracketCell {
  seriesKey: CostStructureSeriesKey;
  count: number;
  percentage: number;
}

export interface CostStructureBracketGroup {
  label: string;
  sortKey: number;
  cells: Record<CostStructureSeriesKey, CostStructureBracketCell>;
}

export interface CostStructureAnalysis {
  series: CostStructureSeriesMeta[];
  brackets: CostStructureBracketGroup[];
  totalRows: number;
  totalInvalidOrEmpty: number;
  hasAnyData: boolean;
}

/**
 * Cleans and normalizes Thai cost-range strings (e.g. "น้อยกว่า 1,000 บาท",
 * "1,000-3,000 บาท", "3,000-5,000 บาท" / "3,001-5,000 บาท", "5,000-8,000 บาท",
 * "8,000-12,000 บาท", "มากกว่า 8,000 บาท") into canonical sorted buckets.
 * Returns null for empty, unreadable, or malformed text (e.g. garbled Thai typos).
 */
export function normalizePriceBracket(
  raw: string
): { label: string; sortKey: number } | null {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return null;

  // Must contain at least one Arabic digit to be a valid price bracket
  if (!/\d/.test(trimmed)) return null;

  const noCommas = trimmed.replace(/,/g, '');

  // 1. Less-than bracket: "น้อยกว่า 1,000 บาท", "< 1,000", "ไม่เกิน 1,000 บาท"
  const lessMatch = noCommas.match(/(?:น้อยกว่า|ต่ำกว่า|ไม่เกิน|<)\s*(\d+(?:\.\d+)?)/);
  if (lessMatch) {
    const cap = Math.round(Number(lessMatch[1]));
    if (!Number.isFinite(cap) || cap <= 0) return null;
    return {
      label: `น้อยกว่า ${cap.toLocaleString('en-US')} บาท`,
      sortKey: cap === 1000 ? 0 : Math.max(0, cap - 1000),
    };
  }

  // 2. Greater-than bracket: "มากกว่า 8,000 บาท", "> 8,000", "ตั้งแต่ 8,000 บาทขึ้นไป"
  const moreMatch = noCommas.match(
    /(?:มากกว่า|เกิน|>)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:บาท)?\s*ขึ้นไป/
  );
  if (moreMatch) {
    const floor = Math.round(Number(moreMatch[1] ?? moreMatch[2]));
    if (!Number.isFinite(floor) || floor <= 0) return null;
    return {
      label: `มากกว่า ${floor.toLocaleString('en-US')} บาท`,
      sortKey: floor + 0.5,
    };
  }

  // 3. Explicit range: "1,000-3,000 บาท", "3,001 – 5,000 บาท", "5,000 ถึง 8,000 บาท"
  const rangeMatch = noCommas.match(/(\d+(?:\.\d+)?)\s*[-–—~ถึง]\s*(\d+(?:\.\d+)?)/);
  if (rangeMatch) {
    let low = Math.round(Number(rangeMatch[1]));
    const high = Math.round(Number(rangeMatch[2]));
    if (!Number.isFinite(low) || !Number.isFinite(high) || high <= low) return null;

    // Align adjacent off-by-one survey form tiers (e.g. "3,000-5,000" and "3,001-5,000")
    // so all 4 columns group side-by-side cleanly on the same X-axis bracket.
    if ((low === 1000 || low === 1001) && high === 3000) {
      return { label: '1,000–3,000 บาท', sortKey: 1000 };
    }
    if ((low === 3000 || low === 3001) && high === 5000) {
      return { label: '3,001–5,000 บาท', sortKey: 3001 };
    }
    if ((low === 5000 || low === 5001) && high === 8000) {
      return { label: '5,000–8,000 บาท', sortKey: 5000 };
    }
    if ((low === 8000 || low === 8001) && high === 12000) {
      return { label: '8,000–12,000 บาท', sortKey: 8000 };
    }
    if (low === 0) low = 0;

    return {
      label: `${low.toLocaleString('en-US')}–${high.toLocaleString('en-US')} บาท`,
      sortKey: low,
    };
  }

  return null;
}

const COST_STRUCTURE_SERIES_SPEC: ReadonlyArray<{
  key: CostStructureSeriesKey;
  code: string;
  shortLabel: string;
  fullLabel: string;
  color: string;
  patterns: RegExp[];
}> = [
  {
    key: 'totalCost',
    code: '4.5',
    shortLabel: 'ต้นทุนรวมพืชเดิม',
    fullLabel: '4.5 ต้นทุนรวมการผลิตของพืชเดิม (บาท/ไร่)',
    color: '#124E2A',
    patterns: [
      /4\.5\s+ต้นทุนรวมการผลิตของพืชเดิม/i,
      /4\.5\s*ต้นทุนรวม/i,
      /ต้นทุนรวมการผลิตของพืชเดิม/i,
    ],
  },
  {
    key: 'laborCost',
    code: '4.5.1',
    shortLabel: 'ค่าแรงงานเฉลี่ย',
    fullLabel: '4.5.1 ต้นทุนค่าแรงงานเฉลี่ย (บาทต่อไร่)',
    color: '#2E8540',
    patterns: [
      /4\.5\.1\s*ต้นทุนค่าแรงงาน/i,
      /ต้นทุนค่าแรงงานเฉลี่ย/i,
    ],
  },
  {
    key: 'materialCost',
    code: '4.5.2',
    shortLabel: 'ค่าวัสดุการเกษตรเฉลี่ย',
    fullLabel: '4.5.2 ต้นทุนค่าวัสดุทางการเกษตรเฉลี่ย (บาทต่อไร่)',
    color: '#6EC07D',
    patterns: [
      /4\.5\.2\s*ต้นทุนค่าวัสดุ/i,
      /ต้นทุนค่าวัสดุทางการเกษตรเฉลี่ย/i,
    ],
  },
  {
    key: 'otherCost',
    code: '4.5.3',
    shortLabel: 'ค่าใช้จ่ายอื่น ๆ',
    fullLabel: '4.5.3 ค่าใช้จ่ายอื่น ๆ',
    color: '#D9A73E',
    patterns: [
      /4\.5\.3\s*ค่าใช้จ่ายอื่น/i,
      /ค่าใช้จ่ายอื่น\s*ๆ/i,
    ],
  },
];

export function analyzeCostStructure(
  headers: string[],
  rows: Record<string, string>[]
): CostStructureAnalysis {
  const bracketMetaMap = new Map<string, number>();
  const countsBySeries: Record<CostStructureSeriesKey, Map<string, number>> = {
    totalCost: new Map(),
    laborCost: new Map(),
    materialCost: new Map(),
    otherCost: new Map(),
  };

  let totalInvalidOrEmpty = 0;

  const series: CostStructureSeriesMeta[] = COST_STRUCTURE_SERIES_SPEC.map((spec) => {
    const column = findColumnWithFallback(headers, rows, spec.patterns);
    let validCount = 0;
    let invalidOrEmptyCount = 0;

    if (column) {
      for (const row of rows) {
        const raw = (row[column] ?? '').trim();
        const normalized = normalizePriceBracket(raw);
        if (!normalized) {
          invalidOrEmptyCount += 1;
          continue;
        }
        validCount += 1;
        if (!bracketMetaMap.has(normalized.label)) {
          bracketMetaMap.set(normalized.label, normalized.sortKey);
        }
        const map = countsBySeries[spec.key];
        map.set(normalized.label, (map.get(normalized.label) ?? 0) + 1);
      }
      totalInvalidOrEmpty += invalidOrEmptyCount;
    }

    return {
      key: spec.key,
      code: spec.code,
      shortLabel: spec.shortLabel,
      fullLabel: column ?? spec.fullLabel,
      column,
      color: spec.color,
      validCount,
      invalidOrEmptyCount,
    };
  });

  const validCountByKey: Record<CostStructureSeriesKey, number> = {
    totalCost: series.find((s) => s.key === 'totalCost')?.validCount ?? 0,
    laborCost: series.find((s) => s.key === 'laborCost')?.validCount ?? 0,
    materialCost: series.find((s) => s.key === 'materialCost')?.validCount ?? 0,
    otherCost: series.find((s) => s.key === 'otherCost')?.validCount ?? 0,
  };

  const brackets: CostStructureBracketGroup[] = Array.from(bracketMetaMap.entries())
    .sort((a, b) => a[1] - b[1])
    .map(([label, sortKey]) => {
      const makeCell = (key: CostStructureSeriesKey): CostStructureBracketCell => {
        const count = countsBySeries[key].get(label) ?? 0;
        const denom = validCountByKey[key];
        return {
          seriesKey: key,
          count,
          percentage: denom > 0 ? Math.round((count / denom) * 1000) / 10 : 0,
        };
      };

      return {
        label,
        sortKey,
        cells: {
          totalCost: makeCell('totalCost'),
          laborCost: makeCell('laborCost'),
          materialCost: makeCell('materialCost'),
          otherCost: makeCell('otherCost'),
        },
      };
    });

  return {
    series,
    brackets,
    totalRows: rows.length,
    totalInvalidOrEmpty,
    hasAnyData: brackets.length > 0,
  };
}

export interface CropBreakdownItem {
  cropName: string;
  plotCount: number;
  areaRai: number;
  plotPct: number;
  areaPct: number;
}

export interface NewCropTargetItem {
  newCrop: string;
  plotCount: number;
  areaRai: number;
  shareOfOldPlotsPct: number;
}

export interface OldCropPathway {
  oldCrop: string;
  plotCount: number;
  areaRai: number;
  plotPct: number;
  targets: NewCropTargetItem[];
}

export interface CropPathwayAnalysis {
  oldCropCol: string | null;
  newCropCol: string | null;
  areaCol: string | null;
  totalOldPlots: number;
  totalOldAreaRai: number;
  totalNewPlotRespondents: number;
  totalNewSelections: number;
  totalNewAreaRai: number;
  hasAreaData: boolean;
  oldCrops: CropBreakdownItem[];
  newCrops: CropBreakdownItem[];
  pathways: OldCropPathway[];
}

export function analyzeCropPathways(
  headers: string[],
  rows: Record<string, string>[]
): CropPathwayAnalysis {
  const oldCropCol = findColumnWithFallback(headers, rows, [
    /4\.1\s*ชนิดพืชเดิมที่ต้องการเปลี่ยน/i,
    /ชนิดพืชเดิมที่ต้องการเปลี่ยน/i,
    /พืชเดิม/i,
  ]);
  const newCropCol = findColumnWithFallback(headers, rows, [
    /5\.1\s*ชนิดพืชใหม่ที่ต้องการเปลี่ยน/i,
    /ชนิดพืชใหม่ที่ต้องการเปลี่ยน/i,
    /5\.1\s*ชนิดพืชใหม่/i,
    /พืชใหม่/i,
  ]);
  const areaCol = findColumnWithFallback(headers, rows, [
    /3\.2\s*ขนาดพื้นที่เข้าร่วมโครงการ/i,
    /ขนาดพื้นที่เข้าร่วมโครงการ/i,
    /พื้นที่รวม/i,
  ]);

  const oldMap = new Map<string, { plotCount: number; areaRai: number }>();
  const newMap = new Map<string, { plotCount: number; areaRai: number }>();
  const pathwayTargetMap = new Map<
    string,
    Map<string, { plotCount: number; areaRai: number }>
  >();

  let totalOldPlots = 0;
  let totalOldAreaRai = 0;
  let totalNewPlotRespondents = 0;
  let totalNewSelections = 0;
  let totalNewAreaRai = 0;

  for (const row of rows) {
    const rawOld = oldCropCol ? (row[oldCropCol] ?? '').trim() : '';
    const rawNew = newCropCol ? (row[newCropCol] ?? '').trim() : '';
    const areaRai = areaCol ? Math.max(0, parseNumericValue(row[areaCol] ?? '') ?? 0) : 0;

    const oldList = rawOld ? Array.from(new Set(splitMultiCropCell(rawOld))) : [];
    const newList = rawNew ? Array.from(new Set(splitMultiCropCell(rawNew))) : [];

    if (oldList.length > 0) {
      totalOldPlots += 1;
      totalOldAreaRai += areaRai;
      for (const oldCrop of oldList) {
        const prev = oldMap.get(oldCrop);
        if (prev) {
          prev.plotCount += 1;
          prev.areaRai += areaRai;
        } else {
          oldMap.set(oldCrop, { plotCount: 1, areaRai });
        }
      }
    }

    if (newList.length > 0) {
      totalNewPlotRespondents += 1;
      totalNewAreaRai += areaRai;
      for (const newCrop of newList) {
        totalNewSelections += 1;
        const prev = newMap.get(newCrop);
        if (prev) {
          prev.plotCount += 1;
          prev.areaRai += areaRai;
        } else {
          newMap.set(newCrop, { plotCount: 1, areaRai });
        }
      }
    }

    if (oldList.length > 0 && newList.length > 0) {
      for (const oldCrop of oldList) {
        let targets = pathwayTargetMap.get(oldCrop);
        if (!targets) {
          targets = new Map();
          pathwayTargetMap.set(oldCrop, targets);
        }
        for (const newCrop of newList) {
          const prev = targets.get(newCrop);
          if (prev) {
            prev.plotCount += 1;
            prev.areaRai += areaRai;
          } else {
            targets.set(newCrop, { plotCount: 1, areaRai });
          }
        }
      }
    }
  }

  const oldCrops: CropBreakdownItem[] = Array.from(oldMap.entries())
    .filter(([, v]) => v.plotCount > 0)
    .map(([cropName, v]) => ({
      cropName,
      plotCount: v.plotCount,
      areaRai: Math.round(v.areaRai * 100) / 100,
      plotPct:
        totalOldPlots > 0 ? Math.round((v.plotCount / totalOldPlots) * 1000) / 10 : 0,
      areaPct:
        totalOldAreaRai > 0 ? Math.round((v.areaRai / totalOldAreaRai) * 1000) / 10 : 0,
    }))
    .sort((a, b) => {
      if (b.plotCount !== a.plotCount) return b.plotCount - a.plotCount;
      if (b.areaRai !== a.areaRai) return b.areaRai - a.areaRai;
      return a.cropName.localeCompare(b.cropName, 'th');
    });

  const newCrops: CropBreakdownItem[] = Array.from(newMap.entries())
    .filter(([, v]) => v.plotCount > 0)
    .map(([cropName, v]) => ({
      cropName,
      plotCount: v.plotCount,
      areaRai: Math.round(v.areaRai * 100) / 100,
      plotPct:
        totalNewPlotRespondents > 0
          ? Math.round((v.plotCount / totalNewPlotRespondents) * 1000) / 10
          : 0,
      areaPct:
        totalNewAreaRai > 0 ? Math.round((v.areaRai / totalNewAreaRai) * 1000) / 10 : 0,
    }))
    .sort((a, b) => {
      if (b.plotCount !== a.plotCount) return b.plotCount - a.plotCount;
      if (b.areaRai !== a.areaRai) return b.areaRai - a.areaRai;
      return a.cropName.localeCompare(b.cropName, 'th');
    });

  const pathways: OldCropPathway[] = oldCrops.map((oldItem) => {
    const tMap = pathwayTargetMap.get(oldItem.cropName);
    const targets: NewCropTargetItem[] = tMap
      ? Array.from(tMap.entries())
          .map(([newCrop, v]) => ({
            newCrop,
            plotCount: v.plotCount,
            areaRai: Math.round(v.areaRai * 100) / 100,
            shareOfOldPlotsPct:
              oldItem.plotCount > 0
                ? Math.round((v.plotCount / oldItem.plotCount) * 1000) / 10
                : 0,
          }))
          .sort((a, b) => {
            if (b.plotCount !== a.plotCount) return b.plotCount - a.plotCount;
            if (b.areaRai !== a.areaRai) return b.areaRai - a.areaRai;
            return a.newCrop.localeCompare(b.newCrop, 'th');
          })
      : [];

    return {
      oldCrop: oldItem.cropName,
      plotCount: oldItem.plotCount,
      areaRai: oldItem.areaRai,
      plotPct: oldItem.plotPct,
      targets,
    };
  });

  const hasAreaData =
    oldCrops.some((i) => i.areaRai > 0) || newCrops.some((i) => i.areaRai > 0);

  return {
    oldCropCol,
    newCropCol,
    areaCol,
    totalOldPlots,
    totalOldAreaRai: Math.round(totalOldAreaRai * 100) / 100,
    totalNewPlotRespondents,
    totalNewSelections,
    totalNewAreaRai: Math.round(totalNewAreaRai * 100) / 100,
    hasAreaData,
    oldCrops,
    newCrops,
    pathways,
  };
}
