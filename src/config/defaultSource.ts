/**
 * Permanently locked public Google Sheets CSV endpoints (Admin-Locked Public Mode).
 * Primary endpoint uses Google Visualization CSV feed; fallback uses standard Sheets CSV export.
 */
export const LOCKED_PRIMARY_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1rxduQdZPWbxlToQOayTn2_z8cMrW-0WWKRXcFyYMG9Q/gviz/tq?tqx=out:csv&gid=1874202512';

export const LOCKED_FALLBACK_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1rxduQdZPWbxlToQOayTn2_z8cMrW-0WWKRXcFyYMG9Q/export?format=csv&gid=1874202512';

export const DEFAULT_PROJECT_TITLE = 'ZONING 2570 | กรมส่งเสริมการเกษตร';

export const AUTO_REFRESH_24H_MS = 86_400_000 as const;

export const DEFAULT_AUTO_REFRESH_SEC = 86400 as const;

export function formatRefreshRemaining(seconds: number): string {
  const safeSec = Math.max(0, Math.round(seconds));
  if (safeSec >= 3600) {
    const hrs = Math.floor(safeSec / 3600);
    const mins = Math.floor((safeSec % 3600) / 60);
    return mins > 0 ? `${hrs} ชม. ${mins} น.` : `${hrs} ชม.`;
  }
  if (safeSec >= 60) {
    return `${Math.ceil(safeSec / 60)} น.`;
  }
  return `${safeSec} วิ`;
}
