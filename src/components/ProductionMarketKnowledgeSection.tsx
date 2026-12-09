import { useMemo, useState } from 'react';
import { BookOpen, FlaskConical, GraduationCap, Store } from 'lucide-react';
import {
  analyzeKnowledgeSources,
  analyzeMarketChannels,
  analyzeNewCropSkills,
  analyzeSoilProblems,
  type FrequencyItem,
} from '../utils/agriAnalytics';

interface ProductionMarketKnowledgeSectionProps {
  headers: string[];
  filteredRows: Record<string, string>[];
  activeColumnFilters: Record<string, string>;
  onToggleFilter: (column: string, value: string) => void;
}

export function ProductionMarketKnowledgeSection({
  headers,
  filteredRows,
  activeColumnFilters,
  onToggleFilter,
}: ProductionMarketKnowledgeSectionProps) {
  const soilProblems = useMemo(
    () => analyzeSoilProblems(headers, filteredRows),
    [headers, filteredRows]
  );

  const marketChannels = useMemo(
    () => analyzeMarketChannels(headers, filteredRows),
    [headers, filteredRows]
  );

  const newCropSkills = useMemo(
    () => analyzeNewCropSkills(headers, filteredRows),
    [headers, filteredRows]
  );

  const knowledgeSources = useMemo(
    () => analyzeKnowledgeSources(headers, filteredRows),
    [headers, filteredRows]
  );

  if (filteredRows.length === 0) {
    return null;
  }

  return (
    <section
      id="production-market-knowledge"
      aria-label="กราฟสรุปสภาพดิน ช่องทางการตลาด ทักษะพืชใหม่ และการถ่ายทอดองค์ความรู้"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      {/* 1. ปัญหาสภาพดินปัจจุบัน (Horizontal Bar Chart) */}
      <HorizontalFrequencyCard
        testId="soil-problems-card"
        title="ปัญหาสภาพดินปัจจุบัน"
        columnRef={
          soilProblems.column ??
          '4.3 การผลิตและประสิทธิภาพการผลิตพืชเดิมในปัจจุบัน (สภาพดิน)'
        }
        icon={<FlaskConical className="h-4 w-4" aria-hidden="true" />}
        unitLabel="แปลง"
        summaryRight={`${soilProblems.totalRespondents.toLocaleString('th-TH')} แปลง`}
        items={soilProblems.items}
        totalRespondents={soilProblems.totalRespondents}
        activeValue={
          soilProblems.column ? activeColumnFilters[soilProblems.column] : undefined
        }
        onSelect={(val) => {
          if (soilProblems.column) {
            onToggleFilter(soilProblems.column, val);
          }
        }}
        emptyMessage="ไม่พบข้อมูลปัญหาสภาพดินในตัวกรองปัจจุบัน"
        helperHint="ชี้ที่แท่งเพื่อดูรายละเอียด หรือคลิกเพื่อกรองข้อมูล"
      />

      {/* 2. ช่องทางการตลาด (Donut Chart) */}
      <MarketDonutCard
        testId="market-channels-card"
        title="ช่องทางการตลาด"
        columnRef={marketChannels.column ?? '4.6 ช่องการตลาด'}
        items={marketChannels.items}
        totalRespondents={marketChannels.totalRespondents}
        totalSelections={marketChannels.totalSelections}
        activeValue={
          marketChannels.column ? activeColumnFilters[marketChannels.column] : undefined
        }
        onSelect={(val) => {
          if (marketChannels.column) {
            onToggleFilter(marketChannels.column, val);
          }
        }}
      />

      {/* 3. ระดับทักษะความรู้พืชใหม่ (Vertical Bar Chart) */}
      <SkillBarChartCard
        testId="new-crop-skill-card"
        title="ระดับทักษะความรู้พืชใหม่"
        columnRef={newCropSkills.column ?? '5.3 ทักษะ ความรู้พืชใหม่ ชนิดที่ 1'}
        items={newCropSkills.items}
        totalRespondents={newCropSkills.totalRespondents}
        activeValue={
          newCropSkills.column ? activeColumnFilters[newCropSkills.column] : undefined
        }
        onSelect={(val) => {
          if (newCropSkills.column) {
            onToggleFilter(newCropSkills.column, val);
          }
        }}
      />

      {/* 4. ช่องทางการรับรู้และถ่ายทอดองค์ความรู้ (Horizontal Bar Chart, Comma-Split) */}
      <HorizontalFrequencyCard
        testId="knowledge-sources-card"
        title="ช่องทางการรับรู้และถ่ายทอดองค์ความรู้"
        columnRef={
          knowledgeSources.column ??
          '5.4 ที่มาความรู้ และวิธีถ่ายทอดองค์ความรู้ของพืชชนิดใหม่ที่ได้รับ'
        }
        icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
        unitLabel="ครั้ง"
        summaryRight={`${knowledgeSources.totalSelections.toLocaleString('th-TH')} ครั้ง (${knowledgeSources.totalRespondents.toLocaleString('th-TH')} ราย)`}
        items={knowledgeSources.items}
        totalRespondents={knowledgeSources.totalRespondents}
        activeValue={
          knowledgeSources.column
            ? activeColumnFilters[knowledgeSources.column]
            : undefined
        }
        onSelect={(val) => {
          if (knowledgeSources.column) {
            onToggleFilter(knowledgeSources.column, val);
          }
        }}
        emptyMessage="ไม่พบข้อมูลช่องทางการรับรู้องค์ความรู้ในตัวกรองปัจจุบัน"
        helperHint="แยกนับหลายตัวเลือกอัตโนมัติ · ชี้เพื่อดูสัดส่วนต่อผู้ตอบทั้งหมด"
      />
    </section>
  );
}

