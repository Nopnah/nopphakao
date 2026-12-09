import { useMemo } from 'react';
import { Calendar, Filter, Search, X } from 'lucide-react';
import {
  buildDistribution,
  detectLocationColumns,
  formatShortHeader,
  getCascadingLocationOptions,
  type DatasetProfile,
  type FilterState,
} from '../utils/analytics';

interface FilterBarProps {
  allRows: Record<string, string>[];
  filteredCount: number;
  profile: DatasetProfile;
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
}

export function FilterBar({
  allRows,
  filteredCount,
  profile,
  filters,
  onFiltersChange,
}: FilterBarProps) {
  const locationCols = useMemo(
    () => detectLocationColumns(profile.activeHeaders, allRows),
    [profile.activeHeaders, allRows]
  );

  const selectedProvince = locationCols.provinceCol
    ? filters.columnFilters[locationCols.provinceCol] || '__ALL__'
    : '__ALL__';
  const selectedDistrict = locationCols.districtCol
    ? filters.columnFilters[locationCols.districtCol] || '__ALL__'
    : '__ALL__';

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

  const locationColSet = useMemo(
    () =>
      new Set(
        [
          locationCols.provinceCol,
          locationCols.districtCol,
          locationCols.subdistrictCol,
        ].filter((c): c is string => Boolean(c))
      ),
    [locationCols]
  );

  // Prioritize crop column (ชนิดพืชใหม่ / ชนิดพืชเดิม / ประเภทการปลูกพืช) as the primary crop dropdown
  const cropColumn = useMemo(() => {
    const candidates = [...profile.categoricalColumns, ...profile.multiSelectColumns].filter(
      (col) => !locationColSet.has(col)
    );
    const cropPatterns = [
      /ชนิดพืชใหม่/i,
      /ชนิดพืชเดิม/i,
      /ประเภทการปลูกพืช/i,
      /ชนิดพืช/i,
    ];
    for (const pat of cropPatterns) {
      const match = candidates.find((col) => pat.test(col));
      if (match) return match;
    }
    return candidates[0] ?? null;
  }, [profile.categoricalColumns, profile.multiSelectColumns, locationColSet]);

  const cropOptions = useMemo(() => {
    if (!cropColumn) return [];
    const isMulti = profile.multiSelectColumns.includes(cropColumn);
    return buildDistribution(allRows, cropColumn, isMulti, 40).map((d) => d.name);
  }, [allRows, cropColumn, profile.multiSelectColumns]);

  const hasActiveFilters =
    filters.searchQuery.trim() !== '' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    Object.values(filters.columnFilters).some((v) => v && v !== '__ALL__');

  const clearAll = () => {
    onFiltersChange({
      searchQuery: '',
      dateFrom: '',
      dateTo: '',
      columnFilters: {},
    });
  };

  const handleProvinceChange = (nextVal: string) => {
    if (!locationCols.provinceCol) return;
    const nextFilters = { ...filters.columnFilters };
    if (!nextVal || nextVal === '__ALL__') {
      delete nextFilters[locationCols.provinceCol];
    } else {
      nextFilters[locationCols.provinceCol] = nextVal;
    }
    if (locationCols.districtCol) delete nextFilters[locationCols.districtCol];
    if (locationCols.subdistrictCol) delete nextFilters[locationCols.subdistrictCol];
    onFiltersChange({ ...filters, columnFilters: nextFilters });
  };

  const handleDistrictChange = (nextVal: string) => {
    if (!locationCols.districtCol) return;
    const nextFilters = { ...filters.columnFilters };
    if (!nextVal || nextVal === '__ALL__') {
      delete nextFilters[locationCols.districtCol];
    } else {
      nextFilters[locationCols.districtCol] = nextVal;
    }
    if (locationCols.subdistrictCol) delete nextFilters[locationCols.subdistrictCol];
    onFiltersChange({ ...filters, columnFilters: nextFilters });
  };

  const handleSubdistrictChange = (nextVal: string) => {
    if (!locationCols.subdistrictCol) return;
    const nextFilters = { ...filters.columnFilters };
    if (!nextVal || nextVal === '__ALL__') {
      delete nextFilters[locationCols.subdistrictCol];
    } else {
      nextFilters[locationCols.subdistrictCol] = nextVal;
    }
    onFiltersChange({ ...filters, columnFilters: nextFilters });
  };

  const handleCropChange = (nextVal: string) => {
    if (!cropColumn) return;
    const nextFilters = { ...filters.columnFilters };
    if (!nextVal || nextVal === '__ALL__') {
      delete nextFilters[cropColumn];
    } else {
      nextFilters[cropColumn] = nextVal;
    }
    onFiltersChange({ ...filters, columnFilters: nextFilters });
  };

  const hasDropdownRow = Boolean(
    locationCols.provinceCol ||
      locationCols.districtCol ||
      locationCols.subdistrictCol ||
      cropColumn
  );

  return (
    <section
      aria-label="ค้นหาและกรองข้อมูล"
      data-testid="filter-bar"
      className="rounded-2xl border border-[#E2EAE5] bg-white p-4 sm:px-5 sm:py-4 shadow-[0_1px_3px_rgba(18,78,42,0.05)] space-y-3 print:hidden"
    >
      {/* Top Row: Cascading Area (จังหวัด -> อำเภอ -> ตำบล) + ชนิดพืช */}
      {hasDropdownRow && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {locationCols.provinceCol && (
            <div>
              <label
                htmlFor="filter-province"
                className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#2E4A3A]"
              >
                <Filter className="h-3 w-3 text-[#2D7A31]" aria-hidden="true" />
                <span>{formatShortHeader(locationCols.provinceCol)}</span>
              </label>
              <select
                id="filter-province"
                value={selectedProvince}
                onChange={(e) => handleProvinceChange(e.target.value)}
                className="w-full rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-3 py-2 text-xs font-medium text-[#17281E] focus:border-[#1B6035] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B6035]/15 cursor-pointer"
              >
                <option value="__ALL__">
                  ทุกจังหวัด ({locationOptions.provinces.length})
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
                htmlFor="filter-district"
                className="mb-1 block text-xs font-semibold text-[#2E4A3A]"
              >
                {formatShortHeader(locationCols.districtCol)}
              </label>
              <select
                id="filter-district"
                value={selectedDistrict}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-3 py-2 text-xs font-medium text-[#17281E] focus:border-[#1B6035] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B6035]/15 cursor-pointer"
              >
                <option value="__ALL__">
                  ทุกอำเภอ ({locationOptions.districts.length})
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
                htmlFor="filter-subdistrict"
                className="mb-1 block text-xs font-semibold text-[#2E4A3A]"
              >
                {formatShortHeader(locationCols.subdistrictCol)}
              </label>
              <select
                id="filter-subdistrict"
                value={filters.columnFilters[locationCols.subdistrictCol] || '__ALL__'}
                onChange={(e) => handleSubdistrictChange(e.target.value)}
                className="w-full rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-3 py-2 text-xs font-medium text-[#17281E] focus:border-[#1B6035] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B6035]/15 cursor-pointer"
              >
                <option value="__ALL__">
                  ทุกตำบล ({locationOptions.subdistricts.length})
                </option>
                {locationOptions.subdistricts.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          )}

          {cropColumn && (
            <div>
              <label
                htmlFor="filter-crop"
                className="mb-1 block text-xs font-semibold text-[#2E4A3A] truncate"
                title={cropColumn}
              >
                ชนิดพืช ({formatShortHeader(cropColumn)})
              </label>
              <select
                id="filter-crop"
                value={filters.columnFilters[cropColumn] || '__ALL__'}
                onChange={(e) => handleCropChange(e.target.value)}
                className="w-full rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-3 py-2 text-xs font-medium text-[#17281E] focus:border-[#1B6035] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B6035]/15 cursor-pointer"
              >
                <option value="__ALL__">ทุกชนิดพืช ({cropOptions.length})</option>
                {cropOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Second Row: Search Input + Date Range + Clear Filters */}
      <div
        className={`grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end ${
          hasDropdownRow ? 'border-t border-[#EDF3EF] pt-3' : ''
        }`}
      >
        <div className={profile.timestampColumn ? 'md:col-span-6' : 'md:col-span-10'}>
          <label
            htmlFor="dashboard-search"
            className="mb-1 block text-xs font-semibold text-[#2E4A3A]"
          >
            ค้นหาข้อมูล
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F8878]"
              aria-hidden="true"
            />
            <input
              id="dashboard-search"
              type="search"
              value={filters.searchQuery}
              onChange={(e) =>
                onFiltersChange({ ...filters, searchQuery: e.target.value })
              }
              placeholder="ค้นหาจังหวัด อำเภอ ตำบล ชื่อเกษตรกร หรือชนิดพืช..."
              className="w-full rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] py-2 pl-9 pr-3 text-xs sm:text-sm text-[#17281E] placeholder:text-[#869B8E] focus:border-[#1B6035] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B6035]/15"
            />
          </div>
        </div>

        {profile.timestampColumn && (
          <div className="md:col-span-4 grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="filter-date-from"
                className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#2E4A3A]"
              >
                <Calendar className="h-3.5 w-3.5 text-[#2D7A31]" aria-hidden="true" />
                <span>ตั้งแต่วันที่</span>
              </label>
              <input
                id="filter-date-from"
                type="date"
                value={filters.dateFrom}
                onChange={(e) =>
                  onFiltersChange({ ...filters, dateFrom: e.target.value })
                }
                className="w-full rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-2.5 py-2 text-xs text-[#17281E] focus:border-[#1B6035] focus:bg-white focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="filter-date-to"
                className="mb-1 block text-xs font-semibold text-[#2E4A3A]"
              >
                ถึงวันที่
              </label>
              <input
                id="filter-date-to"
                type="date"
                value={filters.dateTo}
                onChange={(e) =>
                  onFiltersChange({ ...filters, dateTo: e.target.value })
                }
                className="w-full rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-2.5 py-2 text-xs text-[#17281E] focus:border-[#1B6035] focus:bg-white focus:outline-none tabular-nums"
              />
            </div>
          </div>
        )}

        <div className="md:col-span-2 flex md:justify-end">
          <button
            type="button"
            onClick={clearAll}
            disabled={!hasActiveFilters}
            className={`inline-flex min-h-[38px] w-full md:w-auto items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              hasActiveFilters
                ? 'border-[#E8C5C1] bg-[#FDF2F1] text-[#A4322A] hover:bg-[#FCE6E4] cursor-pointer'
                : 'border-[#E2EAE5] bg-[#F6F9F7] text-[#94A79B] cursor-not-allowed'
            }`}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ล้างตัวกรอง</span>
          </button>
        </div>
      </div>

      {/* Active Filter Summary */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF3EF] pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 text-[#516B5B] tabular-nums">
            <span>
              แสดงผล{' '}
              <strong className="font-bold text-[#124E2A]">
                {filteredCount.toLocaleString('th-TH')}
              </strong>{' '}
              จาก {allRows.length.toLocaleString('th-TH')} รายการ
            </span>
            {Object.entries(filters.columnFilters)
              .filter(([, val]) => val && val !== '__ALL__')
              .map(([col, val]) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => {
                    if (col === locationCols.provinceCol) {
                      handleProvinceChange('__ALL__');
                    } else if (col === locationCols.districtCol) {
                      handleDistrictChange('__ALL__');
                    } else {
                      const next = { ...filters.columnFilters };
                      delete next[col];
                      onFiltersChange({ ...filters, columnFilters: next });
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4E4D8] bg-[#EFF7F1] px-2 py-0.5 font-medium text-[#165730] hover:bg-[#E1F0E5] cursor-pointer"
                >
                  <span>
                    {formatShortHeader(col)}: {val}
                  </span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              ))}
          </div>
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1 font-semibold text-[#A4322A] hover:underline cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ล้างตัวกรองทั้งหมด</span>
          </button>
        </div>
      )}
    </section>
  );
}
