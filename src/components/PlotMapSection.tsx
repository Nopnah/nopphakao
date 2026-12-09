import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Filter,
  ImageIcon,
  Layers,
  MapPin,
  Maximize2,
  RotateCcw,
  Sprout,
  X,
} from 'lucide-react';
import {
  detectLocationColumns,
  formatShortHeader,
  getCascadingLocationOptions,
  getRowFingerprint,
} from '../utils/analytics';
import {
  extractPlotFeatures,
  type PlotGeoFeature,
  type UtmZoneSelection,
} from '../utils/geo';
import type { BoundaryLookupResult } from '../utils/thailandBoundaryMatch';

const EMPTY_FINGERPRINT_SET: ReadonlySet<string> = new Set();

interface PlotMapSectionProps {
  headers: string[];
  allRows: Record<string, string>[];
  filteredRows: Record<string, string>[];
  columnFilters: Record<string, string>;
  highlightedFingerprints?: ReadonlySet<string>;
  latestFocusRequest?: { fingerprint: string; nonce: number } | null;
  onUpdateColumnFilters: (next: Record<string, string>) => void;
  onSelectPlotRow: (row: Record<string, string>) => void;
}

export function PlotMapSection({
  headers,
  allRows,
  filteredRows,
  columnFilters,
  highlightedFingerprints = EMPTY_FINGERPRINT_SET,
  latestFocusRequest = null,
  onUpdateColumnFilters,
  onSelectPlotRow,
}: PlotMapSectionProps) {
  const [utmZone, setUtmZone] = useState<UtmZoneSelection>('auto');
  const [basemap, setBasemap] = useState<'osm' | 'satellite'>('osm');
  const [showPolygons, setShowPolygons] = useState(true);
  const [boundaryPanelOpen, setBoundaryPanelOpen] = useState(false);
  const [boundaryLoading, setBoundaryLoading] = useState(false);
  const [selectedRowIndex, setSelectedRowIndex] = useState<number | null>(null);
  const [boundaryInfo, setBoundaryInfo] = useState<{
    level: string;
    label: string;
  }>({ level: 'country', label: 'ประเทศไทย' });

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);
  const satLayerRef = useRef<L.TileLayer | null>(null);
  const boundaryLayerRef = useRef<L.LayerGroup | null>(null);
  const boundaryBoundsRef = useRef<L.LatLngBounds | null>(null);
  const featureLayerRef = useRef<L.LayerGroup | null>(null);
  const cornerLayerRef = useRef<L.LayerGroup | null>(null);
  const hasActiveBoundaryRef = useRef(false);
  const lastHandledFocusNonceRef = useRef<number>(0);
  const prevBoundaryKeyRef = useRef<string | null>(null);

  const locationCols = useMemo(
    () => detectLocationColumns(headers, allRows),
    [headers, allRows]
  );

  const selectedProvince = locationCols.provinceCol
    ? columnFilters[locationCols.provinceCol] || '__ALL__'
    : '__ALL__';
  const selectedDistrict = locationCols.districtCol
    ? columnFilters[locationCols.districtCol] || '__ALL__'
    : '__ALL__';
  const selectedSubdistrict = locationCols.subdistrictCol
    ? columnFilters[locationCols.subdistrictCol] || '__ALL__'
    : '__ALL__';

  const activeProvince = selectedProvince !== '__ALL__' ? selectedProvince : '';
  const activeDistrict = selectedDistrict !== '__ALL__' ? selectedDistrict : '';
  const activeSubdistrict = selectedSubdistrict !== '__ALL__' ? selectedSubdistrict : '';

  const hasBoundarySelection = Boolean(
    activeProvince || activeDistrict || activeSubdistrict
  );
  hasActiveBoundaryRef.current = hasBoundarySelection;

  const locationOptions = useMemo(
    () =>
      getCascadingLocationOptions(
        allRows,
        locationCols,
        selectedProvince,
        selectedDistrict
      ),
    [allRows, locationCols, selectedProvince, selectedDistrict]
  );

  const currentBoundaryButtonLabel = useMemo(() => {
    const parts: string[] = [];
    if (activeSubdistrict) parts.push(`ต.${activeSubdistrict.replace(/^ต\.\s*|^ตำบล\s*/g, '')}`);
    if (activeDistrict) parts.push(`อ.${activeDistrict.replace(/^อ\.\s*|^อำเภอ\s*/g, '')}`);
    if (activeProvince) parts.push(`จ.${activeProvince.replace(/^จ\.\s*|^จังหวัด\s*/g, '')}`);
    return parts.length > 0 ? parts.join(' · ') : 'ประเทศไทย';
  }, [activeProvince, activeDistrict, activeSubdistrict]);

  const { schema, features } = useMemo(
    () => extractPlotFeatures(headers, filteredRows, utmZone),
    [headers, filteredRows, utmZone]
  );

  const selectedFeature = useMemo(
    () =>
      selectedRowIndex !== null
        ? features.find((f) => f.rowIndex === selectedRowIndex) ?? null
        : null,
    [features, selectedRowIndex]
  );

  // Clear selection if row is filtered out
  useEffect(() => {
    if (selectedRowIndex !== null && !selectedFeature) {
      setSelectedRowIndex(null);
    }
  }, [selectedRowIndex, selectedFeature]);

  const hasMultiPointPolygons = features.some((f) => f.polygonPoints.length >= 3);

  const fitAllBounds = useCallback((targetFeatures: PlotGeoFeature[]) => {
    const map = mapInstanceRef.current;
    if (!map || targetFeatures.length === 0) return;

    const bounds = L.latLngBounds([]);
    for (const feat of targetFeatures) {
      for (const pt of feat.polygonPoints) {
        bounds.extend([pt.lat, pt.lng]);
      }
    }
    if (bounds.isValid()) {
      map.flyToBounds(bounds, { padding: [36, 36], maxZoom: 16, duration: 0.65 });
    }
  }, []);

  const zoomBackToArea = useCallback(() => {
    setSelectedRowIndex(null);
    const map = mapInstanceRef.current;
    if (!map) return;

    if (hasActiveBoundaryRef.current && boundaryBoundsRef.current?.isValid()) {
      map.flyToBounds(boundaryBoundsRef.current, {
        padding: [36, 36],
        maxZoom: 15,
        duration: 0.65,
      });
    } else {
      fitAllBounds(features);
    }
  }, [features, fitAllBounds]);

  const selectAndZoomPlot = useCallback((feat: PlotGeoFeature) => {
    setSelectedRowIndex(feat.rowIndex);
    setBoundaryPanelOpen(false);

    const map = mapInstanceRef.current;
    if (!map) return;

    const uniqueCoordKeys = new Set(
      feat.polygonPoints.map((p) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`)
    );

    if (uniqueCoordKeys.size <= 1) {
      map.flyTo([feat.primaryPoint.lat, feat.primaryPoint.lng], 17, {
        duration: 0.75,
      });
      return;
    }

    const bounds = L.latLngBounds(
      feat.polygonPoints.map((p) => [p.lat, p.lng] as [number, number])
    );
    if (bounds.isValid()) {
      const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
      map.flyToBounds(bounds, {
        maxZoom: 18,
        paddingTopLeft: [48, 60],
        paddingBottomRight: [isDesktop ? 400 : 48, 48],
        duration: 0.75,
      });
    }
  }, []);

  const handleProvinceChange = (nextVal: string) => {
    if (!locationCols.provinceCol) return;
    const next = { ...columnFilters };
    if (!nextVal || nextVal === '__ALL__') {
      delete next[locationCols.provinceCol];
    } else {
      next[locationCols.provinceCol] = nextVal;
    }
    if (locationCols.districtCol) delete next[locationCols.districtCol];
    if (locationCols.subdistrictCol) delete next[locationCols.subdistrictCol];
    onUpdateColumnFilters(next);
  };

  const handleDistrictChange = (nextVal: string) => {
    if (!locationCols.districtCol) return;
    const next = { ...columnFilters };
    if (!nextVal || nextVal === '__ALL__') {
      delete next[locationCols.districtCol];
    } else {
      next[locationCols.districtCol] = nextVal;
    }
    if (locationCols.subdistrictCol) delete next[locationCols.subdistrictCol];
    onUpdateColumnFilters(next);
  };

  const handleSubdistrictChange = (nextVal: string) => {
    if (!locationCols.subdistrictCol) return;
    const next = { ...columnFilters };
    if (!nextVal || nextVal === '__ALL__') {
      delete next[locationCols.subdistrictCol];
    } else {
      next[locationCols.subdistrictCol] = nextVal;
    }
    onUpdateColumnFilters(next);
  };

  const handleClearBoundary = () => {
    const next = { ...columnFilters };
    if (locationCols.provinceCol) delete next[locationCols.provinceCol];
    if (locationCols.districtCol) delete next[locationCols.districtCol];
    if (locationCols.subdistrictCol) delete next[locationCols.subdistrictCol];
    onUpdateColumnFilters(next);
  };

  // Initialize Leaflet map once when coordinate schema exists
  useEffect(() => {
    if (schema.pointPairs.length === 0) return;
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [14.74, 101.98],
      zoom: 12,
      scrollWheelZoom: true,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(map);

    // Custom Pane 1: Administrative boundary layer below overlays & completely click-through
    const boundaryPane = map.createPane('boundaryPane');
    boundaryPane.style.zIndex = '350';
    boundaryPane.style.pointerEvents = 'none';

    // Custom Pane 2: Agricultural plots & markers always on top and clickable
    const plotPane = map.createPane('plotPane');
    plotPane.style.zIndex = '650';

    // Ensure tooltips sit cleanly above plotPane
    const tooltipPane = map.getPane('tooltipPane');
    if (tooltipPane) {
      tooltipPane.style.zIndex = '680';
    }

    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    const satLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 19,
      }
    );

    osmLayer.addTo(map);
    const boundaryGroup = L.layerGroup().addTo(map);
    const featureGroup = L.layerGroup().addTo(map);
    const cornerGroup = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    osmLayerRef.current = osmLayer;
    satLayerRef.current = satLayer;
    boundaryLayerRef.current = boundaryGroup;
    featureLayerRef.current = featureGroup;
    cornerLayerRef.current = cornerGroup;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      osmLayerRef.current = null;
      satLayerRef.current = null;
      boundaryLayerRef.current = null;
      boundaryBoundsRef.current = null;
      featureLayerRef.current = null;
      cornerLayerRef.current = null;
    };
  }, [schema.pointPairs.length]);

  // Switch tile basemap
  useEffect(() => {
    const map = mapInstanceRef.current;
    const osm = osmLayerRef.current;
    const sat = satLayerRef.current;
    if (!map || !osm || !sat) return;

    if (basemap === 'satellite') {
      if (map.hasLayer(osm)) map.removeLayer(osm);
      if (!map.hasLayer(sat)) sat.addTo(map);
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (!map.hasLayer(osm)) osm.addTo(map);
    }
  }, [basemap]);

  // Fetch & render Thailand Administrative Boundary GeoJSON outline + Fit Bounds
  useEffect(() => {
    const map = mapInstanceRef.current;
    const bGroup = boundaryLayerRef.current;
    if (!map || !bGroup) return;

    const controller = new AbortController();
    const boundaryKey = `${activeProvince}|${activeDistrict}|${activeSubdistrict}`;
    const boundaryActuallyChanged =
      prevBoundaryKeyRef.current !== null && prevBoundaryKeyRef.current !== boundaryKey;
    prevBoundaryKeyRef.current = boundaryKey;

    // Clear stale plot selection only when administrative boundary filter changes after mount
    if (boundaryActuallyChanged) {
      setSelectedRowIndex(null);
    }

    if (!activeProvince && !activeDistrict && !activeSubdistrict) {
      bGroup.clearLayers();
      boundaryBoundsRef.current = null;
      setBoundaryInfo({ level: 'country', label: 'ประเทศไทย' });
      const hasPendingFocus =
        latestFocusRequest &&
        latestFocusRequest.nonce !== lastHandledFocusNonceRef.current;
      if (!hasPendingFocus) {
        fitAllBounds(features);
      }
      return () => controller.abort();
    }

    const params = new URLSearchParams();
    if (activeProvince) params.set('province', activeProvince);
    if (activeDistrict) params.set('district', activeDistrict);
    if (activeSubdistrict) params.set('subdistrict', activeSubdistrict);

    setBoundaryLoading(true);
    fetch(`/api/thailand-boundary?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<BoundaryLookupResult>) : null))
      .then((result) => {
        if (!result || !mapInstanceRef.current || !boundaryLayerRef.current) return;
        boundaryLayerRef.current.clearLayers();
        setBoundaryInfo({ level: result.level, label: result.label });

        if (result.feature) {
          const geoLayer = L.geoJSON(result.feature as GeoJSON.GeoJsonObject, {
            pane: 'boundaryPane',
            interactive: false,
            style: {
              color: '#2563EB',
              weight: 2.5,
              dashArray: '6 4',
              fillColor: '#3B82F6',
              fillOpacity: 0.08,
              interactive: false,
            },
          });
          geoLayer.addTo(boundaryLayerRef.current);
          geoLayer.bringToBack();

          // Keep all plot layers strictly above boundary layers
          featureLayerRef.current?.eachLayer((layer) => {
            if ('bringToFront' in layer && typeof (layer as L.Path).bringToFront === 'function') {
              (layer as L.Path).bringToFront();
            }
          });

          const bounds = geoLayer.getBounds();
          if (bounds.isValid()) {
            boundaryBoundsRef.current = bounds;
            mapInstanceRef.current.fitBounds(bounds, {
              padding: [36, 36],
              maxZoom: 15,
            });
          }
        } else {
          boundaryBoundsRef.current = null;
          fitAllBounds(features);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setBoundaryLoading(false);
        }
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProvince, activeDistrict, activeSubdistrict, schema.pointPairs.length]);

  // Render markers, polygons, highlight, and corner markers on top-level plotPane
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = featureLayerRef.current;
    const cornerGroup = cornerLayerRef.current;
    if (!map || !group || !cornerGroup) return;

    group.clearLayers();
    cornerGroup.clearLayers();

    if (features.length === 0) return;

    const pulseRings: L.CircleMarker[] = [];
    const polygonsToFront: L.Polygon[] = [];
    const markersToFront: L.CircleMarker[] = [];

    features.forEach((feat) => {
      const isSelected = feat.rowIndex === selectedRowIndex;
      const isLatest = highlightedFingerprints.has(
        getRowFingerprint(feat.rawRow, headers)
      );

      if (showPolygons && feat.polygonPoints.length >= 3) {
        const latLngs = feat.polygonPoints.map(
          (p) => [p.lat, p.lng] as [number, number]
        );
        const polygon = L.polygon(
          latLngs,
          isSelected
            ? {
                pane: 'plotPane',
                interactive: true,
                className: 'cursor-pointer',
                color: '#FACC15',
                weight: 3.5,
                fillColor: '#FEF08A',
                fillOpacity: 0.36,
              }
            : isLatest
              ? {
                  pane: 'plotPane',
                  interactive: true,
                  className: 'cursor-pointer',
                  color: '#D97706',
                  weight: 3,
                  fillColor: '#10B981',
                  fillOpacity: 0.32,
                }
              : {
                  pane: 'plotPane',
                  interactive: true,
                  className: 'cursor-pointer',
                  color: '#15803D',
                  weight: 2,
                  fillColor: '#16A34A',
                  fillOpacity: 0.24,
                }
        );
        polygon.bindTooltip(
          `${isLatest ? '★ ใหม่ · ' : ''}${feat.farmerName} · คลิกเพื่อซูมดูแปลง`,
          { sticky: true }
        );
        polygon.on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          selectAndZoomPlot(feat);
        });
        polygon.addTo(group);
        polygonsToFront.push(polygon);
      }

      const markerLatLng: [number, number] =
        showPolygons && feat.polygonPoints.length >= 3
          ? [feat.centroid.lat, feat.centroid.lng]
          : [feat.primaryPoint.lat, feat.primaryPoint.lng];

      if (isLatest) {
        const pulseRing = L.circleMarker(markerLatLng, {
          pane: 'plotPane',
          interactive: false,
          className: 'latest-plot-pulse-ring',
          radius: isSelected ? 20 : 17,
          color: '#EAB308',
          weight: 3,
          fillColor: '#10B981',
          fillOpacity: 0.28,
        });
        pulseRing.addTo(group);
        pulseRings.push(pulseRing);
      }

      const marker = L.circleMarker(markerLatLng, {
        pane: 'plotPane',
        interactive: true,
        className: 'cursor-pointer',
        radius: isSelected ? 10.5 : isLatest ? 10 : 8.5,
        color: isLatest ? '#FEF08A' : '#FFFFFF',
        weight: isSelected || isLatest ? 3 : 2,
        fillColor: isSelected
          ? '#D97706'
          : isLatest
            ? '#059669'
            : feat.zoneUsed === '48'
              ? '#0284C7'
              : '#15803D',
        fillOpacity: 0.98,
      });

      marker.bindTooltip(
        `${isLatest ? 'ใหม่ · ' : ''}${feat.farmerName} (${feat.oldCrop})`,
        {
          direction: 'top',
          offset: [0, -8],
        }
      );
      marker.on('click', (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        selectAndZoomPlot(feat);
      });
      marker.addTo(group);
      markersToFront.push(marker);
    });

    // Ensure polygons & pulsing rings sit above boundary layers and markers always sit on top
    polygonsToFront.forEach((p) => p.bringToFront());
    pulseRings.forEach((r) => r.bringToFront());
    markersToFront.forEach((m) => m.bringToFront());

    // Keep boundary layers strictly at the back
    boundaryLayerRef.current?.eachLayer((layer) => {
      if ('bringToBack' in layer && typeof (layer as L.GeoJSON).bringToBack === 'function') {
        (layer as L.GeoJSON).bringToBack();
      }
    });

    // Draw numbered corner pins (จุดที่ 1, 2, 3, 4...) for the selected plot
    if (selectedFeature) {
      const orderedByIndex = [...selectedFeature.polygonPoints].sort(
        (a, b) => a.pointIndex - b.pointIndex
      );
      orderedByIndex.forEach((pt) => {
        const cornerDot = L.circleMarker([pt.lat, pt.lng], {
          pane: 'plotPane',
          interactive: false,
          radius: 5.5,
          color: '#FFFFFF',
          weight: 2,
          fillColor: '#EA580C',
          fillOpacity: 1,
        });
        cornerDot.bindTooltip(`จุดที่ ${pt.pointIndex}`, {
          permanent: true,
          direction: 'top',
          offset: [0, -6],
        });
        cornerDot.addTo(cornerGroup);
        cornerDot.bringToFront();
      });
    }
  }, [
    features,
    headers,
    highlightedFingerprints,
    showPolygons,
    selectedRowIndex,
    selectedFeature,
    selectAndZoomPlot,
  ]);

  // Handle "ดูรายการล่าสุด" focus request: immediately zoom to the latest plot and open its detail card
  useEffect(() => {
    if (!latestFocusRequest) return;
    if (latestFocusRequest.nonce === lastHandledFocusNonceRef.current) return;
    if (features.length === 0 || !mapInstanceRef.current) return;

    const target =
      features.find(
        (f) => getRowFingerprint(f.rawRow, headers) === latestFocusRequest.fingerprint
      ) ?? features[features.length - 1];

    if (!target) return;

    const timer = window.setTimeout(() => {
      if (!mapInstanceRef.current) return;
      lastHandledFocusNonceRef.current = latestFocusRequest.nonce;
      mapInstanceRef.current.invalidateSize();
      selectAndZoomPlot(target);
    }, 140);

    return () => window.clearTimeout(timer);
  }, [latestFocusRequest, features, headers, selectAndZoomPlot]);

  // Fit bounds when features change and no plot/boundary/latest-focus is specifically selected
  useEffect(() => {
    const hasPendingFocus =
      latestFocusRequest &&
      latestFocusRequest.nonce !== lastHandledFocusNonceRef.current;
    if (
      selectedRowIndex === null &&
      !hasActiveBoundaryRef.current &&
      !hasPendingFocus &&
      features.length > 0
    ) {
      fitAllBounds(features);
    }
  }, [features, selectedRowIndex, latestFocusRequest, fitAllBounds]);

  if (schema.pointPairs.length === 0) {
    return null;
  }

  const hasLocationHierarchy = Boolean(
    locationCols.provinceCol || locationCols.districtCol || locationCols.subdistrictCol
  );

  const orderedSelectedCorners = selectedFeature
    ? [...selectedFeature.polygonPoints].sort((a, b) => a.pointIndex - b.pointIndex)
    : [];

  return (
    <section
      id="map"
      aria-label="แผนที่แสดงพิกัดแปลงเกษตร"
      className="rounded-2xl border border-[#E2EAE5] bg-white shadow-[0_1px_3px_rgba(18,78,42,0.05)] overflow-hidden"
    >
      <div className="flex flex-col gap-3 border-b border-[#E2EAE5] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#14301F]">
              แผนที่พิกัดแปลงเกษตรรายแปลง (UTM)
            </h2>
            <p className="mt-0.5 text-xs text-[#5E7668] tabular-nums">
              ปักหมุด {features.length.toLocaleString('th-TH')} แปลง · ตรวจพบพิกัด{' '}
              {schema.pointPairs.length} จุด/แปลง · ขอบเขต:{' '}
              <strong className="font-semibold text-[#1B6035]">
                {boundaryInfo.label}
              </strong>{' '}
              · คลิกหมุดหรือแปลงเพื่อซูมขยายดูรายละเอียด
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* UTM Zone Selector */}
          <div className="flex items-center gap-1.5 rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-3 py-1.5">
            <label
              htmlFor="utm-zone-select"
              className="text-xs font-medium text-[#516B5B] whitespace-nowrap"
            >
              ระบบพิกัด UTM
            </label>
            <select
              id="utm-zone-select"
              value={utmZone}
              onChange={(e) => setUtmZone(e.target.value as UtmZoneSelection)}
              className="bg-transparent text-xs font-semibold text-[#14301F] focus:outline-none cursor-pointer"
            >
              <option value="auto">อัตโนมัติ (ตามข้อมูล / 47N)</option>
              <option value="47">Zone 47N (เหนือ/กลาง/ใต้/ตะวันตก)</option>
              <option value="48">Zone 48N (อีสาน/ตะวันออก)</option>
            </select>
          </div>

          {/* Polygon toggle */}
          {hasMultiPointPolygons && (
            <button
              type="button"
              onClick={() => setShowPolygons((prev) => !prev)}
              aria-pressed={showPolygons}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showPolygons
                  ? 'border-[#B9DEC3] bg-[#EAF4EC] text-[#124E2A]'
                  : 'border-[#D4E0D8] bg-white text-[#516B5B] hover:bg-[#F4F7F5]'
              }`}
            >
              {showPolygons ? 'แสดงขอบเขตแปลง (Polygon)' : 'แสดงเฉพาะหมุด'}
            </button>
          )}

          {/* Fit bounds button */}
          <button
            type="button"
            onClick={zoomBackToArea}
            disabled={features.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#17281E] hover:bg-[#F4F7F5] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{selectedFeature ? 'ซูมกลับไปดูทั้งพื้นที่' : 'ซูมดูทุกแปลง'}</span>
          </button>
        </div>
      </div>

      <div className="relative">
        {/* Map Canvas */}
        <div className="relative">
          <div
            ref={mapContainerRef}
            data-testid="plot-map-canvas"
            className="h-[540px] lg:h-[640px] w-full bg-[#EAF0EC] z-0"
          />

          {/* Floating Top-Right Satellite / Street Layer Switcher */}
          <div
            role="group"
            aria-label="เลือกพื้นหลังแผนที่"
            className="absolute right-3 top-3 z-[400] inline-flex items-center gap-1 rounded-xl border border-[#D4E0D8] bg-white/95 p-1 text-xs shadow-md backdrop-blur-sm"
          >
            <Layers className="ml-1.5 h-3.5 w-3.5 text-[#516B5B] hidden sm:block" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setBasemap('osm')}
              aria-pressed={basemap === 'osm'}
              className={`rounded-lg px-2.5 py-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                basemap === 'osm'
                  ? 'bg-[#124E2A] text-white shadow-2xs'
                  : 'text-[#395343] hover:bg-[#EFF5F1]'
              }`}
            >
              แผนที่ถนน
            </button>
            <button
              type="button"
              onClick={() => setBasemap('satellite')}
              aria-pressed={basemap === 'satellite'}
              className={`rounded-lg px-2.5 py-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                basemap === 'satellite'
                  ? 'bg-[#1B6035] text-white shadow-2xs'
                  : 'text-[#395343] hover:bg-[#EFF5F1]'
              }`}
            >
              ภาพถ่ายดาวเทียม
            </button>
          </div>

          {/* Floating Left Boundary Filter Trigger & Panel */}
          {hasLocationHierarchy && (
            <div className="absolute left-3 top-3 z-[400] flex flex-col items-start gap-2 max-w-[calc(100%-210px)] sm:max-w-[calc(100%-24px)]">
              <button
                type="button"
                onClick={() => setBoundaryPanelOpen((prev) => !prev)}
                aria-expanded={boundaryPanelOpen}
                aria-label="กำหนดขอบเขตพื้นที่บนแผนที่"
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-md transition-colors cursor-pointer whitespace-nowrap max-w-full ${
                  hasBoundarySelection
                    ? 'border-[#124E2A] bg-[#1B6035] text-white hover:bg-[#124E2A]'
                    : 'border-[#D4E0D8] bg-white/95 text-[#17281E] hover:bg-white'
                }`}
              >
                <Filter className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{currentBoundaryButtonLabel}</span>
                {boundaryLoading && (
                  <span className="text-[11px] opacity-80">(กำลังโหลด...)</span>
                )}
                {boundaryPanelOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>

              {boundaryPanelOpen && (
                <div
                  role="region"
                  aria-label="กำหนดขอบเขตพื้นที่"
                  className="w-72 sm:w-80 rounded-xl border border-slate-200 bg-white/95 backdrop-blur-sm p-4 shadow-xl space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      กำหนดขอบเขตพื้นที่
                    </h3>
                    <button
                      type="button"
                      onClick={() => setBoundaryPanelOpen(false)}
                      aria-label="ปิดแผงกำหนดขอบเขตพื้นที่"
                      className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {locationCols.provinceCol && (
                      <div>
                        <label
                          htmlFor="map-filter-province"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          เลือก{formatShortHeader(locationCols.provinceCol)}
                        </label>
                        <select
                          id="map-filter-province"
                          value={selectedProvince}
                          onChange={(e) => handleProvinceChange(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none cursor-pointer"
                        >
                          <option value="__ALL__">
                            ทั้งหมด ({locationOptions.provinces.length})
                          </option>
                          {locationOptions.provinces.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {locationCols.districtCol && (
                      <div>
                        <label
                          htmlFor="map-filter-district"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          เลือก{formatShortHeader(locationCols.districtCol)}
                        </label>
                        <select
                          id="map-filter-district"
                          value={selectedDistrict}
                          onChange={(e) => handleDistrictChange(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none cursor-pointer"
                        >
                          <option value="__ALL__">
                            ทั้งหมด ({locationOptions.districts.length})
                          </option>
                          {locationOptions.districts.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {locationCols.subdistrictCol && (
                      <div>
                        <label
                          htmlFor="map-filter-subdistrict"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          เลือก{formatShortHeader(locationCols.subdistrictCol)}
                        </label>
                        <select
                          id="map-filter-subdistrict"
                          value={selectedSubdistrict}
                          onChange={(e) => handleSubdistrictChange(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none cursor-pointer"
                        >
                          <option value="__ALL__">
                            ทั้งหมด ({locationOptions.subdistricts.length})
                          </option>
                          {locationOptions.subdistricts.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      onClick={handleClearBoundary}
                      disabled={!hasBoundarySelection}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        hasBoundarySelection
                          ? 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 cursor-pointer'
                          : 'border-slate-200 bg-slate-50/60 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>ล้างขอบเขตกลับเป็นทั้งหมด</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {features.length === 0 && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-50/90 text-sm text-slate-500">
              ไม่พบพิกัด UTM X, Y ที่ถูกต้องในชุดข้อมูลที่กรองอยู่
            </div>
          )}
        </div>

        {/* Selected Plot Detail Card (Dock-right on Desktop, Stacked below map on Mobile) */}
        {selectedFeature && (
          <aside
            data-testid="plot-detail-card"
            aria-label="รายละเอียดแปลงเกษตรที่เลือก"
            className="w-full border-t border-slate-200 bg-white md:border-t-0 md:absolute md:right-3 md:top-14 md:bottom-3 md:z-[400] md:w-[370px] md:rounded-xl md:border md:shadow-xl flex flex-col overflow-hidden"
          >
            {/* Card Header */}
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {selectedFeature.farmerName}
                  </h3>
                  <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                    Zone {selectedFeature.zoneUsed}N
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600 truncate">
                  {selectedFeature.locationText}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRowIndex(null)}
                aria-label="ปิดข้อมูลแปลง"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Card Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
              {/* Quick Navigation Buttons */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={zoomBackToArea}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ซูมกลับไปดูทั้งพื้นที่</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPlotRow(selectedFeature.rawRow)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <span>ข้อมูลเต็ม</span>
                </button>
              </div>

              {/* Area & Owner Summary */}
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <div>
                  <div className="text-[11px] text-slate-500">ขนาดพื้นที่</div>
                  <div className="font-bold text-slate-900 tabular-nums">
                    {selectedFeature.areaRai}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">ต้นทุนค่าแรงงานเฉลี่ย</div>
                  <div className="font-bold text-amber-800 tabular-nums">
                    {selectedFeature.laborCost}
                  </div>
                </div>
              </div>

              {/* Crop Transition & Suitability */}
              <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                  <Sprout className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  <span>การปรับเปลี่ยนชนิดพืชและความเหมาะสม</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                    {selectedFeature.oldCrop}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">
                    {selectedFeature.newCrop}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-emerald-200/60 pt-2 text-[11px]">
                  <div>
                    <span className="text-slate-500">ชั้นความเหมาะสม (พืชเดิม):</span>{' '}
                    <strong className="text-slate-800">{selectedFeature.oldSuitability}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">ชั้นความเหมาะสม (พืชใหม่):</span>{' '}
                    <strong className="text-emerald-800">{selectedFeature.newSuitability}</strong>
                  </div>
                </div>
              </div>

              {/* Plot Photos if present */}
              {selectedFeature.images.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <ImageIcon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span>รูปถ่ายแปลง ({selectedFeature.images.length})</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedFeature.images.map((img, i) => (
                      <a
                        key={`${img.originalUrl}-${i}`}
                        href={img.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group relative block overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                      >
                        <img
                          src={img.previewUrl}
                          alt={img.label}
                          loading="lazy"
                          className="h-24 w-full object-cover transition-transform group-hover:scale-105"
                        />
                        <span className="flex items-center justify-between gap-1 bg-white/95 px-2 py-1 text-[10px] font-medium text-slate-700">
                          <span className="truncate">{img.label}</span>
                          <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* UTM Corner Coordinates */}
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-800">
                  พิกัดมุมแปลง (UTM Zone {selectedFeature.zoneUsed}N)
                </div>
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  <table className="w-full text-left text-[11px] tabular-nums">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-2.5 py-1.5 font-medium">จุด</th>
                        <th className="px-2.5 py-1.5 font-medium">X (Easting)</th>
                        <th className="px-2.5 py-1.5 font-medium">Y (Northing)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {orderedSelectedCorners.map((pt) => (
                        <tr key={pt.pointIndex}>
                          <td className="px-2.5 py-1 font-semibold text-orange-700">
                            จุดที่ {pt.pointIndex}
                          </td>
                          <td className="px-2.5 py-1 text-slate-800">
                            {pt.easting.toLocaleString()}
                          </td>
                          <td className="px-2.5 py-1 text-slate-800">
                            {pt.northing.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Card Footer */}
            <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setSelectedRowIndex(null)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                ปิดข้อมูลแปลง
              </button>
            </div>
          </aside>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" aria-hidden="true" />
            <span>แปลงใน Zone 47N</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-600" aria-hidden="true" />
            <span>แปลงใน Zone 48N</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
            <span>แปลงที่เลือก (คลิกเพื่อซูม)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 ring-2 ring-amber-400" aria-hidden="true" />
            <span>รายการล่าสุด / ใหม่</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-3.5 rounded-xs border-2 border-dashed border-blue-600 bg-blue-100" aria-hidden="true" />
            <span>เส้นขอบเขตการปกครอง</span>
          </span>
        </div>
        <span>หากตำแหน่งหมุดคลาดเคลื่อน ลองสลับตัวเลือก Zone 47N / 48N ด้านบน</span>
      </div>
    </section>
  );
}