function HorizontalFrequencyCard({
  testId,
  title,
  columnRef,
  icon,
  unitLabel,
  summaryRight,
  items,
  totalRespondents,
  activeValue,
  onSelect,
  emptyMessage,
  helperHint,
}: {
  testId: string;
  title: string;
  columnRef: string;
  icon: React.ReactNode;
  unitLabel: string;
  summaryRight: string;
  items: FrequencyItem[];
  totalRespondents: number;
  activeValue?: string;
  onSelect: (value: string) => void;
  emptyMessage: string;
  helperHint: string;
}) {
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const maxCount = Math.max(1, ...items.map((i) => i.count));
  const hoveredItem = hoveredName
    ? items.find((i) => i.name === hoveredName) ?? null
    : null;

  return (
    <article
      data-testid={testId}
      className="flex flex-col rounded-2xl border border-[#E2EAE5] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(18,78,42,0.05)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
            {icon}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
              {title}
            </h2>
            <p
              className="mt-0.5 text-[11px] text-[#5E7668] leading-snug line-clamp-2"
              title={columnRef}
            >
              อ้างอิง: {columnRef}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-[#5E7668] tabular-nums whitespace-nowrap">
          {summaryRight}
        </span>
      </div>

      {/* Interactive Tooltip / Readout Strip */}
      <div className="mt-3.5 flex min-h-[28px] items-center">
        {hoveredItem ? (
          <div
            role="status"
            className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-[#D4E2D9] bg-[#F4F9F6] px-2.5 py-1 text-xs text-[#17281E] tabular-nums"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: hoveredItem.color }}
              aria-hidden="true"
            />
            <span className="font-semibold text-[#14301F]">{hoveredItem.name}:</span>
            <span>
              <strong>
                {hoveredItem.count.toLocaleString('th-TH')} {unitLabel}
              </strong>{' '}
              (สัดส่วน {hoveredItem.percentage}%)
            </span>
            {totalRespondents > 0 && (
              <span className="text-[#516B5B]">
                · คิดเป็น {hoveredItem.respondentPct}% ของผู้ตอบทั้งหมด
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-[#7E9587]">{helperHint}</span>
        )}
      </div>

      {/* Horizontal Bars */}
      {items.length === 0 ? (
        <div className="mt-4 flex flex-1 min-h-[160px] items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] bg-[#FBFDFC] text-xs text-[#7E9587]">
          {emptyMessage}
        </div>
      ) : (
        <ul className="mt-3.5 flex-1 space-y-3" role="list">
          {items.map((item) => {
            const widthPct = Math.max(6, Math.round((item.count / maxCount) * 100));
            const isSelected = activeValue === item.name;
            const isDimmed = Boolean(
              (activeValue && !isSelected) || (hoveredName && hoveredName !== item.name)
            );

            return (
              <li key={item.name}>
                <button
                  type="button"
                  onClick={() => onSelect(item.name)}
                  onMouseEnter={() => setHoveredName(item.name)}
                  onMouseLeave={() => setHoveredName(null)}
                  onFocus={() => setHoveredName(item.name)}
                  onBlur={() => setHoveredName(null)}
                  title={`${item.name}: ${item.count.toLocaleString('th-TH')} ${unitLabel} (${item.percentage}% | ${item.respondentPct}% ของทั้งหมด)`}
                  className={`group w-full rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#1B6035] bg-[#EAF4EC] ring-1 ring-[#1B6035]/20'
                      : 'border-[#EBF2ED] bg-[#FBFDFC] hover:border-[#C7DACD] hover:bg-[#F5FAF7]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                    <span className="font-medium text-[#17281E] leading-snug">
                      {item.name}
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums">
                      <strong className="font-bold text-[#14301F]">
                        {item.count.toLocaleString('th-TH')} {unitLabel}
                      </strong>
                      <span className="ml-1.5 text-[#5E7668]">({item.percentage}%)</span>
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EAF1EC]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: item.color,
                        opacity: isDimmed ? 0.42 : 1,
                      }}
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

function MarketDonutCard({
  testId,
  title,
  columnRef,
  items,
  totalRespondents,
  totalSelections,
  activeValue,
  onSelect,
}: {
  testId: string;
  title: string;
  columnRef: string;
  items: FrequencyItem[];
  totalRespondents: number;
  totalSelections: number;
  activeValue?: string;
  onSelect: (value: string) => void;
}) {
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  const radius = 58;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const arcs = items.map((item) => {
    const fraction = totalSelections > 0 ? item.count / totalSelections : 0;
    const dashLength = fraction * circumference;
    const dashOffset = -cumulativeFraction * circumference;
    cumulativeFraction += fraction;
    return {
      ...item,
      dashLength,
      dashOffset,
    };
  });

  const hoveredItem = hoveredName
    ? items.find((i) => i.name === hoveredName) ?? null
    : null;

  return (
    <article
      data-testid={testId}
      className="flex flex-col rounded-2xl border border-[#E2EAE5] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(18,78,42,0.05)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
            <Store className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
              {title}
            </h2>
            <p
              className="mt-0.5 text-[11px] text-[#5E7668] leading-snug line-clamp-2"
              title={columnRef}
            >
              อ้างอิง: {columnRef}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-[#5E7668] tabular-nums whitespace-nowrap">
          {totalRespondents.toLocaleString('th-TH')} แปลง
        </span>
      </div>

      {/* Hover Tooltip Strip */}
      <div className="mt-3.5 flex min-h-[28px] items-center">
        {hoveredItem ? (
          <div
            role="status"
            className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-[#D4E2D9] bg-[#F4F9F6] px-2.5 py-1 text-xs text-[#17281E] tabular-nums"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: hoveredItem.color }}
              aria-hidden="true"
            />
            <span className="font-semibold text-[#14301F]">{hoveredItem.name}:</span>
            <span>
              <strong>{hoveredItem.count.toLocaleString('th-TH')} แปลง</strong> (
              {hoveredItem.percentage}%)
            </span>
            {hoveredItem.subItems && hoveredItem.subItems.length > 0 && (
              <span className="text-[11px] text-[#516B5B]">
                [{hoveredItem.subItems.map((s) => `${s.name} (${s.count})`).join(', ')}]
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-[#7E9587]">
            ประเมินความเสี่ยงด้านการรับซื้อผลผลิต · ชี้หรือคลิกเพื่อกรองข้อมูล
          </span>
        )}
      </div>

      {/* Body: Donut + Right-Side Legend */}
      {items.length === 0 ? (
        <div className="mt-4 flex flex-1 min-h-[180px] items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] bg-[#FBFDFC] text-xs text-[#7E9587]">
          ไม่พบข้อมูลช่องทางการตลาดในตัวกรองปัจจุบัน
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col items-center gap-5 sm:flex-row sm:items-center">
          {/* Donut SVG */}
          <div className="relative flex h-44 w-44 shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 160 160"
              className="h-44 w-44 -rotate-90"
              role="img"
              aria-label={`กราฟโดนัท${title}`}
            >
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#EDF3EF"
                strokeWidth={strokeWidth}
              />
              {arcs.map((arc) => {
                const isSelected = activeValue === arc.name;
                const isDimmed = Boolean(
                  (activeValue && !isSelected) ||
                    (hoveredName && hoveredName !== arc.name)
                );
                return (
                  <circle
                    key={arc.name}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={hoveredName === arc.name ? strokeWidth + 2 : strokeWidth}
                    strokeDasharray={`${arc.dashLength} ${circumference}`}
                    strokeDashoffset={arc.dashOffset}
                    opacity={isDimmed ? 0.38 : 1}
                    className={
                      arc.isGroupedOther
                        ? 'transition-all duration-200'
                        : 'cursor-pointer transition-all duration-200'
                    }
                    onMouseEnter={() => setHoveredName(arc.name)}
                    onMouseLeave={() => setHoveredName(null)}
                    onClick={() => {
                      if (!arc.isGroupedOther) onSelect(arc.name);
                    }}
                  >
                    <title>
                      {arc.name}: {arc.count} แปลง ({arc.percentage}%)
                    </title>
                  </circle>
                );
              })}
            </svg>

            {/* Centered Icon or Hovered % */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              {hoveredItem ? (
                <>
                  <span className="font-display text-lg font-bold text-[#124E2A] tabular-nums leading-none">
                    {hoveredItem.percentage}%
                  </span>
                  <span className="mt-1 max-w-[88px] truncate text-[11px] font-medium text-[#516B5B]">
                    {hoveredItem.name}
                  </span>
                </>
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EDF6EF]">
                  <Store className="h-6 w-6 text-[#1B6035]" aria-hidden="true" />
                </div>
              )}
            </div>
          </div>

          {/* Right Legend */}
          <ul className="w-full flex-1 space-y-2" role="list">
            {items.map((item) => {
              const isSelected = activeValue === item.name;
              const isHovered = hoveredName === item.name;
              return (
                <li key={item.name}>
                  <button
                    type="button"
                    disabled={item.isGroupedOther}
                    onClick={() => {
                      if (!item.isGroupedOther) onSelect(item.name);
                    }}
                    onMouseEnter={() => setHoveredName(item.name)}
                    onMouseLeave={() => setHoveredName(null)}
                    onFocus={() => setHoveredName(item.name)}
                    onBlur={() => setHoveredName(null)}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                      item.isGroupedOther ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      isSelected
                        ? 'border-[#1B6035] bg-[#EAF4EC] ring-1 ring-[#1B6035]/20'
                        : isHovered
                          ? 'border-[#C7DACD] bg-[#F5FAF7]'
                          : 'border-[#EAF1EC] bg-[#FBFDFC] hover:bg-[#F4F9F6]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-[4px]"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span
                        className="truncate text-xs sm:text-sm font-medium text-[#17281E]"
                        title={item.name}
                      >
                        {item.name}
                      </span>
                    </div>
                    <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                      <span className="font-bold text-[#14301F]">
                        {item.count.toLocaleString('th-TH')}
                      </span>
                      <span className="ml-1 text-[#5E7668]">({item.percentage}%)</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </article>
  );
}

function SkillBarChartCard({
  testId,
  title,
  columnRef,
  items,
  totalRespondents,
  activeValue,
  onSelect,
}: {
  testId: string;
  title: string;
  columnRef: string;
  items: FrequencyItem[];
  totalRespondents: number;
  activeValue?: string;
  onSelect: (value: string) => void;
}) {
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const maxCount = Math.max(1, ...items.map((i) => i.count));
  const hoveredItem = hoveredName
    ? items.find((i) => i.name === hoveredName) ?? null
    : null;

  const needTrainingCount = items
    .filter((i) => /ไม่มีความรู้|ไม่มีทักษะ|เล็กน้อย/.test(i.name))
    .reduce((sum, i) => sum + i.count, 0);
  const needTrainingPct =
    totalRespondents > 0
      ? Math.round((needTrainingCount / totalRespondents) * 1000) / 10
      : 0;

  return (
    <article
      data-testid={testId}
      className="flex flex-col rounded-2xl border border-[#E2EAE5] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(18,78,42,0.05)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
              {title}
            </h2>
            <p
              className="mt-0.5 text-[11px] text-[#5E7668] leading-snug line-clamp-2"
              title={columnRef}
            >
              อ้างอิง: {columnRef}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-[#5E7668] tabular-nums whitespace-nowrap">
          {totalRespondents.toLocaleString('th-TH')} ราย
        </span>
      </div>

      {/* Hover Tooltip Strip */}
      <div className="mt-3.5 flex min-h-[28px] items-center">
        {hoveredItem ? (
          <div
            role="status"
            className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-[#D4E2D9] bg-[#F4F9F6] px-2.5 py-1 text-xs text-[#17281E] tabular-nums"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
              style={{ backgroundColor: hoveredItem.color }}
              aria-hidden="true"
            />
            <span className="font-semibold text-[#14301F]">{hoveredItem.name}:</span>
            <span>
              <strong>{hoveredItem.count.toLocaleString('th-TH')} ราย</strong> (
              {hoveredItem.percentage}%)
            </span>
          </div>
        ) : needTrainingCount > 0 ? (
          <span className="text-[11px] text-[#5E7668] tabular-nums">
            กลุ่มที่ควรจัดอบรมเสริมทักษะ (ไม่มีความรู้/มีเล็กน้อย):{' '}
            <strong className="font-semibold text-[#14301F]">
              {needTrainingCount.toLocaleString('th-TH')} ราย ({needTrainingPct}%)
            </strong>
          </span>
        ) : (
          <span className="text-[11px] text-[#7E9587]">
            ชี้หรือคลิกที่แท่งเพื่อกรองกลุ่มระดับทักษะ
          </span>
        )}
      </div>

      {/* Vertical Bar Chart */}
      {items.length === 0 ? (
        <div className="mt-4 flex flex-1 min-h-[200px] items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] bg-[#FBFDFC] text-xs text-[#7E9587]">
          ไม่พบข้อมูลระดับทักษะความรู้พืชใหม่ในตัวกรองปัจจุบัน
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col justify-end rounded-xl border border-[#EAF1EC] bg-[#FBFDFC] px-3 pt-5 pb-3.5 sm:px-5">
          {/* Plot Area with Dashed Gridlines */}
          <div className="relative">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 bottom-[62px] flex flex-col justify-between"
              aria-hidden="true"
            >
              <div className="border-t border-dashed border-[#DFEAE3]" />
              <div className="border-t border-dashed border-[#DFEAE3]" />
              <div className="border-t border-dashed border-[#DFEAE3]" />
              <div className="border-t border-[#D3E0D8]" />
            </div>

            <div
              className="relative grid gap-3 sm:gap-5 items-end"
              style={{
                gridTemplateColumns: `repeat(${Math.min(items.length, 5)}, minmax(0, 1fr))`,
              }}
            >
              {items.map((item) => {
                const heightPct = Math.max(10, Math.round((item.count / maxCount) * 100));
                const isSelected = activeValue === item.name;
                const isDimmed = Boolean(
                  (activeValue && !isSelected) ||
                    (hoveredName && hoveredName !== item.name)
                );

                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => onSelect(item.name)}
                    onMouseEnter={() => setHoveredName(item.name)}
                    onMouseLeave={() => setHoveredName(null)}
                    onFocus={() => setHoveredName(item.name)}
                    onBlur={() => setHoveredName(null)}
                    title={`${item.name}: ${item.count.toLocaleString('th-TH')} ราย (${item.percentage}%)`}
                    className="group flex flex-col items-center focus-visible:outline-none cursor-pointer"
                  >
                    {/* Value + Percentage Above Bar */}
                    <div className="mb-1.5 text-center font-mono tabular-nums">
                      <div className="text-xs sm:text-sm font-bold text-[#14301F] leading-tight">
                        {item.count.toLocaleString('th-TH')} ราย
                      </div>
                      <div className="text-[11px] font-semibold text-[#5E7668]">
                        {item.percentage}%
                      </div>
                    </div>

                    {/* Bar Column Container */}
                    <div className="flex h-36 w-full max-w-[84px] items-end justify-center">
                      <div
                        className={`w-full rounded-t-xl transition-all duration-300 ${
                          isSelected
                            ? 'ring-2 ring-[#124E2A] ring-offset-2'
                            : 'group-hover:brightness-95'
                        }`}
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: item.color,
                          opacity: isDimmed ? 0.38 : 1,
                        }}
                      />
                    </div>

                    {/* X-Axis Label */}
                    <div className="mt-2.5 flex min-h-[46px] items-start justify-center px-1 text-center">
                      <span className="text-[11px] sm:text-xs font-medium text-[#2A4234] leading-snug line-clamp-3">
                        {item.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
