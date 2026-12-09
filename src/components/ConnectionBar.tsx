import { Database, Download, Printer, RefreshCw } from 'lucide-react';
import { formatRefreshRemaining } from '../config/defaultSource';

export type RefreshIntervalSec = 0 | 86400;

interface ConnectionBarProps {
  sourceTitle: string;
  autoRefreshSec: RefreshIntervalSec;
  onAutoRefreshChange: (sec: RefreshIntervalSec) => void;
  countdownSec: number;
  lastUpdated: Date | null;
  totalRows: number;
  isRefreshing: boolean;
  errorMessage: string | null;
  onRefreshNow: () => void;
  onExportCsv: () => void;
  onExportSummaryJson: () => void;
  onPrintReport: () => void;
}

export function ConnectionBar({
  sourceTitle,
  autoRefreshSec,
  onAutoRefreshChange,
  countdownSec,
  lastUpdated,
  totalRows,
  isRefreshing,
  errorMessage,
  onRefreshNow,
  onExportCsv,
  onExportSummaryJson,
  onPrintReport,
}: ConnectionBarProps) {
  const formattedLastUpdated = lastUpdated
    ? lastUpdated.toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';

  return (
    <section
      id="connection"
      aria-label="สถานะข้อมูลและการส่งออกรายงาน"
      className="rounded-xl border border-slate-200 bg-white print:hidden"
    >
      <div className="flex flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
            {sourceTitle}
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
            <span>อัปเดตล่าสุด {formattedLastUpdated}</span>
            <span aria-hidden="true">·</span>
            <span>{totalRows.toLocaleString('th-TH')} รายการ</span>
            {autoRefreshSec > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 font-medium">
                  รีเฟรชอัตโนมัติใน {formatRefreshRemaining(countdownSec)}
                </span>
              </>
            ) : (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500">ปิดอัปเดตอัตโนมัติ</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <label
              htmlFor="auto-refresh-select"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              Auto-refresh
            </label>
            <select
              id="auto-refresh-select"
              value={autoRefreshSec}
              onChange={(e) => onAutoRefreshChange(Number(e.target.value) as RefreshIntervalSec)}
              className="bg-transparent text-xs font-semibold text-slate-900 focus:outline-none cursor-pointer tabular-nums"
            >
              <option value={86400}>ทุก 24 ชั่วโมง</option>
              <option value={0}>ปิดไว้</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onRefreshNow}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>รีเฟรชข้อมูลทันที</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={totalRows === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ส่งออก CSV</span>
          </button>

          <button
            type="button"
            onClick={onExportSummaryJson}
            disabled={totalRows === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>สรุป JSON</span>
          </button>

          <button
            type="button"
            onClick={onPrintReport}
            disabled={totalRows === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>พิมพ์รายงาน</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rose-200 bg-rose-50 px-4 py-2.5 sm:px-6">
          <div role="alert" className="text-xs sm:text-sm text-rose-800">
            <strong className="font-semibold">ไม่สามารถดึงข้อมูลล่าสุดได้:</strong> {errorMessage}
          </div>
          <button
            type="button"
            onClick={onRefreshNow}
            disabled={isRefreshing}
            className="rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
          >
            ลองใหม่อีกครั้ง
          </button>
        </div>
      )}
    </section>
  );
}
