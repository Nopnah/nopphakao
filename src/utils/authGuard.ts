export const UNAUTHORIZED_EMAIL_MESSAGE =
  'บัญชีนี้ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบ กรุณาติดต่อผู้ดูแลโครงการ';

/**
 * Checks whether an authenticated user's email is allowed to access the dashboard.
 * - When allowedEmails is empty ([]), any authenticated Google account is permitted.
 * - When allowedEmails has entries, email matching is case-insensitive and trimmed.
 */
export function isEmailAllowed(
  email: string | null | undefined,
  allowedEmails: readonly string[]
): boolean {
  const normalizedList = allowedEmails
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  if (normalizedList.length === 0) {
    return true;
  }

  const normalizedEmail = (email ?? '').trim().toLowerCase();
  if (!normalizedEmail) {
    return false;
  }

  return normalizedList.includes(normalizedEmail);
}

/**
 * Converts Firebase Authentication error objects into clear, user-friendly Thai messages.
 */
export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'คุณปิดหน้าต่างเข้าสู่ระบบก่อนดำเนินการเสร็จสิ้น กรุณากดปุ่มเข้าสู่ระบบใหม่อีกครั้ง';
    case 'auth/cancelled-popup-request':
      return 'มีการเปิดหน้าต่างเข้าสู่ระบบซ้อนกัน กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
    case 'auth/popup-blocked':
      return 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปสำหรับเว็บไซต์นี้แล้วลองใหม่อีกครั้ง';
    case 'auth/unauthorized-domain':
      return 'โดเมนเว็บไซต์นี้ยังไม่ได้รับอนุญาตให้เข้าสู่ระบบ (auth/unauthorized-domain) กรุณาเพิ่มโดเมนนี้ใน Authorized domains ของ Firebase Console';
    case 'auth/network-request-failed':
      return 'ไม่สามารถเชื่อมต่อเครือข่ายได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้ง';
    case 'auth/operation-not-allowed':
      return 'ยังไม่ได้เปิดใช้งานการเข้าสู่ระบบด้วย Google ใน Firebase Console กรุณาติดต่อผู้ดูแลระบบ';
    case 'auth/user-disabled':
      return 'บัญชีผู้ใช้นี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลโครงการ';
    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found':
      return 'การตั้งค่า Firebase Authentication ไม่ถูกต้อง กรุณาตรวจสอบค่ากำหนดระบบ';
    default:
      return code
        ? `ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ (${code}) กรุณาลองใหม่อีกครั้ง`
        : 'ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง';
  }
}
