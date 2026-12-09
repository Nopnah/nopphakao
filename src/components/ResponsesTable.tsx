import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Eye,
  Printer,
  Table2,
} from 'lucide-react';
import {
  formatShortHeader,
  getRowFingerprint,
  parseFlexibleTimestamp,
  parseNumericValue,
  type DatasetProfile,
} from '../utils/analytics';
import type { RefreshIntervalSec } from './ConnectionBar';

const EMPTY_FINGERPRINT_SET: ReadonlySet<string> = new Set();

interface ResponsesTableProps {
  headers: string[];
  rows: Record<string, string>[];
  totalAllRows: number;
  profile: DatasetProfile;
  highlightedFingerprints?: ReadonlySet<string>;
  autoRefreshSec: RefreshIntervalSec;
  onAutoRefreshChange: (sec: RefreshIntervalSec) => void;
  onExportCsv: () => void;
  onExportSummaryJson: () => void;
  onPrintReport: () => void;
  onSelectRow: (row: Record<string, string>) => void;
  onClearFilters: () => void;
}

export function ResponsesTable({
  headers,
  rows,
  totalAllRows,
  profile,
  highlightedFingerprints = EMPTY_FINGERPRINT_SET,
  autoRefreshSec,
  onAutoRefreshChange,
  onExportCsv,
  onExportSummaryJson,
  onPrintReport,
  onSelectRow,
  onClearFilters,
}: ResponsesTableProps) {
  const [sortCol, setSortCol] = useState<string>(profile.timestampColumn ?? '');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const columns = profile.previewColumns;

  const sortedRows = useMemo(() => {
    if (!sortCol) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const va = (a[sortCol] ?? '').trim();
      const vb = (b[sortCol] ?? '').trim();

      if (sortCol === profile.timestampColumn) {
        const da = parseFlexibleTimestamp(va)?.getTime() ?? 0;
        const db = parseFlexibleTimestamp(vb)?.getTime() ?? 0;
        return sortDir === 'asc' ? da - db : db - da;
      }

      const na = parseNumericValue(va);
      const nb = parseNumericValue(vb);
      if (na !== null && nb !== null) {
        return sortDir === 'asc' ? na - nb : nb - na;
      }

      return sortDir === 'asc'
        ? va.localeCompare(vb, 'th')
        : vb.localeCompare(va, 'th');
    });
    return copy;
  }, [rows, sortCol, sortDir, profile.timestampColumn]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sortedRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('desc');
    }
    setPage(1);
  };

  return (
    <section
      id="responses"
      data-testid="responses-table-section"
      aria-label="ตารางสรุปข้อมูลและส่งออกรายงาน"
      className="rounded-2xl border border-[#E2EAE5] bg-white shadow-[0_1px_3px_rgba(18,78,42,0.05)] overflow-hidden print:hidden"
    >
      {/* Unified Header + Report Export Toolbar */}
      <div className="flex flex-col gap-3.5 border-b border-[#E2EAE5] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1B6035]">
            <Table2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#14301F]">
              ตารางสรุปข้อมูลเกษตรกรและแปลงที่ดิน
            </h2>
            <p className="mt-0.5 text-xs text-[#5E7668] tabular-nums">
              แสดง {pageRows.length} จาก {sortedRows.length.toLocaleString('th-TH')} รายการ · ปกปิดข้อมูลส่วนบุคคล 5 ประเภทโดยอัตโนมัติ · คลิกดูข้อมูลเพื่อตรวจสอบรายละเอียด
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Auto-refresh interval selector */}
          <div className="flex items-center gap-1.5 rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-2.5 py-1.5">
            <label
              htmlFor="auto-refresh-select"
              className="text-xs font-medium text-[#516B5B] whitespace-nowrap"
            >
              Auto-refresh
            </label>
            <select
              id="auto-refresh-select"
              value={autoRefreshSec}
              onChange={(e) =>
                onAutoRefreshChange(Number(e.target.value) as RefreshIntervalSec)
              }
              className="bg-transparent text-xs font-semibold text-[#14301F] focus:outline-none cursor-pointer tabular-nums"
            >
              <option value={86400}>ทุก 24 ชั่วโมง</option>
              <option value={0}>ปิดไว้</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={totalAllRows === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B6035] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#124E2A] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ส่งออก CSV</span>
          </button>

          <button
            type="button"
            onClick={onExportSummaryJson}
            disabled={totalAllRows === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4E0D8] bg-white px-3 py-2 text-xs font-semibold text-[#17281E] hover:bg-[#F4F7F5] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Database className="h-3.5 w-3.5 text-[#2D7A31]" aria-hidden="true" />
            <span>สรุป JSON</span>
          </button>

          <button
            type="button"
            onClick={onPrintReport}
            disabled={totalAllRows === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4E0D8] bg-white px-3 py-2 text-xs font-semibold text-[#17281E] hover:bg-[#F4F7F5] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[#7A5434]" aria-hidden="true" />
            <span>พิมพ์รายงาน</span>
          </button>

          <div className="flex items-center gap-1.5 pl-1 text-xs">
            <label htmlFor="table-page-size" className="text-[#516B5B]">
              แถวต่อหน้า
            </label>
            <select
              id="table-page-size"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-xl border border-[#D4E0D8] bg-[#FAFDFB] px-2.5 py-1.5 font-semibold text-[#14301F] focus:border-[#1B6035] focus:outline-none cursor-pointer tabular-nums"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#14301F]">
            {totalAllRows === 0
              ? 'ยังไม่มีรายการคำตอบในแหล่งข้อมูลนี้'
              : 'ไม่พบข้อมูลที่ตรงกับเงื่อนไขการค้นหาหรือตัวกรอง'}
          </p>
          <p className="mt-1 text-xs text-[#5E7668]">
            {totalAllRows === 0
              ? 'กำลังซิงค์ข้อมูลจาก Google Sheets หรือกดปุ่ม "รีเฟรชข้อมูล" ด้านบน'
              : 'ลองปรับคำค้นหา ช่วงวันที่ หรือล้างตัวกรองเพื่อดูข้อมูลทั้งหมด'}
          </p>
          {totalAllRows > 0 && (
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-4 inline-flex items-center rounded-xl bg-[#1B6035] px-4 py-2 text-xs font-semibold text-white hover:bg-[#124E2A] cursor-pointer"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#E2EAE5] bg-[#F5F9F6] text-xs font-semibold text-[#3C5947]">
                  {columns.map((col) => (
                    <th key={col} className="whitespace-nowrap px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className="inline-flex items-center gap-1 hover:text-[#124E2A] cursor-pointer"
                      >
                        <span className="max-w-[180px] truncate" title={col}>
                          {formatShortHeader(col)}
                        </span>
                        <ArrowDownUp className="h-3 w-3 text-[#7E9687]" aria-hidden="true" />
                      </button>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right whitespace-nowrap">รายละเอียด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF4F0]">
                {pageRows.map((row, idx) => {
                  const isNumericCol = (col: string) =>
                    profile.numericColumns.includes(col);
                  const fp = getRowFingerprint(row, headers);
                  const isHighlighted = highlightedFingerprints.has(fp);
                  return (
                    <tr
                      key={`${fp}-${idx}`}
                      data-testid={isHighlighted ? 'highlighted-latest-row' : undefined}
                      className={
                        isHighlighted
                          ? 'bg-emerald-50/90 hover:bg-emerald-100/80 transition-colors border-l-[3px] border-l-[#1B6035]'
                          : 'hover:bg-[#F3F9F5] transition-colors'
                      }
                    >
                      {columns.map((col, colIdx) => (
                        <td
                          key={col}
                          className={`px-4 py-2.5 max-w-[240px] truncate text-[#22392B] ${
                            isNumericCol(col) || col === profile.timestampColumn
                              ? 'font-mono text-xs tabular-nums'
                              : ''
                          }`}
                          title={row[col] ?? ''}
                        >
                          {colIdx === 0 && isHighlighted ? (
                            <span className="inline-flex items-center gap-1.5 max-w-full">
                              <span
                                data-testid="table-new-badge"
                                className="shrink-0 rounded-md bg-[#1B6035] px-1.5 py-0.5 font-sans text-[10px] font-bold tracking-wide text-white"
                              >
                                ใหม่
                              </span>
                              <span className="truncate font-semibold text-[#124E2A]">
                                {row[col] || '—'}
                              </span>
                            </span>
                          ) : (
                            row[col] || '—'
                          )}
                        </td>
                      ))}
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectRow(row)}
                          aria-label={`ดูรายละเอียดคำตอบแถวที่ ${(safePage - 1) * pageSize + idx + 1}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D4E0D8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1B6035] hover:border-[#1B6035] hover:bg-[#EAF4EC] cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>ดูข้อมูล</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E2EAE5] px-5 py-3 text-xs text-[#516B5B] tabular-nums">
              <span>
                หน้า {safePage} จาก {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  aria-label="หน้าก่อนหน้า"
                  className="inline-flex items-center rounded-lg border border-[#D4E0D8] bg-white px-2.5 py-1.5 hover:bg-[#F4F7F5] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="หน้าถัดไป"
                  className="inline-flex items-center rounded-lg border border-[#D4E0D8] bg-white px-2.5 py-1.5 hover:bg-[#F4F7F5] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
