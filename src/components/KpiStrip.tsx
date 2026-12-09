import { useMemo } from 'react';
import { Coins, LandPlot, MapPinned, Users } from 'lucide-react';
import { computeOverviewKpis } from '../utils/agriAnalytics';

interface KpiStripProps {
  headers: string[];
  allRows: Record<string, string>[];
  filteredRows: Record<string, string>[];
  isLoading: boolean;
}

export function KpiStrip({
  headers,
  allRows,
  filteredRows,
  isLoading,
}: KpiStripProps) {
  const kpis = useMemo(
    () => computeOverviewKpis(headers, filteredRows),
    [headers, filteredRows]
  );

  if (isLoading && allRows.length === 0) {
    return (
      <section
        aria-label="สรุปตัวเลขสำคัญ"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-[132px] rounded-2xl border border-[#E2EAE5] bg-white p-5 shadow-[0_1px_3px_rgba(18,78,42,0.05)] animate-pulse"
          >
            <div className="flex items-start justify-between">
              <div className="h-3.5 w-28 rounded bg-[#E6EFE9]" />
              <div className="h-10 w-10 rounded-xl bg-[#EDF5EE]" />
            </div>
            <div className="mt-3 h-8 w-24 rounded bg-[#E6EFE9]" />
            <div className="mt-3 h-3 w-40 rounded bg-[#F1F6F3]" />
          </div>
        ))}
      </section>
    );
  }

  const isFiltered = filteredRows.length !== allRows.length;

  return (
    <section
      id="overview-kpis"
      data-testid="kpi-strip"
      aria-label="สรุปตัวเลขสำคัญ"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* KPI 1: จำนวนแปลง / เกษตรกร */}
      <article className="rounded-2xl border border-[#E2EAE5] bg-white p-5 shadow-[0_1px_3px_rgba(18,78,42,0.05)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#516B5B]">
              จำนวนแปลง / เกษตรกร
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-display text-3xl font-bold tracking-tight text-[#124E2A] tabular-nums">
                {kpis.totalPlots.toLocaleString('th-TH')}
              </span>
              <span className="text-sm font-medium text-[#5A7263]">แปลง</span>
            </div>
          </div>
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]"
            aria-hidden="true"
          >
            <Users className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-xs text-[#647B6D] tabular-nums truncate">
          {isFiltered
            ? `คัดกรองจากทั้งหมด ${allRows.length.toLocaleString('th-TH')} แปลง`
            : 'ข้อมูลเกษตรกรที่สมัครเข้าร่วมโครงการทั้งหมด'}
        </p>
      </article>

      {/* KPI 2: พื้นที่รวม (ไร่) */}
      <article className="rounded-2xl border border-[#E2EAE5] bg-white p-5 shadow-[0_1px_3px_rgba(18,78,42,0.05)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#516B5B]">
              พื้นที่รวม (ไร่)
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-display text-3xl font-bold tracking-tight text-[#2D7A31] tabular-nums">
                {kpis.plotsWithArea > 0
                  ? kpis.totalAreaRai.toLocaleString('th-TH', {
                      maximumFractionDigits: 1,
                    })
                  : '—'}
              </span>
              <span className="text-sm font-medium text-[#5A7263]">ไร่</span>
            </div>
          </div>
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDF6E8] text-[#2D7A31]"
            aria-hidden="true"
          >
            <LandPlot className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-xs text-[#647B6D] tabular-nums truncate">
          {kpis.plotsWithArea > 0
            ? `เฉลี่ย ${kpis.averageAreaRai.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ไร่/แปลง · จาก ${kpis.plotsWithArea.toLocaleString('th-TH')} แปลง`
            : 'ไม่พบข้อมูลขนาดพื้นที่ในตัวกรองที่เลือก'}
        </p>
      </article>

      {/* KPI 3: ต้นทุนค่าแรงงานเฉลี่ย (บาท/ไร่) */}
      <article className="rounded-2xl border border-[#E2EAE5] bg-white p-5 shadow-[0_1px_3px_rgba(18,78,42,0.05)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#516B5B]">
              ต้นทุนค่าแรงงานเฉลี่ย
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-display text-3xl font-bold tracking-tight text-[#B57614] tabular-nums">
                {kpis.laborPlotCount > 0
                  ? kpis.averageLaborCost.toLocaleString('th-TH')
                  : '—'}
              </span>
              <span className="text-sm font-medium text-[#5A7263] whitespace-nowrap">
                บาท/ไร่
              </span>
            </div>
          </div>
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FBF4E2] text-[#B57614]"
            aria-hidden="true"
          >
            <Coins className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-xs text-[#647B6D] tabular-nums truncate">
          {kpis.laborPlotCount > 0
            ? `ช่วง ${kpis.minLaborCost.toLocaleString('th-TH')}–${kpis.maxLaborCost.toLocaleString('th-TH')} บาท/ไร่ · ${kpis.laborPlotCount.toLocaleString('th-TH')} แปลง`
            : 'ไม่มีข้อมูลต้นทุนค่าแรงงานในตัวกรองที่เลือก'}
        </p>
      </article>

      {/* KPI 4: จำนวนพื้นที่เป้าหมาย */}
      <article className="rounded-2xl border border-[#E2EAE5] bg-white p-5 shadow-[0_1px_3px_rgba(18,78,42,0.05)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#516B5B]">
              จำนวนพื้นที่เป้าหมาย
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-display text-3xl font-bold tracking-tight text-[#7A5434] tabular-nums">
                {kpis.provinceCount > 0
                  ? kpis.provinceCount.toLocaleString('th-TH')
                  : '0'}
              </span>
              <span className="text-sm font-medium text-[#5A7263]">จังหวัด</span>
            </div>
          </div>
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5EFE7] text-[#7A5434]"
            aria-hidden="true"
          >
            <MapPinned className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-xs text-[#647B6D] tabular-nums truncate">
          ครอบคลุม {kpis.districtCount.toLocaleString('th-TH')} อำเภอ ·{' '}
          {kpis.subdistrictCount.toLocaleString('th-TH')} ตำบล
        </p>
      </article>
    </section>
  );
}
