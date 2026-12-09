import { useMemo, useState } from 'react';
import { Banknote } from 'lucide-react';
import {
  analyzeCostStructure,
  type CostStructureSeriesKey,
} from '../utils/agriAnalytics';

interface CostStructureSectionProps {
  headers: string[];
  filteredRows: Record<string, string>[];
}

type ViewMode = 'count' | 'percentage';

function computeNiceAxisMax(rawMax: number, mode: ViewMode): number {
  if (mode === 'percentage') {
    if (rawMax <= 25) return 25;
    if (rawMax <= 50) return 50;
    if (rawMax <= 75) return 75;
    return 100;
  }
  if (rawMax <= 4) return 4;
  if (rawMax <= 10) return Math.ceil(rawMax / 2) * 2;
  if (rawMax <= 40) return Math.ceil(rawMax / 5) * 5;
  return Math.ceil(rawMax / 10) * 10;
}

export function CostStructureSection({
  headers,
  filteredRows,
}: CostStructureSectionProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('count');
  const [hoveredBar, setHoveredBar] = useState<{
    bracketLabel: string;
    seriesKey: CostStructureSeriesKey;
  } | null>(null);
  const [highlightedSeries, setHighlightedSeries] =
    useState<CostStructureSeriesKey | null>(null);

  const analysis = useMemo(
    () => analyzeCostStructure(headers, filteredRows),
    [headers, filteredRows]
  );

  if (filteredRows.length === 0) {
    return null;
  }

  const rawMax = Math.max(
    1,
    ...analysis.brackets.flatMap((b) =>
      analysis.series.map((s) =>
        viewMode === 'count' ? b.cells[s.key].count : b.cells[s.key].percentage
      )
    )
  );
  const axisMax = computeNiceAxisMax(rawMax, viewMode);
  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((ratio) =>
    Math.round(axisMax * ratio)
  );

  const hoveredBracket = hoveredBar
    ? analysis.brackets.find((b) => b.label === hoveredBar.bracketLabel) ?? null
    : null;
  const hoveredSeriesMeta = hoveredBar
    ? analysis.series.find((s) => s.key === hoveredBar.seriesKey) ?? null
    : null;
  const hoveredCell =
    hoveredBracket && hoveredBar ? hoveredBracket.cells[hoveredBar.seriesKey] : null;

  return (
    <section
      id="cost-structure"
      data-testid="cost-structure-card"
      aria-label="โครงสร้างต้นทุนการผลิตพืชเดิม แยกตามช่วงราคา"
      className="rounded-2xl border border-[#E2EAE5] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(18,78,42,0.05)]"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
            <Banknote className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
              โครงสร้างต้นทุนการผลิตพืชเดิม (แยกตามช่วงราคา)
            </h2>
            <p className="mt-0.5 text-xs text-[#5E7668] leading-snug">
              เปรียบเทียบการกระจายช่วงราคาจาก 4 คอลัมน์ต้นทุนการผลิตพืชเดิม (4.5 ต้นทุนรวม, 4.5.1 ค่าแรงงาน, 4.5.2 ค่าวัสดุการเกษตร, 4.5.3 ค่าใช้จ่ายอื่น ๆ)
            </p>
          </div>
        </div>

        {/* Mode Toggle: จำนวนแปลง vs สัดส่วน (%) */}
        <div
          role="group"
          aria-label="เลือกมุมมองแสดงผลกราฟโครงสร้างต้นทุน"
          className="inline-flex shrink-0 self-start rounded-xl border border-[#D4E0D8] bg-[#F5F9F6] p-1 text-xs"
        >
          <button
            type="button"
            data-testid="cost-view-count"
            onClick={() => setViewMode('count')}
            aria-pressed={viewMode === 'count'}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'count'
                ? 'bg-[#124E2A] text-white shadow-2xs'
                : 'text-[#3D5747] hover:bg-[#EAF3ED]'
            }`}
          >
            จำนวนแปลง
          </button>
          <button
            type="button"
            data-testid="cost-view-percentage"
            onClick={() => setViewMode('percentage')}
            aria-pressed={viewMode === 'percentage'}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'percentage'
                ? 'bg-[#124E2A] text-white shadow-2xs'
                : 'text-[#3D5747] hover:bg-[#EAF3ED]'
            }`}
          >
            สัดส่วน (%)
          </button>
        </div>
      </div>

      {/* Interactive Series Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {analysis.series.map((s) => {
          const isHighlighted = highlightedSeries === s.key;
          const isDimmed = Boolean(highlightedSeries && !isHighlighted);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() =>
                setHighlightedSeries((prev) => (prev === s.key ? null : s.key))
              }
              onMouseEnter={() => setHighlightedSeries(s.key)}
              onMouseLeave={() => setHighlightedSeries(null)}
              title={s.fullLabel}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                isHighlighted
                  ? 'border-[#1B6035] bg-[#EAF4EC] ring-1 ring-[#1B6035]/20'
                  : 'border-[#E6EFEA] bg-[#FBFDFC] hover:border-[#C7DACD] hover:bg-[#F4F9F6]'
              } ${isDimmed ? 'opacity-50' : 'opacity-100'}`}
            >
              <span
                className="h-3 w-3 shrink-0 rounded-[3px]"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              <span className="font-semibold text-[#17281E]">
                {s.code} {s.shortLabel}
              </span>
              <span className="font-mono text-[11px] text-[#5E7668] tabular-nums">
                ({s.validCount.toLocaleString('th-TH')})
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive Tooltip Strip */}
      <div className="mt-3.5 flex min-h-[30px] items-center">
        {hoveredBracket && hoveredSeriesMeta && hoveredCell ? (
          <div
            role="status"
            data-testid="cost-structure-tooltip"
            className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-[#D4E2D9] bg-[#F4F9F6] px-3 py-1 text-xs text-[#17281E] tabular-nums"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: hoveredSeriesMeta.color }}
              aria-hidden="true"
            />
            <span className="font-semibold text-[#14301F]">
              ช่วงราคา {hoveredBracket.label}
            </span>
            <span className="text-[#5E7668]">·</span>
            <span className="font-medium text-[#17281E]">
              {hoveredSeriesMeta.fullLabel}
            </span>
            <span className="text-[#5E7668]">:</span>
            <strong className="font-bold text-[#124E2A]">
              {hoveredCell.count.toLocaleString('th-TH')} แปลง ({hoveredCell.percentage}%)
            </strong>
          </div>
        ) : (
          <span className="text-[11px] text-[#7E9587]">
            ชี้เมาส์ที่แท่งกราฟเพื่อดูช่วงราคา คอลัมน์ต้นทุน จำนวนแปลง และสัดส่วน (%) หรือคลิกหัวข้อด้านบนเพื่อเน้นเฉพาะกลุ่ม
          </span>
        )}
      </div>

      {/* Grouped Bar Chart Canvas */}
      {!analysis.hasAnyData ? (
        <div className="mt-4 flex h-56 items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] bg-[#FBFDFC] text-xs text-[#7E9587]">
          ไม่พบข้อมูลช่วงราคาต้นทุนการผลิตที่ถูกต้องในตัวกรองปัจจุบัน
        </div>
      ) : (
        <div className="mt-3.5 overflow-x-auto rounded-xl border border-[#EAF1EC] bg-[#FBFDFC] px-3 pt-5 pb-4 sm:px-5">
          <div className="min-w-[560px]">
            <div className="flex gap-3">
              {/* Y-Axis Ticks */}
              <div
                className="flex h-56 w-10 shrink-0 flex-col justify-between text-right font-mono text-[11px] text-[#698273] tabular-nums select-none"
                aria-hidden="true"
              >
                {yTicks.map((tick, idx) => (
                  <span key={`${tick}-${idx}`} className="leading-none -translate-y-1">
                    {viewMode === 'percentage' ? `${tick}%` : tick}
                  </span>
                ))}
              </div>

              {/* Plot Area */}
              <div className="relative flex-1">
                {/* Horizontal Dashed Gridlines */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-56 flex flex-col justify-between"
                  aria-hidden="true"
                >
                  {yTicks.map((tick, idx) => (
                    <div
                      key={`grid-${tick}-${idx}`}
                      className={
                        idx === yTicks.length - 1
                          ? 'border-t border-[#C9D9CF]'
                          : 'border-t border-dashed border-[#E1ECE5]'
                      }
                    />
                  ))}
                </div>

                {/* Grouped Bar Columns */}
                <div
                  className="relative grid gap-3 sm:gap-5"
                  style={{
                    gridTemplateColumns: `repeat(${analysis.brackets.length}, minmax(0, 1fr))`,
                  }}
                >
                  {analysis.brackets.map((bracket) => (
                    <div key={bracket.label} className="flex flex-col items-center">
                      {/* 4 Bars inside 224px (h-56) height */}
                      <div className="flex h-56 w-full items-end justify-center gap-1.5 sm:gap-2 px-1">
                        {analysis.series.map((s) => {
                          const cell = bracket.cells[s.key];
                          const metricVal =
                            viewMode === 'count' ? cell.count : cell.percentage;
                          const heightPct =
                            metricVal > 0
                              ? Math.max(4, Math.min(100, (metricVal / axisMax) * 100))
                              : 0;
                          const isHovered =
                            hoveredBar?.bracketLabel === bracket.label &&
                            hoveredBar?.seriesKey === s.key;
                          const isSeriesDimmed = Boolean(
                            (highlightedSeries && highlightedSeries !== s.key) ||
                              (hoveredBar && !isHovered)
                          );

                          return (
                            <div
                              key={s.key}
                              className="flex h-full flex-1 max-w-[34px] flex-col items-center justify-end"
                            >
                              {metricVal > 0 && (
                                <span
                                  className={`mb-1 font-mono text-[10px] font-bold tabular-nums leading-none transition-opacity ${
                                    isSeriesDimmed
                                      ? 'text-[#9BB0A3]'
                                      : 'text-[#14301F]'
                                  }`}
                                >
                                  {viewMode === 'count'
                                    ? cell.count
                                    : `${Math.round(cell.percentage)}%`}
                                </span>
                              )}
                              <button
                                type="button"
                                aria-label={`${bracket.label} ${s.shortLabel} ${cell.count} แปลง ${cell.percentage} เปอร์เซ็นต์`}
                                title={`${bracket.label} · ${s.fullLabel}: ${cell.count} แปลง (${cell.percentage}%)`}
                                onMouseEnter={() =>
                                  setHoveredBar({
                                    bracketLabel: bracket.label,
                                    seriesKey: s.key,
                                  })
                                }
                                onMouseLeave={() => setHoveredBar(null)}
                                onFocus={() =>
                                  setHoveredBar({
                                    bracketLabel: bracket.label,
                                    seriesKey: s.key,
                                  })
                                }
                                onBlur={() => setHoveredBar(null)}
                                style={{
                                  height:
                                    metricVal > 0 ? `${heightPct}%` : '3px',
                                  backgroundColor:
                                    metricVal > 0 ? s.color : '#E2ECE6',
                                  opacity:
                                    metricVal === 0
                                      ? 0.55
                                      : isSeriesDimmed
                                        ? 0.35
                                        : 1,
                                }}
                                className={`w-full rounded-t-md transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#124E2A] cursor-pointer ${
                                  isHovered
                                    ? 'brightness-95 ring-2 ring-[#124E2A]/35 ring-offset-1'
                                    : ''
                                }`}
                              />
                            </div>
                          );
                        })}
                      </div>

                      {/* X-Axis Price Bracket Label */}
                      <div className="mt-2.5 text-center">
                        <span className="block text-[11px] sm:text-xs font-semibold text-[#1F3A2A] leading-tight">
                          {bracket.label}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer Transparency Note */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#667F70] tabular-nums">
        <span>
          เรียงลำดับตามช่วงราคาจากน้อยไปมาก · ข้อมูลทั้งหมด{' '}
          {analysis.totalRows.toLocaleString('th-TH')} แปลง
        </span>
        {analysis.totalInvalidOrEmpty > 0 && (
          <span>
            คัดกรองค่าว่างหรือรูปแบบข้อความคลาดเคลื่อนออก{' '}
            <strong className="font-semibold text-[#3C5647]">
              {analysis.totalInvalidOrEmpty.toLocaleString('th-TH')} รายการ
            </strong>
          </span>
        )}
      </div>
    </section>
  );
}
