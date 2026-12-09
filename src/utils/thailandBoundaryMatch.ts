export interface BoundaryFeatureProperties {
  pro_th?: string;
  pro_en?: string;
  pro_code?: string;
  amp_th?: string;
  amp_en?: string;
  amp_code?: string;
  tam_th?: string;
  tam_en?: string;
  tam_code?: string;
}

export interface GeoJsonFeature {
  type: 'Feature';
  properties: BoundaryFeatureProperties;
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: unknown;
  };
}

export interface GeoJsonCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

export interface BoundaryQuery {
  province?: string;
  district?: string;
  subdistrict?: string;
}

export type BoundaryLevel = 'country' | 'province' | 'district' | 'subdistrict';

export interface BoundaryLookupResult {
  level: BoundaryLevel;
  label: string;
  feature: GeoJsonFeature | null;
}

export function normalizeThaiAdminName(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^(?:จังหวัด|จ\.|อำเภอ|อ\.|เขต|ตำบล|ต\.|แขวง)\s*/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function matchesDistrict(
  propAmp: string | undefined,
  targetDistrict: string,
  targetProvince: string
): boolean {
  const amp = normalizeThaiAdminName(propAmp);
  if (!amp || !targetDistrict) return true;
  if (amp === targetDistrict) return true;
  if (targetDistrict === 'เมือง' && targetProvince && amp === `เมือง${targetProvince}`) {
    return true;
  }
  return false;
}

export function findBoundaryFeature(
  datasets: {
    provinces: GeoJsonCollection;
    districts: GeoJsonCollection;
    subdistricts: GeoJsonCollection;
  },
  query: BoundaryQuery
): BoundaryLookupResult {
  const normProv = normalizeThaiAdminName(query.province);
  const normDist = normalizeThaiAdminName(query.district);
  const normSub = normalizeThaiAdminName(query.subdistrict);

  if (normSub) {
    const match = datasets.subdistricts.features.find((f) => {
      const tam = normalizeThaiAdminName(f.properties.tam_th);
      if (tam !== normSub) return false;
      if (normProv && normalizeThaiAdminName(f.properties.pro_th) !== normProv) {
        return false;
      }
      if (normDist && !matchesDistrict(f.properties.amp_th, normDist, normProv)) {
        return false;
      }
      return true;
    });

    if (match) {
      return {
        level: 'subdistrict',
        label: `ต.${match.properties.tam_th} · อ.${match.properties.amp_th} · จ.${match.properties.pro_th}`,
        feature: match,
      };
    }
  }

  if (normDist) {
    const match = datasets.districts.features.find((f) => {
      if (!matchesDistrict(f.properties.amp_th, normDist, normProv)) {
        return false;
      }
      if (normProv && normalizeThaiAdminName(f.properties.pro_th) !== normProv) {
        return false;
      }
      return true;
    });

    if (match) {
      return {
        level: 'district',
        label: `อ.${match.properties.amp_th} · จ.${match.properties.pro_th}`,
        feature: match,
      };
    }
  }

  if (normProv) {
    const match = datasets.provinces.features.find(
      (f) => normalizeThaiAdminName(f.properties.pro_th) === normProv
    );

    if (match) {
      return {
        level: 'province',
        label: `จ.${match.properties.pro_th}`,
        feature: match,
      };
    }
  }

  return {
    level: 'country',
    label: 'ประเทศไทย',
    feature: null,
  };
}
