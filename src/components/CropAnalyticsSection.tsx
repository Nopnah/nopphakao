import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Sprout,
  UserCheck,
  Wheat,
} from 'lucide-react';
import {
  computeCropAnalytics,
  type CategoryShareStat,
  type CropStat,
  type TransitionGroup,
} from '../utils/cropAnalytics';

interface CropAnalyticsSectionProps {
  headers: string[];
  filteredRows: Record<string, string>[];
  activeColumnFilters: Record<string, string>;
  onToggleFilter: (column: string, value: string) => void;
}

const OLD_CROP_COLORS = [
  '#9A6314',
  '#B67A1E',
  '#CE9331',
  '#DFAF4F',
  '#E7C77A',
  '#C7B37F',
] as const;

const NEW_CROP_COLORS = [
  '#124E2A',
  '#1B6035',
  '#2D7A31',
  '#4B9648',
  '#6FB158',
  '#93C56B',
] as const;

export function CropAnalyticsSection({
  headers,
  filteredRows,
  activeColumnFilters,
  onToggleFilter,
}: CropAnalyticsSectionProps) {
  const [metric, setMetric] = useState<'plots' | 'rai'>('plots');
  const [showAllOld, setShowAllOld] = useState(false);
  const [showAllNew, setShowAllNew] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const analytics = useMemo(
    () => computeCropAnalytics(headers, filteredRows),
    [headers, filteredRows]
  );

  if (filteredRows.length === 0) {
    return null;
  }

  const hasAreaData = analytics.totalFilteredRai > 0;
  const activeMetric = metric === 'rai' && hasAreaData ? 'rai' : 'plots';

  const activeOldFilter = analytics.columns.oldCropCol
    ? activeColumnFilters[analytics.columns.oldCropCol]
    : undefined;
  const activeNewFilter = analytics.columns.newCropCol
    ? activeColumnFilters[analytics.columns.newCropCol]
    : undefined;
  const activePlantingFilter = analytics.columns.plantingTypeCol
    ? activeColumnFilters[analytics.columns.plantingTypeCol]
    : undefined;
  const activeParticipationFilter = analytics.columns.participationCol
    ? activeColumnFilters[analytics.columns.participationCol]
    : undefined;

  const hasCombinedDonuts =
    analytics.plantingTypeStats.total > 0 || analytics.participationStats.total > 0;

  return (
    <div className="space-y-5">
      {/* Combined Card: ประเภทการปลูกพืช + เคยเข้าร่วม */}
      {hasCombinedDonuts && (
        <section
          data-testid="planting-participation-card"
          aria-label="ประเภทการปลูกพืชและการเข้าร่วมโครงการ"
          className="rounded-2xl border border-[#E2EAE5] bg-white shadow-[0_1px_3px_rgba(18,78,42,0.05)] overflow-hidden"
        >
          <div className="grid grid-cols-1 divide-y divide-[#E6EFEA] lg:grid-cols-2 lg:divide-y-0 lg:divide-x">
            <DonutPanel
              testId="planting-type-panel"
              title="ประเภทการปลูกพืช"
              subtitle={
                analytics.columns.plantingTypeCol
                  ? `อ้างอิง: ${analytics.columns.plantingTypeCol}`
                  : 'รูปแบบการปลูกพืชของแปลงที่เข้าร่วม'
              }
              headerIcon={<Sprout className="h-4 w-4" aria-hidden="true" />}
              centerIcon={<Sprout className="h-6 w-6 text-[#1B6035]" aria-hidden="true" />}
              items={analytics.plantingTypeStats.items}
              totalCount={analytics.plantingTypeStats.total}
              activeValue={activePlantingFilter}
              onSelect={(val) => {
                if (analytics.columns.plantingTypeCol) {
                  onToggleFilter(analytics.columns.plantingTypeCol, val);
                }
              }}
            />

            <DonutPanel
              testId="participation-panel"
              title="เคยเข้าร่วมโครงการ"
              subtitle={
                analytics.columns.participationCol
                  ? `อ้างอิง: ${analytics.columns.participationCol}`
                  : 'ประวัติการเข้าร่วมโครงการปรับเพิ่มผลิตภาพฯ'
              }
              headerIcon={<ClipboardCheck className="h-4 w-4" aria-hidden="true" />}
              centerIcon={<UserCheck className="h-6 w-6 text-[#1B6035]" aria-hidden="true" />}
              items={analytics.participationStats.items}
              totalCount={analytics.participationStats.total}
              activeValue={activeParticipationFilter}
              onSelect={(val) => {
                if (analytics.columns.participationCol) {
                  onToggleFilter(analytics.columns.participationCol, val);
                }
              }}
            />
          </div>
        </section>
      )}

      {/* Redesigned Crop Analytics Section (Replaces old CropTransitionSection) */}
      {(analytics.columns.oldCropCol || analytics.columns.newCropCol) && (
        <section
          id="crop-analysis"
          data-testid="crop-analytics-section"
          aria-label="วิเคราะห์ชนิดพืชเดิม ชนิดพืชใหม่ และเส้นทางการปรับเปลี่ยนพืช"
          className="space-y-4"
        >
          {/* Section Control Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2EAE5] bg-white px-5 py-3.5 shadow-[0_1px_3px_rgba(18,78,42,0.05)]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
                <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
                  วิเคราะห์การปรับเปลี่ยนชนิดพืช (พืชเดิม → พืชใหม่)
                </h2>
                <p className="mt-0.5 text-xs text-[#5E7668] tabular-nums">
                  จากข้อมูลที่กรองอยู่{' '}
                  <strong className="font-semibold text-[#14301F]">
                    {analytics.totalFilteredPlots.toLocaleString('th-TH')} แปลง
                  </strong>
                  {hasAreaData && (
                    <>
                      {' '}
                      · รวมพื้นที่{' '}
                      <strong className="font-semibold text-[#1B6035]">
                        {analytics.totalFilteredRai.toLocaleString('th-TH', {
                          maximumFractionDigits: 1,
                        })}{' '}
                        ไร่
                      </strong>
                    </>
                  )}{' '}
                  · แยกนับพืชใหม่หลายชนิดต่อแปลงและตัดชื่อซ้ำอัตโนมัติ
                </p>
              </div>
            </div>

            {hasAreaData && (
              <div
                role="group"
                aria-label="เลือกหน่วยวัดกราฟวิเคราะห์พืช"
                className="inline-flex shrink-0 rounded-xl border border-[#D4E0D8] bg-[#F5F9F6] p-1 text-xs"
              >
                <button
                  type="button"
                  data-testid="crop-metric-plots"
                  onClick={() => setMetric('plots')}
                  aria-pressed={activeMetric === 'plots'}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeMetric === 'plots'
                      ? 'bg-[#124E2A] text-white shadow-2xs'
                      : 'text-[#3D5747] hover:bg-[#EAF3ED]'
                  }`}
                >
                  จำนวนแปลง
                </button>
                <button
                  type="button"
                  data-testid="crop-metric-rai"
                  onClick={() => setMetric('rai')}
                  aria-pressed={activeMetric === 'rai'}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeMetric === 'rai'
                      ? 'bg-[#124E2A] text-white shadow-2xs'
                      : 'text-[#3D5747] hover:bg-[#EAF3ED]'
                  }`}
                >
                  พื้นที่ (ไร่)
                </button>
              </div>
            )}
          </div>

          {/* 2-Column Side-by-Side Ranked Crop Breakdown: Old Crops (4.1) vs New Crops (5.1) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <CropRankCard
              testId="old-crops-card"
              title="ชนิดพืชเดิมที่ต้องการเปลี่ยน"
              columnRef={analytics.columns.oldCropCol ?? '4.1 ชนิดพืชเดิมที่ต้องการเปลี่ยน'}
              icon={<Wheat className="h-4 w-4" aria-hidden="true" />}
              iconBgClass="bg-[#FBF4E2] text-[#A96E18]"
              palette={OLD_CROP_COLORS}
              stats={analytics.oldCropStats}
              totalFilteredPlots={analytics.totalFilteredPlots}
              metric={activeMetric}
              showAll={showAllOld}
              onToggleShowAll={() => setShowAllOld((v) => !v)}
              activeValue={activeOldFilter}
              onSelect={(name) => {
                if (analytics.columns.oldCropCol && name !== 'ไม่ระบุ') {
                  onToggleFilter(analytics.columns.oldCropCol, name);
                }
              }}
              emptyMessage="ไม่พบข้อมูลชนิดพืชเดิมในตัวกรองปัจจุบัน"
            />

            <CropRankCard
              testId="new-crops-card"
              title="ชนิดพืชใหม่เป้าหมายที่เกษตรกรเลือก"
              columnRef={
                analytics.columns.newCropCol ??
                '5.1 ชนิดพืชใหม่ที่ต้องการเปลี่ยน (เลือกได้มากกว่า 1 ชนิด)'
              }
              icon={<Sprout className="h-4 w-4" aria-hidden="true" />}
              iconBgClass="bg-[#EAF4EC] text-[#1B6035]"
              palette={NEW_CROP_COLORS}
              stats={analytics.newCropStats}
              totalFilteredPlots={analytics.totalFilteredPlots}
              metric={activeMetric}
              showAll={showAllNew}
              onToggleShowAll={() => setShowAllNew((v) => !v)}
              activeValue={activeNewFilter}
              onSelect={(name) => {
                if (analytics.columns.newCropCol) {
                  onToggleFilter(analytics.columns.newCropCol, name);
                }
              }}
              emptyMessage="ไม่พบข้อมูลชนิดพืชใหม่ในตัวกรองปัจจุบัน"
            />
          </div>

          {/* Full-Width Transition Flow Breakdown by Old Crop (TransitionGroup[]) */}
          {analytics.transitionGroups.length > 0 && (
            <TransitionGroupsCard
              groups={analytics.transitionGroups}
              metric={activeMetric}
              expandedGroups={expandedGroups}
              onToggleExpand={(oldCrop) =>
                setExpandedGroups((prev) => ({ ...prev, [oldCrop]: !prev[oldCrop] }))
              }
              activeOldFilter={activeOldFilter}
              activeNewFilter={activeNewFilter}
              onSelectOldCrop={(oldCrop) => {
                if (analytics.columns.oldCropCol && oldCrop !== 'ไม่ระบุ') {
                  onToggleFilter(analytics.columns.oldCropCol, oldCrop);
                }
              }}
              onSelectNewCrop={(newCrop) => {
                if (analytics.columns.newCropCol) {
                  onToggleFilter(analytics.columns.newCropCol, newCrop);
                }
              }}
            />
          )}
        </section>
      )}
    </div>
  );
}

