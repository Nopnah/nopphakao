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

async function fetchCsvThroughProxy(targetUrl: string): Promise<ParsedTable> {
  const proxyUrl = `/api/fetch-source?url=${encodeURIComponent(targetUrl)}`;
  const res = await fetch(proxyUrl, { cache: 'no-store' });

  if (!res.ok) {
    let errMessage = `ดึงข้อมูลไม่สำเร็จ (HTTP ${res.status})`;
    try {
      const errJson = (await res.json()) as { message?: string };
      if (errJson.message) errMessage = errJson.message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(errMessage);
  }

  const contentType = res.headers.get('content-type') || '';
  const bodyText = await res.text();
  const table = parseTextPayload(bodyText, contentType);

  if (table.headers.length === 0) {
    throw new Error('ไม่พบหัวคอลัมน์หรือข้อมูลใน Google Sheets');
  }

  return table;
}

/**
 * Fetches live responses from the locked Google Sheets CSV URL.
 * Automatically falls back to the export CSV URL if the primary gviz feed fails.
 */
export async function fetchLockedGoogleSheetCsv(): Promise<FetchResult> {
  try {
    const table = await fetchCsvThroughProxy(LOCKED_PRIMARY_CSV_URL);
    return {
      table,
      sourceTitle: DEFAULT_PROJECT_TITLE,
      usedFallback: false,
    };
  } catch (primaryErr) {
    try {
      const table = await fetchCsvThroughProxy(LOCKED_FALLBACK_CSV_URL);
      return {
        table,
        sourceTitle: DEFAULT_PROJECT_TITLE,
        usedFallback: true,
      };
    } catch (fallbackErr) {
      const msg =
        fallbackErr instanceof Error
          ? fallbackErr.message
          : primaryErr instanceof Error
            ? primaryErr.message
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
