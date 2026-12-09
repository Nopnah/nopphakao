import proj4 from 'proj4';
import { formatShortHeader, parseNumericValue } from './analytics';

const WGS84 = 'EPSG:4326';
const UTM_47N = '+proj=utm +zone=47 +datum=WGS84 +units=m +no_defs';
const UTM_48N = '+proj=utm +zone=48 +datum=WGS84 +units=m +no_defs';

export type UtmZoneSelection = 'auto' | '47' | '48';

export interface LatLngPoint {
  lat: number;
  lng: number;
  easting: number;
  northing: number;
  pointIndex: number;
}

export interface PlotImageItem {
  label: string;
  originalUrl: string;
  previewUrl: string;
}

export interface PlotGeoFeature {
  rowIndex: number;
  zoneUsed: '47' | '48';
  primaryPoint: LatLngPoint;
  centroid: { lat: number; lng: number };
  polygonPoints: LatLngPoint[];
  farmerName: string;
  locationText: string;
  oldCrop: string;
  newCrop: string;
  oldSuitability: string;
  newSuitability: string;
  areaRai: string;
  laborCost: string;
  images: PlotImageItem[];
  rawRow: Record<string, string>;
}

export interface CoordinateSchema {
  zoneCol: string | null;
  pointPairs: Array<{ pointIndex: number; xCol: string; yCol: string }>;
}

export function detectCoordinateSchema(headers: string[]): CoordinateSchema {
  const zoneCol =
    headers.find((h) => /พิกัดที่ตั้งแปลง|utm\s*zone|\bzone\b/i.test(h)) ?? null;

  const pointPairs: Array<{ pointIndex: number; xCol: string; yCol: string }> = [];

  for (let idx = 1; idx <= 8; idx++) {
    const xCol = headers.find((h) =>
      new RegExp(`จุดที่\\s*${idx}\\s*X|point\\s*${idx}.*x|x${idx}\\b`, 'i').test(h)
    );
    const yCol = headers.find((h) =>
      new RegExp(`จุดที่\\s*${idx}\\s*Y|point\\s*${idx}.*y|y${idx}\\b`, 'i').test(h)
    );
    if (xCol && yCol) {
      pointPairs.push({ pointIndex: idx, xCol, yCol });
    }
  }

  // Fallback for generic Easting / Northing columns without "จุดที่ 1"
  if (pointPairs.length === 0) {
    const xCol = headers.find((h) => /easting|\butm[_\s-]*x\b/i.test(h));
    const yCol = headers.find((h) => /northing|\butm[_\s-]*y\b/i.test(h));
    if (xCol && yCol) {
      pointPairs.push({ pointIndex: 1, xCol, yCol });
    }
  }

  return { zoneCol, pointPairs };
}

export function utmToLatLng(
  easting: number,
  northing: number,
  zone: '47' | '48'
): { lat: number; lng: number } | null {
  if (!Number.isFinite(easting) || !Number.isFinite(northing)) return null;
  if (easting < 100000 || easting > 950000 || northing < 0 || northing > 10000000) {
    return null;
  }

  const projDef = zone === '48' ? UTM_48N : UTM_47N;
  const [lng, lat] = proj4(projDef, WGS84, [easting, northing]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -85 || lat > 85 || lng < -180 || lng > 180) return null;

  return {
    lat: Math.round(lat * 1000000) / 1000000,
    lng: Math.round(lng * 1000000) / 1000000,
  };
}

export function resolveRowZone(
  row: Record<string, string>,
  zoneCol: string | null,
  selection: UtmZoneSelection,
  eastingHint?: number
): '47' | '48' {
  if (selection === '47' || selection === '48') return selection;

  if (zoneCol) {
    const rawZone = (row[zoneCol] ?? '').trim();
    if (rawZone.includes('48')) return '48';
    if (rawZone.includes('47')) return '47';
  }

  // In Thailand (approx 97°E–105.6°E), Easting < 320,000 usually belongs to Zone 48N
  if (typeof eastingHint === 'number' && eastingHint > 100000 && eastingHint < 320000) {
    return '48';
  }

  return '47';
}

