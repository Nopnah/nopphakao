import { parseCsv, normalizeJsonPayload, type ParsedTable } from '../utils/csv';
import {
  DEFAULT_PROJECT_TITLE,
  LOCKED_FALLBACK_CSV_URL,
  LOCKED_PRIMARY_CSV_URL,
} from '../config/defaultSource';

export interface FetchResult {
  table: ParsedTable;
  sourceTitle: string;
  usedFallback: boolean;
}

/**
 * Builds a direct Google Sheets fetch URL with a cache-busting query param.
 * Using a query param avoids custom Cache-Control headers that could trigger CORS preflights.
 */
export function buildDirectSheetFetchUrl(
  baseUrl: string,
  cacheBustTimestamp: number = Date.now()
): string {
  const url = new URL(baseUrl);
  url.searchParams.set('_t', String(cacheBustTimestamp));
  return url.toString();
}

/**
 * Fetches CSV/JSON directly from Google Sheets in the browser (Static Hosting / Vercel compatible).
 * Does not depend on any backend /api/* proxy route or runtime .env variables.
 */
async function fetchCsvDirect(targetUrl: string): Promise<ParsedTable> {
  const directUrl = buildDirectSheetFetchUrl(targetUrl);
  const res = await fetch(directUrl, {
    method: 'GET',
    mode: 'cors',
    credentials: 'omit',
  });

  if (!res.ok) {
    throw new Error(`ไม่สามารถดึงข้อมูลจาก Google Sheets ได้ (HTTP ${res.status})`);
  }

  const contentType = res.headers.get('content-type') || '';
  const bodyText = await res.text();

  // Detect Google Sign-In / HTML error page when Sheet sharing is restricted
  const trimmedLower = bodyText.trimStart().toLowerCase();
  if (
    contentType.includes('text/html') &&
    (trimmedLower.startsWith('<!doctype html') || trimmedLower.startsWith('<html'))
  ) {
    throw new Error(
      'Google Sheets ตอบกลับเป็นหน้าเว็บ HTML (กรุณาตรวจสอบสิทธิ์การแชร์ชีตเป็น "ทุกคนที่มีลิงก์สามารถดูได้")'
    );
  }

  // parseTextPayload -> parseCsv / normalizeJsonPayload automatically strips the 5 restricted PII columns
  const table = parseTextPayload(bodyText, contentType);

  if (table.headers.length === 0) {
    throw new Error('ไม่พบหัวคอลัมน์หรือข้อมูลใน Google Sheets');
  }

  return table;
}

/**
 * Fetches live responses directly from the hardcoded public Google Sheets CSV URL.
 * Primary feed uses /gviz/tq?tqx=out:csv; automatically falls back to /export?format=csv if needed.
 */
export async function fetchLockedGoogleSheetCsv(): Promise<FetchResult> {
  try {
    const table = await fetchCsvDirect(LOCKED_PRIMARY_CSV_URL);
    return {
      table,
      sourceTitle: DEFAULT_PROJECT_TITLE,
      usedFallback: false,
    };
  } catch (primaryErr) {
    try {
      const table = await fetchCsvDirect(LOCKED_FALLBACK_CSV_URL);
      return {
        table,
        sourceTitle: DEFAULT_PROJECT_TITLE,
        usedFallback: true,
      };
    } catch (fallbackErr) {
      const msg =
        primaryErr instanceof Error
          ? primaryErr.message
          : fallbackErr instanceof Error
            ? fallbackErr.message
            : 'ไม่สามารถเชื่อมต่อข้อมูล Google Sheets ได้';
      throw new Error(msg);
    }
  }
}

function parseTextPayload(text: string, contentType: string): ParsedTable {
  const trimmed = text.trimStart();
  if (
    contentType.includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[')
  ) {
    try {
      const json = JSON.parse(text);
      return normalizeJsonPayload(json);
    } catch {
      // Fall back to CSV parser if JSON parse fails
    }
  }
  return parseCsv(text);
}
