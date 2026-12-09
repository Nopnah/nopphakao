/**
 * Data Sanitization utility for stripping personally identifiable and restricted
 * fields before data enters application state, search, charts, map popups, or exports.
 *
 * Restricted categories:
 * 1. National ID (เลขบัตรประชาชน)
 * 2. Phone number (เบอร์โทรศัพท์)
 * 3. House number (บ้านเลขที่)
 * 4. Moo / Village number (หมู่ / หมู่ที่ / หมู่บ้าน) — without matching ข้อมูล or หมวดหมู่
 * 5. Land tenure / title deed (ประเภทการถือครองที่ดิน / เอกสารสิทธิ์)
 */

const ID_CARD_PATTERN =
  /เลขบัตร|บัตรประชาชน|เลขประจำตัว\s*ประชาชน|รหัสประจำตัว|id[\s_-]*card/i;

const PHONE_PATTERN =
  /เบอร์โทร|โทรศัพท์|เบอร์ติดต่อ|มือถือ|(?<![a-z])phone(?![a-z])|(?<![a-z])tel(?:ephone)?(?![a-z])/i;

const HOUSE_NUMBER_PATTERN = /บ้านเลขที่|เลขที่บ้าน/i;

const LAND_TENURE_PATTERN =
  /ถือครอง|ประเภท\s*การถือครอง|เอกสารสิทธิ์|เอกสารสิทธิ|สิทธิ์ในที่ดิน|สิทธิในที่ดิน/i;

function stripLeadingSectionNumber(header: string): string {
  return header
    .trim()
    .replace(/\s*\(\d+\)\s*$/, '') // duplicate suffix like " (2)"
    .replace(/^(?:ข้อ\s*)?(?:\(\d+\)|\d+(?:\.\d+)*\.?)\s*/i, '')
    .trim();
}

function isMooHeader(rawHeader: string): boolean {
  const cleaned = stripLeadingSectionNumber(rawHeader);
  if (!cleaned) return false;

  // Guard against false positives such as "ข้อมูล..." or "หมวดหมู่..."
  const withoutSafeWords = cleaned.replace(/หมวดหมู่|ข้อมูล/g, ' ').trim();
  if (!withoutSafeWords) return false;

  // Direct match for "หมู่ที่" or "หมู่บ้าน" (safe because neither occurs in ข้อมูล/หมวดหมู่)
  if (/หมู่ที่|หมู่บ้าน/.test(withoutSafeWords)) {
    return true;
  }

  // Standalone "หมู่" (e.g. "หมู่", "1.2 หมู่", "หมู่ (หมู่ที่)", "หมู่ / ชุมชน")
  if (/^หมู่(?:\s*[\(\/\-].*)?$/.test(withoutSafeWords)) {
    return true;
  }

  // Standalone token "หมู่" separated by whitespace or punctuation
  if (/(?:^|[\s\/\-(\[])หมู่(?:$|[\s\/\-\)\]:])/.test(withoutSafeWords)) {
    return true;
  }

  return false;
}

export function isForbiddenHeader(header: string): boolean {
  const normalized = header.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!normalized) return false;

  if (ID_CARD_PATTERN.test(normalized)) return true;
  if (PHONE_PATTERN.test(normalized)) return true;
  if (HOUSE_NUMBER_PATTERN.test(normalized)) return true;
  if (LAND_TENURE_PATTERN.test(normalized)) return true;
  if (isMooHeader(normalized)) return true;

  return false;
}

export function sanitizeHeaders(headers: string[]): string[] {
  return headers.filter((h) => !isForbiddenHeader(h));
}

export function sanitizeParsedTable<
  T extends { headers: string[]; rows: Record<string, string>[] },
>(table: T): T {
  const allowedHeaders = sanitizeHeaders(table.headers);
  const sanitizedRows = table.rows.map((row) => {
    const cleanRow: Record<string, string> = {};
    for (const h of allowedHeaders) {
      cleanRow[h] = row[h] ?? '';
    }
    return cleanRow;
  });

  return {
    ...table,
    headers: allowedHeaders,
    rows: sanitizedRows,
  };
}
