import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sprout, Wheat } from 'lucide-react';
import type { CropBreakdownItem, CropPathwayAnalysis } from '../utils/agriAnalytics';

interface OldNewCropSplitSectionProps {
  analysis: CropPathwayAnalysis;
  activeColumnFilters: Record<string, string>;
  onFilterByCrop: (column: string, value: string) => void;
}

type MetricMode = 'plots' | 'area';

const DEFAULT_NEW_CROP_LIMIT = 10;

function formatRai(value: number): string {
  return value.toLocaleString('th-TH', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
}

export function OldNewCropSplitSection({
  analysis,
  activeColumnFilters,
  onFilterByCrop,
}: OldNewCropSplitSectionProps) {
  const [metric, setMetric] = useState<MetricMode>('plots');
  const [showAllNewCrops, setShowAllNewCrops] = useState(false);

  const sortedOldCrops = useMemo(() => {
    const items = [...analysis.oldCrops];
    items.sort((a, b) => {
      if (metric === 'area') {
        if (b.areaRai !== a.areaRai) return b.areaRai - a.areaRai;
        return b.plotCount - a.plotCount;
      }
      if (b.plotCount !== a.plotCount) return b.plotCount - a.plotCount;
      return b.areaRai - a.areaRai;
    });
    return items;
  }, [analysis.oldCrops, metric]);

  const sortedNewCrops = useMemo(() => {
    const items = [...analysis.newCrops];
    items.sort((a, b) => {
      if (metric === 'area') {
        if (b.areaRai !== a.areaRai) return b.areaRai - a.areaRai;
        return b.plotCount - a.plotCount;
      }
      if (b.plotCount !== a.plotCount) return b.plotCount - a.plotCount;
      return b.areaRai - a.areaRai;
    });
    return items;
  }, [analysis.newCrops, metric]);

  const visibleNewCrops = showAllNewCrops
    ? sortedNewCrops
    : sortedNewCrops.slice(0, DEFAULT_NEW_CROP_LIMIT);

  const maxOldValue = useMemo(
    () =>
      Math.max(
        1,
        ...sortedOldCrops.map((item) =>
          metric === 'area' ? item.areaRai : item.plotCount
        )
      ),
    [sortedOldCrops, metric]
  );

  const maxNewValue = useMemo(
    () =>
      Math.max(
        1,
        ...sortedNewCrops.map((item) =>
          metric === 'area' ? item.areaRai : item.plotCount
        )
      ),
    [sortedNewCrops, metric]
  );

  if (sortedOldCrops.length === 0 && sortedNewCrops.length === 0) {
    return null;
  }

  const activeOldFilter = analysis.oldCropCol
    ? activeColumnFilters[analysis.oldCropCol]
    : undefined;
  const activeNewFilter = analysis.newCropCol
    ? activeColumnFilters[analysis.newCropCol]
    : undefined;

  return (
    <section
      aria-label="เปรียบเทียบชนิดพืชเดิมและชนิดพืชใหม่ที่ต้องการเปลี่ยน"
      data-testid="old-new-crop-split-section"
      className="space-y-3"
    >
      {/* Shared Section Header + Metric Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#14301F]">
            สรุปชนิดพืชเดิม และชนิดพืชใหม่ที่ต้องการปรับเปลี่ยน
          </h2>
          <p className="text-xs text-[#5E7668]">
            แยกแสดงข้อมูลพืชเดิม (4.1) และพืชทางเลือกใหม่ (5.1) เพื่อให้อ่านเปรียบเทียบได้ชัดเจน
          </p>
        </div>

        {analysis.hasAreaData && (
          <div
            role="group"
            aria-label="สลับหน่วยการแสดงผลพืชเดิมและพืชใหม่"
            className="inline-flex rounded-xl border border-[#D4E0D8] bg-white p-1 shadow-[0_1px_4px_rgba(18,78,42,0.04)]"
          >
            <button
              type="button"
              onClick={() => setMetric('plots')}
              aria-pressed={metric === 'plots'}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                metric === 'plots'
                  ? 'bg-[#124E2A] text-white shadow-xs'
                  : 'text-[#4B6656] hover:bg-[#F1F6F3]'
              }`}
            >
              จำนวนแปลง
            </button>
            <button
              type="button"
              onClick={() => setMetric('area')}
              aria-pressed={metric === 'area'}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                metric === 'area'
                  ? 'bg-[#124E2A] text-white shadow-xs'
                  : 'text-[#4B6656] hover:bg-[#F1F6F3]'
              }`}
            >
              พื้นที่ (ไร่)
            </button>
          </div>
        )}
      </div>

      {/* 2-Column Side-by-Side Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        {/* Left Card: Old Crops (4.1) */}
        <article
          data-testid="old-crops-card"
          className="flex flex-col rounded-2xl border border-[#DCE6DF] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(18,78,42,0.04)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF4E4] text-[#9E6E14]">
                <Wheat className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#14301F]">
                  ชนิดพืชเดิมที่ต้องการเปลี่ยน
                </h3>
                <p className="mt-0.5 text-xs text-[#5E7668]">
                  อ้างอิง: 4.1 ชนิดพืชเดิมที่ต้องการเปลี่ยน ({sortedOldCrops.length} ชนิด)
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <p className="font-display text-sm font-bold text-[#9E6E14] tabular-nums">
                {metric === 'area'
                  ? `${formatRai(analysis.totalOldAreaRai)} ไร่`
                  : `${analysis.totalOldPlots.toLocaleString('th-TH')} แปลง`}
              </p>
              <p className="text-[11px] text-[#6B8274] tabular-nums">
                {metric === 'area'
                  ? `${analysis.totalOldPlots.toLocaleString('th-TH')} แปลง`
                  : `${formatRai(analysis.totalOldAreaRai)} ไร่`}
              </p>
            </div>
          </div>

          {sortedOldCrops.length === 0 ? (
            <div className="mt-5 flex h-44 items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] text-xs text-[#7E9587]">
              ไม่พบข้อมูลชนิดพืชเดิมในตัวกรองปัจจุบัน
            </div>
          ) : (
            <ul className="mt-5 space-y-2.5" aria-label="รายการชนิดพืชเดิมที่ต้องการเปลี่ยน">
              {sortedOldCrops.map((item, idx) => (
                <CropHorizontalBarRow
                  key={item.cropName}
                  rank={idx + 1}
                  item={item}
                  metric={metric}
                  maxValue={maxOldValue}
                  barColor="#C28A20"
                  barTrackColor="#FAF4E6"
                  badgeBgColor="#FBF4E4"
                  badgeTextColor="#8B5E0B"
                  isSelected={activeOldFilter === item.cropName}
                  onSelect={() => {
                    if (analysis.oldCropCol) {
                      onFilterByCrop(analysis.oldCropCol, item.cropName);
                    }
                  }}
                />
              ))}
            </ul>
          )}
        </article>

        {/* Right Card: New Alternative Crops (5.1) */}
        <article
          data-testid="new-crops-card"
          className="flex flex-col rounded-2xl border border-[#DCE6DF] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(18,78,42,0.04)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
                <Sprout className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#14301F]">
                  ชนิดพืชใหม่ที่ต้องการเปลี่ยน (พืชทางเลือก)
                </h3>
                <p className="mt-0.5 text-xs text-[#5E7668]">
                  อ้างอิง: 5.1 ชนิดพืชใหม่ (แยกนับรายชนิด · พบ {sortedNewCrops.length} ชนิด)
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <p className="font-display text-sm font-bold text-[#1B6035] tabular-nums">
                {analysis.totalNewPlotRespondents.toLocaleString('th-TH')} แปลง
              </p>
              <p className="text-[11px] text-[#6B8274] tabular-nums">
                รวมเลือก {analysis.totalNewSelections.toLocaleString('th-TH')} ครั้ง
              </p>
            </div>
          </div>

          {sortedNewCrops.length === 0 ? (
            <div className="mt-5 flex h-44 items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] text-xs text-[#7E9587]">
              ไม่พบข้อมูลชนิดพืชใหม่ในตัวกรองปัจจุบัน
            </div>
          ) : (
            <>
              <ul className="mt-5 space-y-2.5" aria-label="รายการชนิดพืชใหม่ที่ต้องการเปลี่ยน">
                {visibleNewCrops.map((item, idx) => (
                  <CropHorizontalBarRow
                    key={item.cropName}
                    rank={idx + 1}
                    item={item}
                    metric={metric}
                    maxValue={maxNewValue}
                    barColor="#1F6E3C"
                    barTrackColor="#ECF5EF"
                    badgeBgColor="#EAF4EC"
                    badgeTextColor="#14502B"
                    isSelected={activeNewFilter === item.cropName}
                    onSelect={() => {
                      if (analysis.newCropCol) {
                        onFilterByCrop(analysis.newCropCol, item.cropName);
                      }
                    }}
                  />
                ))}
              </ul>

              {sortedNewCrops.length > DEFAULT_NEW_CROP_LIMIT && (
                <div className="mt-4 flex items-center justify-between border-t border-[#ECF2EE] pt-3">
                  <span className="text-xs text-[#61796B] tabular-nums">
                    แสดง {visibleNewCrops.length} จาก {sortedNewCrops.length} ชนิดพืช
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllNewCrops((prev) => !prev)}
                    aria-expanded={showAllNewCrops}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFE0D5] bg-[#F4FAF6] px-3 py-1.5 text-xs font-semibold text-[#15562E] transition-colors hover:bg-[#E7F4EB] cursor-pointer"
                  >
                    {showAllNewCrops ? (
                      <>
                        <span>แสดงน้อยลง</span>
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <span>ดูทั้งหมด ({sortedNewCrops.length} ชนิด)</span>
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              )}

              <p className="mt-3 text-[11px] text-[#6B8274]">
                *หมายเหตุ: ร้อยละคำนวณเทียบจากจำนวนแปลงที่ระบุพืชใหม่ ({analysis.totalNewPlotRespondents.toLocaleString('th-TH')} แปลง) โดย 1 แปลงสามารถเลือกปลูกพืชใหม่ได้มากกว่า 1 ชนิด
              </p>
            </>
          )}
        </article>
      </div>
    </section>
  );
}

function CropHorizontalBarRow({
  rank,
  item,
  metric,
  maxValue,
  barColor,
  barTrackColor,
  badgeBgColor,
  badgeTextColor,
  isSelected,
  onSelect,
}: {
  rank: number;
  item: CropBreakdownItem;
  metric: MetricMode;
  maxValue: number;
  barColor: string;
  barTrackColor: string;
  badgeBgColor: string;
  badgeTextColor: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const activeValue = metric === 'area' ? item.areaRai : item.plotCount;
  const activePct = metric === 'area' ? item.areaPct : item.plotPct;
  const widthPct = maxValue > 0 ? Math.max(4, Math.min(100, (activeValue / maxValue) * 100)) : 0;

  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        title={`${item.cropName}: ${item.plotCount.toLocaleString('th-TH')} แปลง (${item.plotPct}%) · ${formatRai(item.areaRai)} ไร่ (${item.areaPct}%)`}
        className={`group w-full rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
          isSelected
            ? 'border-[#1B6035] bg-[#EAF4EC]/75 ring-1 ring-[#1B6035]/20'
            : 'border-[#EEF3F0] bg-[#FCFDFC] hover:border-[#CFE0D5] hover:bg-[#F6FAF7]'
        }`}
      >
        <div className="flex items-baseline justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold tabular-nums"
              style={{ backgroundColor: badgeBgColor, color: badgeTextColor }}
            >
              {rank}
            </span>
            <span className="truncate text-xs sm:text-sm font-semibold text-[#17281E]">
              {item.cropName}
            </span>
          </div>

          <div className="shrink-0 text-right text-xs tabular-nums">
            {metric === 'area' ? (
              <>
                <span className="font-bold text-[#14301F]">
                  {formatRai(item.areaRai)} ไร่
                </span>
                <span className="ml-1.5 text-[#5E7668]">
                  ({activePct}%) · {item.plotCount.toLocaleString('th-TH')} แปลง
                </span>
              </>
            ) : (
              <>
                <span className="font-bold text-[#14301F]">
                  {item.plotCount.toLocaleString('th-TH')} แปลง
                </span>
                <span className="ml-1.5 text-[#5E7668]">
                  ({activePct}%)
                  {item.areaRai > 0 ? ` · ${formatRai(item.areaRai)} ไร่` : ''}
                </span>
              </>
            )}
          </div>
        </div>

        <div
          className="mt-2 h-2.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: barTrackColor }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${widthPct}%`,
              backgroundColor: barColor,
            }}
          />
        </div>
      </button>
    </li>
  );
}
