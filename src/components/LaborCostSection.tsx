import { useMemo, useState } from 'react';
import { Coins } from 'lucide-react';
import { analyzeLaborCosts } from '../utils/agriAnalytics';
import { formatShortHeader } from '../utils/analytics';

interface LaborCostSectionProps {
  headers: string[];
  filteredRows: Record<string, string>[];
}

export function LaborCostSection({ headers, filteredRows }: LaborCostSectionProps) {
  const analysis = useMemo(
    () => analyzeLaborCosts(headers, filteredRows),
    [headers, filteredRows]
  );

  const [groupMode, setGroupMode] = useState<'crop' | 'area'>('crop');
  const [selectedAreaCol, setSelectedAreaCol] = useState<string>('');

  if (!analysis.laborCol || analysis.totalRecordsWithCost === 0) {
    return null;
  }

  const activeAreaCol =
    selectedAreaCol && analysis.availableAreaColumns.includes(selectedAreaCol)
      ? selectedAreaCol
      : (analysis.availableAreaColumns[0] ?? '');

  const activeGroups =
    groupMode === 'area' && activeAreaCol
      ? (analysis.byAreaByColumn[activeAreaCol] ?? [])
      : analysis.byNewCrop;

  const displayItems = activeGroups.slice(0, 10);
  const maxAvg = Math.max(1, ...displayItems.map((i) => i.averageCost));

  return (
    <section
      data-testid="labor-cost-card"
      aria-label="วิเคราะห์ต้นทุนค่าแรงงานเฉลี่ย"
      className="flex h-full flex-col rounded-2xl border border-[#E2EAE5] bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(18,78,42,0.05)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF4E2] text-[#B57614]">
            <Coins className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#14301F] leading-snug">
              ต้นทุนค่าแรงงานเฉลี่ย (บาทต่อไร่)
            </h2>
            <p className="mt-0.5 text-xs text-[#5E7668] tabular-nums">
              ค่าเฉลี่ยรวม{' '}
              <strong className="font-bold text-[#9A6510]">
                {analysis.overallAverageCost.toLocaleString('th-TH')} บาท/ไร่
              </strong>{' '}
              จาก {analysis.totalRecordsWithCost.toLocaleString('th-TH')} แปลง
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl bg-[#EFF5F1] p-1 text-xs">
            <button
              type="button"
              onClick={() => setGroupMode('crop')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                groupMode === 'crop'
                  ? 'bg-white text-[#124E2A] shadow-2xs'
                  : 'text-[#516B5B] hover:text-[#124E2A]'
              }`}
            >
              ตามชนิดพืชใหม่
            </button>
            {analysis.availableAreaColumns.length > 0 && (
              <button
                type="button"
                onClick={() => setGroupMode('area')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  groupMode === 'area'
                    ? 'bg-white text-[#124E2A] shadow-2xs'
                    : 'text-[#516B5B] hover:text-[#124E2A]'
                }`}
              >
                ตามพื้นที่
              </button>
            )}
          </div>

          {groupMode === 'area' && analysis.availableAreaColumns.length > 1 && (
            <select
              aria-label="เลือกระดับพื้นที่สำหรับเปรียบเทียบค่าแรงงาน"
              value={activeAreaCol}
              onChange={(e) => setSelectedAreaCol(e.target.value)}
              className="rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-2.5 py-1.5 text-xs font-medium text-[#17281E] focus:border-[#1B6035] focus:outline-none cursor-pointer"
            >
              {analysis.availableAreaColumns.map((col) => (
                <option key={col} value={col}>
                  {formatShortHeader(col)}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Body: Bar List (Left) + Bracket Breakdown (Right on desktop) */}
      <div className="mt-5 grid flex-1 grid-cols-1 gap-5 lg:grid-cols-5 lg:items-start">
        <div className="space-y-3 lg:col-span-3">
          {displayItems.length === 0 ? (
            <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-[#D4E0D8] text-xs text-[#7E9587]">
              ไม่มีข้อมูลเพียงพอสำหรับการจัดกลุ่มในมิตินี้
            </div>
          ) : (
            displayItems.map((item) => {
              const widthPct = Math.max(6, (item.averageCost / maxAvg) * 100);
              return (
                <div key={item.groupName} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#17281E] truncate">
                      {item.groupName}
                    </span>
                    <span className="shrink-0 font-mono text-[#3E5547] tabular-nums">
                      <strong className="text-[#9A6510]">
                        {item.averageCost.toLocaleString('th-TH')}
                      </strong>{' '}
                      บาท/ไร่ ·{' '}
                      <span className="text-[#647B6D]">{item.plotCount} แปลง</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDF3EF]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C88A1E] to-[#DDA43B] transition-all duration-300"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bracket Breakdown Summary */}
        <div className="rounded-xl border border-[#E6DFC8] bg-[#FBF9F2] p-4 lg:col-span-2">
          <h3 className="text-xs font-bold text-[#6E4D1B]">
            สัดส่วนช่วงต้นทุนค่าแรงงานที่ตอบจริง
          </h3>
          <ul className="mt-2.5 space-y-2">
            {analysis.bracketBreakdown.map((b) => (
              <li
                key={b.label}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-[#4A3B24] truncate" title={b.label}>
                  {b.label}
                </span>
                <span className="shrink-0 font-mono font-medium text-[#6E4D1B] tabular-nums">
                  {b.count.toLocaleString('th-TH')} แปลง ({b.percentage}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
