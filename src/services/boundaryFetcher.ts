import {
  findBoundaryFeature,
  type BoundaryLookupResult,
  type BoundaryQuery,
  type GeoJsonCollection,
} from '../utils/thailandBoundaryMatch';

const EMPTY_COLLECTION: GeoJsonCollection = {
  type: 'FeatureCollection',
  features: [],
};

const GEOJSON_URLS = {
  provinces:
    'https://raw.githubusercontent.com/chingchai/OpenGISData-Thailand/master/provinces.geojson',
  districts:
    'https://raw.githubusercontent.com/chingchai/OpenGISData-Thailand/master/districts.geojson',
  subdistricts:
    'https://raw.githubusercontent.com/chingchai/OpenGISData-Thailand/master/subdistricts.geojson',
} as const;

type GeoDatasetKey = keyof typeof GEOJSON_URLS;

const datasetCache = new Map<GeoDatasetKey, Promise<GeoJsonCollection>>();

function loadGeoCollection(key: GeoDatasetKey): Promise<GeoJsonCollection> {
  const existing = datasetCache.get(key);
  if (existing) return existing;

  const request = fetch(GEOJSON_URLS[key], {
    method: 'GET',
    mode: 'cors',
    credentials: 'omit',
  })
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Failed to load ${key}.geojson (HTTP ${res.status})`);
      }
      return res.json() as Promise<GeoJsonCollection>;
    })
    .catch((err) => {
      datasetCache.delete(key);
      throw err;
    });

  datasetCache.set(key, request);
  return request;
}

/**
 * Resolves Thailand administrative boundary GeoJSON directly in the browser
 * (zero /api/* dependency for static hosting such as Vercel).
 */
export async function fetchThailandBoundaryDirect(
  query: BoundaryQuery,
  signal?: AbortSignal
): Promise<BoundaryLookupResult> {
  const province = query.province?.trim() || '';
  const district = query.district?.trim() || '';
  const subdistrict = query.subdistrict?.trim() || '';

  if (!province && !district && !subdistrict) {
    return { level: 'country', label: 'ประเทศไทย', feature: null };
  }

  const checkAbort = () => {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
  };

  if (subdistrict) {
    const subdistricts = await loadGeoCollection('subdistricts');
    checkAbort();
    const res = findBoundaryFeature(
      {
        provinces: EMPTY_COLLECTION,
        districts: EMPTY_COLLECTION,
        subdistricts,
      },
      { province, district, subdistrict }
    );
    if (res.feature) return res;
  }

  if (district) {
    const districts = await loadGeoCollection('districts');
    checkAbort();
    const res = findBoundaryFeature(
      {
        provinces: EMPTY_COLLECTION,
        districts,
        subdistricts: EMPTY_COLLECTION,
      },
      { province, district }
    );
    if (res.feature) return res;
  }

  if (province) {
    const provinces = await loadGeoCollection('provinces');
    checkAbort();
    return findBoundaryFeature(
      {
        provinces,
        districts: EMPTY_COLLECTION,
        subdistricts: EMPTY_COLLECTION,
      },
      { province }
    );
  }

  return { level: 'country', label: 'ประเทศไทย', feature: null };
}
