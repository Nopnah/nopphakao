import { useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import {
  analyzeSoilSuitability,
  type SoilSuitabilitySegment,
} from '../utils/agriAnalytics';

interface ChartsGridProps {
  headers: string[];
  filteredRows: Record<string, string>[];
  activeColumnFilters: Record<string, string>;
  onToggleFilter: (column: string, value: string) => void;
}

export function ChartsGrid({
  headers,
  filteredRows,
  activeColumnFilters,
  onToggleFilter,
}: ChartsGridProps) {
  const soilAnalysis = useMemo(
    () => analyzeSoilSuitability(headers, filteredRows),
    [headers, filteredRows]
  );

  const [hoveredSoilCode, setHoveredSoilCode] = useState<string | null>(null);

  if (filteredRows.length === 0) {
    return null;
  }

  const hoveredSoilSegment = hoveredSoilCode
    ? soilAnalysis.segments.find((s) => s.code === hoveredSoilCode) ?? null
    : null;

  const activeSoilFilterVal = soilAnalysis.column
    ? activeColumnFilters[soilAnalysis.column]
    : undefined;

  return (
    <section
      id="charts"
      aria-label="กราฟวิเคราะห์ระดับชั้นความเหมาะสมของดินกับพืชเดิม"
    >
      {/* Full-Width Card — ระดับชั้นความเหมาะสมของดินกับพืชเดิม (100% Stacked Pill Bar) */}
      <article
        data-testid="soil-suitability-card"
        className="rounded-2xl border border-[#E2EAE5] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(18,78,42,0.05)]"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-6">
          {/* Left: Soil Icon + Title */}
          <div className="flex items-start gap-3.5 lg:w-72 lg:shrink-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
                ระดับชั้นความเหมาะสมของดินกับพืชเดิม
              </h2>
              <p className="mt-0.5 text-xs text-[#5E7668] tabular-nums">
                วิเคราะห์จาก {soilAnalysis.totalCount.toLocaleString('th-TH')} แปลง · คลิกที่ระดับเพื่อกรองข้อมูล
              </p>
            </div>
          </div>

          {/* Right: 100% Stacked Pill Bar + Hover Tooltip + Rounded-Square Legend */}
          <div className="flex-1 min-w-0 space-y-3">
            {/* Hover Tooltip Strip */}
            <div className="flex min-h-[22px] items-center justify-between gap-2 text-xs">
              <span className="text-[#5E7668]">
                สัดส่วนพื้นที่ตามระดับชั้นความเหมาะสม (S1 – N)
              </span>
              {hoveredSoilSegment ? (
                <div
                  role="status"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4E2D9] bg-[#F4F9F6] px-2.5 py-0.5 font-medium text-[#17281E] tabular-nums"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                    style={{ backgroundColor: hoveredSoilSegment.color }}
                    aria-hidden="true"
                  />
                  <span>
                    {hoveredSoilSegment.code} ({hoveredSoilSegment.description}):{' '}
                    <strong>
                      {hoveredSoilSegment.count.toLocaleString('th-TH')} แปลง
                    </strong>{' '}
                    ({hoveredSoilSegment.percentage}%)
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-[#839A8C] hidden sm:inline">
                  ชี้เมาส์ที่แถบเพื่อดูรายละเอียดแต่ละระดับ
                </span>
              )}
            </div>

            {/* 100% Stacked Horizontal Pill Bar */}
            {soilAnalysis.totalCount === 0 ? (
              <div className="flex h-10 items-center justify-center rounded-full border border-dashed border-[#D4E0D8] bg-[#F7FAF8] text-xs text-[#7E9587]">
                ไม่พบข้อมูลระดับชั้นความเหมาะสมของดิน
              </div>
            ) : (
              <div
                role="group"
                aria-label="แถบสัดส่วนระดับชั้นความเหมาะสมของดินกับพืชเดิม"
                className="flex h-10 w-full overflow-hidden rounded-full bg-[#EDF3EF] ring-1 ring-[#D9E5DD]"
              >
                {soilAnalysis.segments
                  .filter((seg) => seg.count > 0)
                  .map((seg) => {
                    const isSelected = activeSoilFilterVal === seg.filterValue;
                    const isDimmed = Boolean(activeSoilFilterVal && !isSelected);
                    const isDarkBg = seg.code === 'S1' || seg.code === 'S2';
                    return (
                      <button
                        key={seg.code}
                        type="button"
                        onClick={() => {
                          if (soilAnalysis.column) {
                            onToggleFilter(soilAnalysis.column, seg.filterValue);
                          }
                        }}
                        onMouseEnter={() => setHoveredSoilCode(seg.code)}
                        onMouseLeave={() => setHoveredSoilCode(null)}
                        onFocus={() => setHoveredSoilCode(seg.code)}
                        onBlur={() => setHoveredSoilCode(null)}
                        title={`${seg.code} (${seg.description}): ${seg.count} แปลง (${seg.percentage}%)`}
                        aria-label={`${seg.code} ${seg.description} ${seg.count} แปลง ${seg.percentage} เปอร์เซ็นต์`}
                        style={{
                          width: `${seg.percentage}%`,
                          backgroundColor: seg.color,
                          opacity: isDimmed ? 0.4 : 1,
                        }}
                        className={`relative flex h-full items-center justify-center border-r border-white/40 last:border-r-0 transition-opacity duration-200 hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#124E2A] cursor-pointer ${
                          isDarkBg ? 'text-white' : 'text-[#17281E]'
                        }`}
                      >
                        {seg.percentage >= 11 && (
                          <span className="truncate px-1.5 text-xs font-bold tabular-nums">
                            {seg.code}
                            {seg.percentage >= 22 ? (
                              <> · {seg.percentage}%</>
                            ) : (
                              <span className="hidden sm:inline">
                                {' '}
                                · {seg.percentage}%
                              </span>
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            )}

            {/* Rounded-Square Legend Row */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {soilAnalysis.segments.map((seg: SoilSuitabilitySegment) => {
                const isSelected = activeSoilFilterVal === seg.filterValue;
                const isHovered = hoveredSoilCode === seg.code;
                return (
                  <button
                    key={seg.code}
                    type="button"
                    disabled={seg.count === 0}
                    onClick={() => {
                      if (soilAnalysis.column && seg.count > 0) {
                        onToggleFilter(soilAnalysis.column, seg.filterValue);
                      }
                    }}
                    onMouseEnter={() => setHoveredSoilCode(seg.code)}
                    onMouseLeave={() => setHoveredSoilCode(null)}
                    className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? 'border-[#1B6035] bg-[#EAF4EC] ring-1 ring-[#1B6035]/25'
                        : isHovered
                          ? 'border-[#C7DACD] bg-[#F5FAF7]'
                          : 'border-[#E6EFEA] bg-[#FBFDFC] hover:bg-[#F4F9F6]'
                    } ${seg.count > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}`}
                  >
                    <span
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-[4px]"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#14301F]">
                        <span>{seg.code}</span>
                        <span className="font-normal text-[11px] text-[#5E7668] truncate">
                          {seg.description}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#455F50] tabular-nums">
                        {seg.count.toLocaleString('th-TH')} แปลง · {seg.percentage}%
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
