import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, GitBranch, Sparkles } from 'lucide-react';
import type { CropPathwayAnalysis, OldCropPathway } from '../utils/agriAnalytics';

interface CropPathwaySectionProps {
  analysis: CropPathwayAnalysis;
}

const ALL_OLD_CROPS_KEY = '__ALL__';

const GREEN_BAR_GRADIENT = [
  '#124E2A',
  '#1B6436',
  '#247942',
  '#2E8B4E',
  '#3F9B5C',
  '#56AB6E',
  '#6EBC83',
  '#86CA98',
];

function formatRai(value: number): string {
  return value.toLocaleString('th-TH', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  });
}

export function CropPathwaySection({ analysis }: CropPathwaySectionProps) {
  const [selectedOldCrop, setSelectedOldCrop] = useState<string>(ALL_OLD_CROPS_KEY);

  // If filters narrow the dataset and the currently selected old crop disappears, reset to overview.
  useEffect(() => {
    if (
      selectedOldCrop !== ALL_OLD_CROPS_KEY &&
      !analysis.pathways.some((p) => p.oldCrop === selectedOldCrop)
    ) {
      setSelectedOldCrop(ALL_OLD_CROPS_KEY);
    }
  }, [analysis.pathways, selectedOldCrop]);

  const activePathway: OldCropPathway | null = useMemo(() => {
    if (selectedOldCrop === ALL_OLD_CROPS_KEY) return null;
    return analysis.pathways.find((p) => p.oldCrop === selectedOldCrop) ?? null;
  }, [analysis.pathways, selectedOldCrop]);

  if (analysis.pathways.length === 0) {
    return null;
  }

  return (
    <article
      data-testid="crop-pathway-card"
      className="rounded-2xl border border-[#DCE6DF] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(18,78,42,0.04)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
            <GitBranch className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#14301F]">
              เส้นทางการปรับเปลี่ยนชนิดพืช (พืชเดิม → เปลี่ยนเป็นพืชใหม่อะไรบ้าง)
            </h2>
            <p className="mt-0.5 text-xs text-[#5E7668]">
              จับคู่ข้อมูลจากคอลัมน์ 4.1 ชนิดพืชเดิม และ 5.1 ชนิดพืชใหม่ เลือกชนิดพืชเดิมด้านล่างเพื่อเจาะดูปลายทางพืชใหม่
            </p>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <span className="inline-flex items-center rounded-lg bg-[#F2F7F4] px-2.5 py-1 text-xs font-semibold text-[#1B6035] tabular-nums">
            {analysis.pathways.length} ชนิดพืชเดิม · {analysis.totalOldPlots.toLocaleString('th-TH')} แปลง
          </span>
        </div>
      </div>

      {/* Top Filter Chips Bar */}
      <div
        role="group"
        aria-label="เลือกชนิดพืชเดิมเพื่อดูเส้นทางการปรับเปลี่ยน"
        className="mt-4 flex flex-wrap gap-2 border-b border-[#EBF1ED] pb-4"
      >
        <button
          type="button"
          onClick={() => setSelectedOldCrop(ALL_OLD_CROPS_KEY)}
          aria-pressed={selectedOldCrop === ALL_OLD_CROPS_KEY}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            selectedOldCrop === ALL_OLD_CROPS_KEY
              ? 'border-[#124E2A] bg-[#124E2A] text-white shadow-xs'
              : 'border-[#D4E0D8] bg-[#F7FAF8] text-[#284835] hover:border-[#B8CEBF] hover:bg-[#ECF5EF]'
          }`}
        >
          <span>ภาพรวมทุกชนิดพืชเดิม</span>
        </button>

        {analysis.pathways.map((pathway) => {
          const isSelected = selectedOldCrop === pathway.oldCrop;
          return (
            <button
              key={pathway.oldCrop}
              type="button"
              onClick={() => setSelectedOldCrop(pathway.oldCrop)}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                isSelected
                  ? 'border-[#9E6E14] bg-[#B8860B] text-white shadow-xs'
                  : 'border-[#E5DAC2] bg-[#FDFBF5] text-[#6E4D12] hover:border-[#D4BE8E] hover:bg-[#FAF2DF]'
              }`}
            >
              <span>{pathway.oldCrop}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-[#F5E8C8] text-[#7A5410]'
                }`}
              >
                {pathway.plotCount.toLocaleString('th-TH')} แปลง
              </span>
            </button>
          );
        })}
      </div>

      {/* Mode 1: Overview Transition Summary List */}
      {!activePathway ? (
        <div
          data-testid="pathway-overview-list"
          className="mt-5 space-y-3"
        >
          {analysis.pathways.map((pathway) => {
            const topTargets = pathway.targets.slice(0, 8);
            const remainingCount = pathway.targets.length - topTargets.length;
            return (
              <div
                key={pathway.oldCrop}
                className="rounded-xl border border-[#E4EDE7] bg-[#FAFDFB] p-4 transition-colors hover:border-[#C2D8C9] hover:bg-[#F3F9F5]"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  {/* Source Old Crop */}
                  <button
                    type="button"
                    onClick={() => setSelectedOldCrop(pathway.oldCrop)}
                    className="group flex items-center gap-2.5 text-left cursor-pointer shrink-0"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FBF3DE] border border-[#EBD5A3] px-3 py-1.5 text-xs sm:text-sm font-bold text-[#7D550E] group-hover:bg-[#F7E8C3] transition-colors">
                      <span>{pathway.oldCrop}</span>
                      <span className="text-xs font-semibold text-[#9A6B16] tabular-nums">
                        ({pathway.plotCount.toLocaleString('th-TH')} แปลง
                        {pathway.areaRai > 0 ? ` · ${formatRai(pathway.areaRai)} ไร่` : ''})
                      </span>
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-[#1B6035] shrink-0 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>

                  {/* Target New Crops Flow Tags */}
                  <div className="flex flex-1 flex-wrap items-center gap-1.5">
                    {pathway.targets.length === 0 ? (
                      <span className="text-xs text-[#7E9587]">ยังไม่ระบุชนิดพืชใหม่</span>
                    ) : (
                      <>
                        {topTargets.map((target, idx) => (
                          <span
                            key={target.newCrop}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs tabular-nums ${
                              idx === 0
                                ? 'border-[#A7D3B5] bg-[#E6F4EA] font-bold text-[#124E2A]'
                                : 'border-[#D8E7DD] bg-white font-medium text-[#21422E]'
                            }`}
                          >
                            <span>{target.newCrop}</span>
                            <span className="text-[#1B6035] font-semibold">
                              {target.plotCount.toLocaleString('th-TH')} แปลง
                            </span>
                          </span>
                        ))}
                        {remainingCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedOldCrop(pathway.oldCrop)}
                            className="inline-flex items-center rounded-lg border border-dashed border-[#B7D0C0] bg-[#F2F8F4] px-2.5 py-1 text-xs font-semibold text-[#1B6035] hover:bg-[#E4F2E8] cursor-pointer"
                          >
                            +อีก {remainingCount} ชนิด
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {/* Drilldown Action */}
                  <button
                    type="button"
                    onClick={() => setSelectedOldCrop(pathway.oldCrop)}
                    className="shrink-0 self-start rounded-lg border border-[#D4E2D8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1B6035] hover:bg-[#EAF4EC] transition-colors cursor-pointer"
                  >
                    ดูกราฟละเอียด
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Mode 2: Detailed Horizontal Bar Chart for a Selected Old Crop */
        <div
          data-testid="pathway-detail-view"
          className="mt-5 space-y-4"
        >
          {/* Summary Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C6DFCD] bg-[#EEF7F0] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="h-4 w-4 shrink-0 text-[#1B6035]" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-bold text-[#124E2A]">
                {activePathway.oldCrop} จำนวน{' '}
                <span className="tabular-nums">
                  {activePathway.plotCount.toLocaleString('th-TH')}
                </span>{' '}
                แปลง
                {activePathway.areaRai > 0 ? (
                  <>
                    {' '}
                    (รวม{' '}
                    <span className="tabular-nums">{formatRai(activePathway.areaRai)}</span>{' '}
                    ไร่)
                  </>
                ) : null}{' '}
                เปลี่ยนเป็นพืชใหม่ดังนี้:
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedOldCrop(ALL_OLD_CROPS_KEY)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#B9D5C2] bg-white px-3 py-1 text-xs font-semibold text-[#15562E] hover:bg-[#E4F2E8] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>กลับดูภาพรวมทุกชนิดพืชเดิม</span>
            </button>
          </div>

          {activePathway.targets.length === 0 ? (
            <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] text-xs text-[#7E9587]">
              ไม่พบข้อมูลชนิดพืชใหม่สำหรับแปลง{activePathway.oldCrop}
            </div>
          ) : (
            <ul
              className="space-y-2.5"
              aria-label={`กราฟชนิดพืชใหม่ที่เปลี่ยนจาก${activePathway.oldCrop}`}
            >
              {activePathway.targets.map((target, idx) => {
                const maxTargetPlots = Math.max(
                  1,
                  activePathway.targets[0]?.plotCount ?? 1
                );
                const widthPct = Math.max(
                  5,
                  Math.min(100, (target.plotCount / maxTargetPlots) * 100)
                );
                const barColor =
                  GREEN_BAR_GRADIENT[
                    Math.min(idx, GREEN_BAR_GRADIENT.length - 1)
                  ];

                return (
                  <li
                    key={target.newCrop}
                    className="rounded-xl border border-[#ECF2EE] bg-[#FCFDFC] px-3.5 py-2.5 transition-colors hover:border-[#C5DBC9] hover:bg-[#F5FAF7]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#EAF4EC] text-[11px] font-bold text-[#14502B] tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="truncate text-xs sm:text-sm font-semibold text-[#17281E]">
                          {target.newCrop}
                        </span>
                      </div>

                      <div className="shrink-0 text-right text-xs tabular-nums">
                        <span className="font-bold text-[#124E2A]">
                          {target.plotCount.toLocaleString('th-TH')} แปลง
                        </span>
                        <span className="ml-1.5 font-medium text-[#3A684C]">
                          ({target.shareOfOldPlotsPct}% ของแปลง{activePathway.oldCrop})
                        </span>
                        {target.areaRai > 0 && (
                          <span className="ml-1.5 text-[#5E7668]">
                            · พื้นที่รวม {formatRai(target.areaRai)} ไร่
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-[#EAF3ED]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Footnote */}
      <p className="mt-4 border-t border-[#EEF3F0] pt-3 text-xs text-[#61796B]">
        *1 แปลงสามารถเลือกปลูกพืชใหม่ผสมผสานได้มากกว่า 1 ชนิด
      </p>
    </article>
  );
}