/**
 * Sorts polygon corner points clockwise around their geographic centroid
 * to prevent self-intersecting / bowtie edges regardless of input vertex order.
 */
export function sortPolygonPointsClockwise(points: LatLngPoint[]): LatLngPoint[] {
  if (points.length <= 2) return [...points];

  const cx = points.reduce((sum, p) => sum + p.lng, 0) / points.length;
  const cy = points.reduce((sum, p) => sum + p.lat, 0) / points.length;

  return [...points].sort((a, b) => {
    const angleA = Math.atan2(a.lat - cy, a.lng - cx);
    const angleB = Math.atan2(b.lat - cy, b.lng - cx);
    if (angleA !== angleB) {
      return angleB - angleA;
    }
    return a.pointIndex - b.pointIndex;
  });
}

export function toRenderableImageUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  const driveOpenMatch = trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i);
  if (driveOpenMatch) {
    return `https://drive.google.com/thumbnail?id=${driveOpenMatch[1]}&sz=w1000`;
  }

  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (driveFileMatch) {
    return `https://drive.google.com/thumbnail?id=${driveFileMatch[1]}&sz=w1000`;
  }

  const driveUcMatch = trimmed.match(/drive\.google\.com\/uc\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
  if (driveUcMatch) {
    return `https://drive.google.com/thumbnail?id=${driveUcMatch[1]}&sz=w1000`;
  }

  return trimmed;
}

function extractImagesFromRow(headers: string[], row: Record<string, string>): PlotImageItem[] {
  const results: PlotImageItem[] = [];
  const seen = new Set<string>();

  for (const h of headers) {
    const val = (row[h] ?? '').trim();
    if (!val) continue;

    const looksLikeImageCol = /รูป|ภาพ|photo|image|img|ไฟล์แนบ|หลักฐาน/i.test(h);
    const urls = val.match(/https?:\/\/[^\s,]+/gi) ?? [];
    for (const url of urls) {
      const isImageLikeUrl =
        looksLikeImageCol ||
        /drive\.google\.com|lh3\.googleusercontent\.com|\.(?:jpe?g|png|webp|gif)(?:\?|$)/i.test(
          url
        );
      if (!isImageLikeUrl || seen.has(url)) continue;
      seen.add(url);
      results.push({
        label: formatShortHeader(h),
        originalUrl: url,
        previewUrl: toRenderableImageUrl(url),
      });
    }
  }

  return results;
}

function findBestColumn(
  headers: string[],
  rows: Record<string, string>[],
  patterns: RegExp[]
): string | null {
  for (const pat of patterns) {
    const matches = headers.filter((h) => pat.test(h));
    if (matches.length === 0) continue;
    const populated = matches.find((h) => rows.some((r) => (r[h] ?? '').trim() !== ''));
    return populated ?? matches[0];
  }
  return null;
}

