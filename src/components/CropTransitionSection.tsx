import { useMemo, useState } from 'react';
import { ArrowRight, ArrowRightLeft } from 'lucide-react';
import { analyzeCropTransitions } from '../utils/agriAnalytics';

interface CropTransitionSectionProps {
  headers: string[];
  filteredRows: Record<string, string>[];
  onFilterByCrop?: (column: string, value: string) => void;
}

export function CropTransitionSection({
  headers,
  filteredRows,
  onFilterByCrop,
}: CropTransitionSectionProps) {
  const [metric, setMetric] = useState<'count' | 'area'>('count');

  const analysis = useMemo(
    () => analyzeCropTransitions(headers, filteredRows),
    [headers, filteredRows]
  );

  if (!analysis.oldCropCol && !analysis.newCropCol) {
    return null;
  }

  const hasAreaData = analysis.comparisonItems.some(
    (item) => item.oldAreaRai > 0 || item.newAreaRai > 0
  );
  const activeMetric = metric === 'area' && hasAreaData ? 'area' : 'count';

  const chartItems = analysis.comparisonItems.slice(0, 8);
  const maxValue = Math.max(
    1,
    ...chartItems.flatMap((item) =>
      activeMetric === 'area'
        ? [item.oldAreaRai, item.newAreaRai]
        : [item.oldPlotCount, item.newPlotCount]
    )
  );

  return (
    <section
      id="crop-analysis"
      data-testid="crop-transition-card"
      aria-label="เปรียบเทียบการปรับเปลี่ยนชนิดพืช"
      className="flex h-full flex-col rounded-2xl border border-[#E2EAE5] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(18,78,42,0.05)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
            <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
              ชนิดพืชเดิม vs ชนิดพืชใหม่
            </h2>
            <p className="mt-0.5 text-xs text-[#5E7668] tabular-nums">
              วิเคราะห์จาก {analysis.totalPlotsAnalyzed.toLocaleString('th-TH')} แปลง · เปรียบเทียบพืชเดิมกับพืชทางเลือกใหม่
            </p>
          </div>
        </div>

        {hasAreaData && (
          <div className="inline-flex rounded-xl bg-[#EFF5F1] p-1 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setMetric('count')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeMetric === 'count'
                  ? 'bg-white text-[#124E2A] shadow-2xs'
                  : 'text-[#516B5B] hover:text-[#124E2A]'
              }`}
            >
              จำนวนแปลง
            </button>
            <button
              type="button"
              onClick={() => setMetric('area')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeMetric === 'area'
                  ? 'bg-white text-[#124E2A] shadow-2xs'
                  : 'text-[#516B5B] hover:text-[#124E2A]'
              }`}
            >
              พื้นที่ (ไร่)
            </button>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#516B5B]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-[#C88A1E]" aria-hidden="true" />
          <span>ชนิดพืชเดิม</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-[#1B6035]" aria-hidden="true" />
          <span>ชนิดพืชใหม่ที่เปลี่ยน</span>
        </span>
      </div>

      {chartItems.length === 0 ? (
        <div className="mt-4 flex h-44 items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] text-xs text-[#7E9587]">
          ไม่มีข้อมูลชนิดพืชเดิมหรือชนิดพืชใหม่ในช่วงตัวกรองที่เลือก
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col gap-4">
          {/* Grouped Bar Comparison */}
          <div className="space-y-2.5">
            {chartItems.map((item) => {
              const oldVal = activeMetric === 'area' ? item.oldAreaRai : item.oldPlotCount;
              const newVal = activeMetric === 'area' ? item.newAreaRai : item.newPlotCount;
              const oldPct = oldVal > 0 ? Math.max(4, (oldVal / maxValue) * 100) : 0;
              const newPct = newVal > 0 ? Math.max(4, (newVal / maxValue) * 100) : 0;
              const unit = activeMetric === 'area' ? 'ไร่' : 'แปลง';

              return (
                <div
                  key={item.cropName}
                  className="rounded-xl border border-[#EAF1EC] bg-[#FBFDFC] px-3 py-2"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#17281E] truncate">
                      {item.cropName}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[#516B5B] tabular-nums">
                      เดิม {oldVal.toLocaleString('th-TH', { maximumFractionDigits: 1 })} {unit} ·
                      ใหม่ {newVal.toLocaleString('th-TH', { maximumFractionDigits: 1 })} {unit}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-8 shrink-0 text-[11px] text-[#647B6D]">เดิม</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E8EFEA]">
                        <div
                          className="h-full rounded-full bg-[#C88A1E] transition-all duration-300"
                          style={{ width: `${oldPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="w-8 shrink-0 text-[11px] text-[#647B6D]">ใหม่</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E8EFEA]">
                        <div
                          className="h-full rounded-full bg-[#1B6035] transition-all duration-300"
                          style={{ width: `${newPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Compact Top Transition Pairs Table */}
          {analysis.transitionPairs.length > 0 && (
            <div className="mt-auto rounded-xl border border-[#E2EAE5] overflow-hidden">
              <div className="border-b border-[#E2EAE5] bg-[#F5F9F6] px-3.5 py-2">
                <h3 className="text-xs font-bold text-[#14301F]">
                  คู่การปรับเปลี่ยนชนิดพืชยอดนิยม
                </h3>
              </div>
              <div className="max-h-48 overflow-y-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EAF1EC] bg-white text-[11px] font-semibold text-[#5E7668]">
                      <th className="px-3 py-2">พืชเดิม → พืชใหม่</th>
                      <th className="px-3 py-2 text-right">แปลง</th>
                      {hasAreaData && <th className="px-3 py-2 text-right">ไร่</th>}
                      <th className="px-3 py-2 text-right">สัดส่วน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF5F1]">
                    {analysis.transitionPairs.slice(0, 6).map((pair) => (
                      <tr
                        key={`${pair.fromCrop}-${pair.toCrop}`}
                        className="hover:bg-[#F3F9F5] transition-colors"
                      >
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                analysis.oldCropCol &&
                                onFilterByCrop?.(analysis.oldCropCol, pair.fromCrop)
                              }
                              className="font-medium text-[#9A6510] hover:underline cursor-pointer"
                            >
                              {pair.fromCrop}
                            </button>
                            <ArrowRight
                              className="h-3 w-3 text-[#8FA597] shrink-0"
                              aria-hidden="true"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                analysis.newCropCol &&
                                onFilterByCrop?.(analysis.newCropCol, pair.toCrop)
                              }
                              className="font-semibold text-[#165730] hover:underline cursor-pointer"
                            >
                              {pair.toCrop}
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#17281E]">
                          {pair.plotCount.toLocaleString('th-TH')}
                        </td>
                        {hasAreaData && (
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-[#516B5B]">
                            {pair.totalAreaRai.toLocaleString('th-TH', {
                              maximumFractionDigits: 1,
                            })}
                          </td>
                        )}
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#5E7668]">
                          {pair.sharePct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