function DonutPanel({
  testId,
  title,
  subtitle,
  headerIcon,
  centerIcon,
  items,
  totalCount,
  activeValue,
  onSelect,
}: {
  testId: string;
  title: string;
  subtitle: string;
  headerIcon: ReactNode;
  centerIcon: ReactNode;
  items: CategoryShareStat[];
  totalCount: number;
  activeValue?: string;
  onSelect: (value: string) => void;
}) {
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  const radius = 52;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const arcs = items.map((slice) => {
    const fraction = totalCount > 0 ? slice.count / totalCount : 0;
    const dashLength = fraction * circumference;
    const dashOffset = -cumulativeFraction * circumference;
    cumulativeFraction += fraction;
    return { ...slice, dashLength, dashOffset };
  });

  const hoveredSlice = hoveredName
    ? items.find((s) => s.name === hoveredName) ?? null
    : null;

  return (
    <div data-testid={testId} className="flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
            {headerIcon}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
              {title}
            </h2>
            <p className="mt-0.5 text-[11px] text-[#5E7668] truncate" title={subtitle}>
              {subtitle}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-[#5E7668] tabular-nums whitespace-nowrap">
          {totalCount.toLocaleString('th-TH')} แปลง
        </span>
      </div>

      {items.length === 0 ? (
        <div className="mt-4 flex h-36 items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] text-xs text-[#7E9587]">
          ไม่พบข้อมูลในตัวกรองปัจจุบัน
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col items-center gap-4 sm:flex-row sm:items-center">
          {/* Donut SVG */}
          <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 144 144"
              className="h-36 w-36 -rotate-90"
              role="img"
              aria-label={`กราฟโดนัท${title}`}
            >
              <circle
                cx="72"
                cy="72"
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
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={hoveredName === arc.name ? strokeWidth + 2 : strokeWidth}
                    strokeDasharray={`${arc.dashLength} ${circumference}`}
                    strokeDashoffset={arc.dashOffset}
                    opacity={isDimmed ? 0.38 : 1}
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHoveredName(arc.name)}
                    onMouseLeave={() => setHoveredName(null)}
                    onClick={() => onSelect(arc.name)}
                  >
                    <title>
                      {arc.name}: {arc.count} แปลง ({arc.percent}%)
                    </title>
                  </circle>
                );
              })}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
              {hoveredSlice ? (
                <>
                  <span className="font-display text-base font-bold text-[#124E2A] tabular-nums leading-none">
                    {hoveredSlice.percent}%
                  </span>
                  <span className="mt-0.5 max-w-[76px] truncate text-[10px] font-medium text-[#516B5B]">
                    {hoveredSlice.name}
                  </span>
                </>
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EDF6EF]">
                  {centerIcon}
                </div>
              )}
            </div>
          </div>

          {/* Right Vertical Legend */}
          <ul className="w-full flex-1 space-y-2" role="list">
            {items.map((slice) => {
              const isSelected = activeValue === slice.name;
              const isHovered = hoveredName === slice.name;
              return (
                <li key={slice.name}>
                  <button
                    type="button"
                    onClick={() => onSelect(slice.name)}
                    onMouseEnter={() => setHoveredName(slice.name)}
                    onMouseLeave={() => setHoveredName(null)}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#1B6035] bg-[#EAF4EC] ring-1 ring-[#1B6035]/20'
                        : isHovered
                          ? 'border-[#C7DACD] bg-[#F5FAF7]'
                          : 'border-[#EAF1EC] bg-[#FBFDFC] hover:bg-[#F4F9F6]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-[3px]"
                        style={{ backgroundColor: slice.color }}
                        aria-hidden="true"
                      />
                      <span
                        className="truncate text-xs sm:text-sm font-medium text-[#17281E]"
                        title={slice.name}
                      >
                        {slice.name}
                      </span>
                    </div>
                    <div className="shrink-0 font-mono text-xs tabular-nums">
                      <span className="font-bold text-[#14301F]">
                        {slice.count.toLocaleString('th-TH')}
                      </span>
                      <span className="ml-1 text-[#5E7668]">({slice.percent}%)</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function CropRankCard({
  testId,
  title,
  columnRef,
  icon,
  iconBgClass,
  palette,
  stats,
  totalFilteredPlots,
  metric,
  showAll,
  onToggleShowAll,
  activeValue,
  onSelect,
  emptyMessage,
}: {
  testId: string;
  title: string;
  columnRef: string;
  icon: ReactNode;
  iconBgClass: string;
  palette: readonly string[];
  stats: CropStat[];
  totalFilteredPlots: number;
  metric: 'plots' | 'rai';
  showAll: boolean;
  onToggleShowAll: () => void;
  activeValue?: string;
  onSelect: (cropName: string) => void;
  emptyMessage: string;
}) {
  const [hoveredCrop, setHoveredCrop] = useState<string | null>(null);

  const visibleStats = showAll ? stats : stats.slice(0, 7);
  const maxVal = Math.max(
    1,
    ...stats.map((s) => (metric === 'rai' ? s.rai : s.plots))
  );
  const hoveredStat = hoveredCrop
    ? stats.find((s) => s.name === hoveredCrop) ?? null
    : null;

  return (
    <article
      data-testid={testId}
      className="flex flex-col rounded-2xl border border-[#E2EAE5] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(18,78,42,0.05)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBgClass}`}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
              {title}
            </h3>
            <p className="mt-0.5 text-[11px] text-[#5E7668] truncate" title={columnRef}>
              อ้างอิง: {columnRef}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-[#5E7668] tabular-nums whitespace-nowrap">
          {stats.length.toLocaleString('th-TH')} ชนิด
        </span>
      </div>

      {/* Hover Tooltip Strip */}
      <div className="mt-3 flex min-h-[26px] items-center">
        {hoveredStat ? (
          <div
            role="status"
            className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-[#D4E2D9] bg-[#F4F9F6] px-2.5 py-1 text-xs text-[#17281E] tabular-nums"
          >
            <strong className="font-semibold text-[#14301F]">{hoveredStat.name}:</strong>
            <span>
              <strong>{hoveredStat.plots.toLocaleString('th-TH')} แปลง</strong> (
              {hoveredStat.percent}% ของ {totalFilteredPlots.toLocaleString('th-TH')} แปลง)
            </span>
            {hoveredStat.rai > 0 && (
              <span className="text-[#516B5B]">
                ·{' '}
                {hoveredStat.rai.toLocaleString('th-TH', {
                  maximumFractionDigits: 1,
                })}{' '}
                ไร่
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-[#7E9587]">
            ชี้เมาส์เพื่อดูรายละเอียด หรือคลิกที่ชนิดพืชเพื่อกรองข้อมูล
          </span>
        )}
      </div>

      {stats.length === 0 ? (
        <div className="mt-3.5 flex flex-1 min-h-[160px] items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] text-xs text-[#7E9587]">
          {emptyMessage}
        </div>
      ) : (
        <>
          <ul className="mt-3 flex-1 space-y-2.5" role="list">
            {visibleStats.map((stat, idx) => {
              const metricVal = metric === 'rai' ? stat.rai : stat.plots;
              const widthPct =
                metricVal > 0 ? Math.max(5, Math.round((metricVal / maxVal) * 100)) : 0;
              const isSelected = activeValue === stat.name;
              const isDimmed = Boolean(
                (activeValue && !isSelected) ||
                  (hoveredCrop && hoveredCrop !== stat.name)
              );
              const barColor = palette[idx % palette.length];

              return (
                <li key={stat.name}>
                  <button
                    type="button"
                    onClick={() => onSelect(stat.name)}
                    onMouseEnter={() => setHoveredCrop(stat.name)}
                    onMouseLeave={() => setHoveredCrop(null)}
                    onFocus={() => setHoveredCrop(stat.name)}
                    onBlur={() => setHoveredCrop(null)}
                    className={`w-full rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#1B6035] bg-[#EAF4EC] ring-1 ring-[#1B6035]/20'
                        : 'border-[#EBF2ED] bg-[#FBFDFC] hover:border-[#C7DACD] hover:bg-[#F5FAF7]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#17281E] truncate">
                        {stat.name}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums">
                        {metric === 'rai' ? (
                          <>
                            <strong className="font-bold text-[#14301F]">
                              {stat.rai.toLocaleString('th-TH', {
                                maximumFractionDigits: 1,
                              })}{' '}
                              ไร่
                            </strong>
                            <span className="ml-1.5 text-[#5E7668]">
                              ({stat.plots} แปลง · {stat.percent}%)
                            </span>
                          </>
                        ) : (
                          <>
                            <strong className="font-bold text-[#14301F]">
                              {stat.plots.toLocaleString('th-TH')} แปลง
                            </strong>
                            <span className="ml-1.5 text-[#5E7668]">
                              ({stat.percent}%
                              {stat.rai > 0
                                ? ` · ${stat.rai.toLocaleString('th-TH', {
                                    maximumFractionDigits: 1,
                                  })} ไร่`
                                : ''}
                              )
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EAF1EC]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: barColor,
                          opacity: isDimmed ? 0.38 : 1,
                        }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {stats.length > 7 && (
            <button
              type="button"
              onClick={onToggleShowAll}
              className="mt-3 inline-flex items-center justify-center gap-1 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-1.5 text-xs font-semibold text-[#1B6035] hover:bg-[#EAF4EC] transition-colors cursor-pointer"
            >
              {showAll ? (
                <>
                  <span>ย่อรายการ</span>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>ดูเพิ่มเติมอีก {stats.length - 7} ชนิด</span>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </>
      )}
    </article>
  );
}

function TransitionGroupsCard({
  groups,
  metric,
  expandedGroups,
  onToggleExpand,
  activeOldFilter,
  activeNewFilter,
  onSelectOldCrop,
  onSelectNewCrop,
}: {
  groups: TransitionGroup[];
  metric: 'plots' | 'rai';
  expandedGroups: Record<string, boolean>;
  onToggleExpand: (oldCrop: string) => void;
  activeOldFilter?: string;
  activeNewFilter?: string;
  onSelectOldCrop: (oldCrop: string) => void;
  onSelectNewCrop: (newCrop: string) => void;
}) {
  return (
    <article
      data-testid="crop-transition-groups-card"
      className="rounded-2xl border border-[#E2EAE5] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(18,78,42,0.05)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold text-[#14301F]">
            เส้นทางการปรับเปลี่ยนพืช (แยกตามชนิดพืชเดิม → พืชใหม่)
          </h3>
          <p className="mt-0.5 text-xs text-[#5E7668]">
            แสดงสัดส่วนพืชใหม่เป้าหมายเทียบกับจำนวนแปลงของพืชเดิมแต่ละชนิด (1 แปลงสามารถเลือกพืชใหม่ได้หลายชนิด)
          </p>
        </div>
        <span className="text-xs font-semibold text-[#5E7668] tabular-nums">
          {groups.length.toLocaleString('th-TH')} กลุ่มพืชเดิม
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {groups.map((group) => {
          const isExpanded = Boolean(expandedGroups[group.oldCrop]);
          const visibleTargets = isExpanded ? group.targets : group.targets.slice(0, 6);
          const isOldSelected = activeOldFilter === group.oldCrop;

          return (
            <div
              key={group.oldCrop}
              className="rounded-xl border border-[#E6EFEA] bg-[#FBFDFC] p-3.5 sm:p-4"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-5">
                {/* Left: Source Old Crop */}
                <div className="flex items-center justify-between gap-3 lg:w-52 lg:shrink-0 lg:flex-col lg:items-start lg:gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectOldCrop(group.oldCrop)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      isOldSelected
                        ? 'border-[#B67A1E] bg-[#FBF1DA] text-[#7D4F09]'
                        : 'border-[#E6D6B2] bg-[#FCF7EA] text-[#8E5B0E] hover:bg-[#F8EDD2]'
                    }`}
                  >
                    <span>{group.oldCrop}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                  <div className="font-mono text-xs text-[#516B5B] tabular-nums">
                    รวม{' '}
                    <strong className="font-bold text-[#14301F]">
                      {group.totalPlots.toLocaleString('th-TH')} แปลง
                    </strong>
                    {group.totalRai > 0 && (
                      <span>
                        {' '}
                        ·{' '}
                        {group.totalRai.toLocaleString('th-TH', {
                          maximumFractionDigits: 1,
                        })}{' '}
                        ไร่
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: Target New Crops Grid */}
                <div className="flex-1 min-w-0">
                  {group.targets.length === 0 ? (
                    <div className="text-xs text-[#7E9587] py-1">
                      ยังไม่ได้ระบุชนิดพืชใหม่เป้าหมาย
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {visibleTargets.map((target) => {
                          const isTargetSelected = activeNewFilter === target.newCrop;
                          const barWidth = Math.max(
                            6,
                            Math.min(100, Math.round(target.percentOfOldCrop))
                          );
                          return (
                            <button
                              key={`${group.oldCrop}-${target.newCrop}`}
                              type="button"
                              onClick={() => onSelectNewCrop(target.newCrop)}
                              title={`เปลี่ยนจาก ${group.oldCrop} → ${target.newCrop}: ${target.plots} แปลง (${target.percentOfOldCrop}% ของแปลง${group.oldCrop})`}
                              className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                                isTargetSelected
                                  ? 'border-[#1B6035] bg-[#EAF4EC] ring-1 ring-[#1B6035]/20'
                                  : 'border-[#E7EFEA] bg-white hover:border-[#C5DACD] hover:bg-[#F5FAF7]'
                              }`}
                            >
                              <div className="flex items-baseline justify-between gap-2 text-xs">
                                <span className="font-semibold text-[#164A29] truncate">
                                  {target.newCrop}
                                </span>
                                <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#455F50]">
                                  {metric === 'rai' ? (
                                    <>
                                      <strong className="text-[#14301F]">
                                        {target.rai.toLocaleString('th-TH', {
                                          maximumFractionDigits: 1,
                                        })}{' '}
                                        ไร่
                                      </strong>{' '}
                                      ({target.percentOfOldCrop}%)
                                    </>
                                  ) : (
                                    <>
                                      <strong className="text-[#14301F]">
                                        {target.plots.toLocaleString('th-TH')} แปลง
                                      </strong>{' '}
                                      ({target.percentOfOldCrop}%)
                                    </>
                                  )}
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EAF1EC]">
                                <div
                                  className="h-full rounded-full bg-[#2D7A31] transition-all duration-300"
                                  style={{ width: `${barWidth}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {group.targets.length > 6 && (
                        <button
                          type="button"
                          onClick={() => onToggleExpand(group.oldCrop)}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B6035] hover:underline cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <span>ย่อพืชใหม่ของ {group.oldCrop}</span>
                              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              <span>
                                ดูพืชใหม่อีก {group.targets.length - 6} ชนิด
                              </span>
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}