export function extractPlotFeatures(
  headers: string[],
  rows: Record<string, string>[],
  zoneSelection: UtmZoneSelection
): {
  schema: CoordinateSchema;
  features: PlotGeoFeature[];
} {
  const schema = detectCoordinateSchema(headers);
  if (schema.pointPairs.length === 0) {
    return { schema, features: [] };
  }

  const nameCol = findBestColumn(headers, rows, [
    /ชื่อ\s*-\s*นามสกุล|ชื่อ-สกุล|ชื่อเกษตรกร|ชื่อ/i,
  ]);
  const subdistrictCol = findBestColumn(headers, rows, [/^ตำบล$/i, /ตำบล/i]);
  const districtCol = findBestColumn(headers, rows, [/^อำเภอ$/i, /อำเภอ/i]);
  const provinceCol = findBestColumn(headers, rows, [/^จังหวัด$/i, /จังหวัด/i]);
  const addressCol = findBestColumn(headers, rows, [/ที่ตั้งแปลง|ที่อยู่/i]);
  const oldCropCol = findBestColumn(headers, rows, [
    /ชนิดพืชเดิมที่ต้องการเปลี่ยน|ชนิดพืชเดิม/i,
  ]);
  const newCropCol = findBestColumn(headers, rows, [
    /ชนิดพืชใหม่ที่ต้องการเปลี่ยน/i,
    /ชนิดพืชใหม่/i,
  ]);
  const oldSuitCol = findBestColumn(headers, rows, [
    /4\.2\s*ระดับชั้นความเหมาะสม|ความเหมาะสมของดินกับพืชเดิม/i,
  ]);
  const newSuitCol = findBestColumn(headers, rows, [
    /5\.2\s*การตรวจชั้นความเหมาะสม|ความเหมาะสมของดินกับชนิดพืช/i,
  ]);
  const areaCol = findBestColumn(headers, rows, [
    /ขนาดพื้นที่เข้าร่วมโครงการ/i,
    /พื้นที่รวม/i,
    /ไร่/i,
  ]);
  const laborCol = findBestColumn(headers, rows, [/ต้นทุนค่าแรงงานเฉลี่ย|ค่าแรงงาน/i]);

  const features: PlotGeoFeature[] = [];

  rows.forEach((row, rowIndex) => {
    const firstPair = schema.pointPairs[0];
    const firstEasting = parseNumericValue(row[firstPair.xCol] ?? '');
    const zoneUsed = resolveRowZone(
      row,
      schema.zoneCol,
      zoneSelection,
      firstEasting ?? undefined
    );

    const convertedPoints: LatLngPoint[] = [];
    for (const pair of schema.pointPairs) {
      const easting = parseNumericValue(row[pair.xCol] ?? '');
      const northing = parseNumericValue(row[pair.yCol] ?? '');
      if (easting === null || northing === null) continue;
      const latLng = utmToLatLng(easting, northing, zoneUsed);
      if (!latLng) continue;
      convertedPoints.push({
        lat: latLng.lat,
        lng: latLng.lng,
        easting,
        northing,
        pointIndex: pair.pointIndex,
      });
    }

    if (convertedPoints.length === 0) return;

    const sortedPolygonPoints = sortPolygonPointsClockwise(convertedPoints);

    const centroid = {
      lat:
        convertedPoints.reduce((acc, p) => acc + p.lat, 0) / convertedPoints.length,
      lng:
        convertedPoints.reduce((acc, p) => acc + p.lng, 0) / convertedPoints.length,
    };

    const locParts = [
      subdistrictCol ? row[subdistrictCol] : '',
      districtCol ? row[districtCol] : '',
      provinceCol ? row[provinceCol] : '',
    ]
      .map((s) => (s ?? '').trim())
      .filter(Boolean);

    const locationText =
      locParts.length > 0
        ? locParts.join(' · ')
        : addressCol
          ? (row[addressCol] ?? '').trim()
          : 'ไม่ระบุพื้นที่';

    features.push({
      rowIndex,
      zoneUsed,
      primaryPoint: convertedPoints[0],
      centroid,
      polygonPoints: sortedPolygonPoints,
      farmerName:
        (nameCol ? row[nameCol]?.trim() : '') || `แปลงที่ ${rowIndex + 1}`,
      locationText,
      oldCrop: (oldCropCol ? row[oldCropCol]?.trim() : '') || '—',
      newCrop: (newCropCol ? row[newCropCol]?.trim() : '') || '—',
      oldSuitability: (oldSuitCol ? row[oldSuitCol]?.trim() : '') || '—',
      newSuitability: (newSuitCol ? row[newSuitCol]?.trim() : '') || '—',
      areaRai:
        areaCol && row[areaCol]?.trim()
          ? `${row[areaCol].trim()} ไร่`
          : '—',
      laborCost:
        (laborCol ? row[laborCol]?.trim() : '') ||
        (laborCol ? formatShortHeader(laborCol) : '—'),
      images: extractImagesFromRow(headers, row),
      rawRow: row,
    });
  });

  return { schema, features };
}
