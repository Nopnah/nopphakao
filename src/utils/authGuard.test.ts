import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isEmailAllowed,
  mapFirebaseAuthError,
  UNAUTHORIZED_EMAIL_MESSAGE,
} from './authGuard';

test('isEmailAllowed allows any account when ALLOWED_EMAILS is empty', () => {
  assert.equal(isEmailAllowed('officer@doae.go.th', []), true);
  assert.equal(isEmailAllowed('anyone@gmail.com', []), true);
  assert.equal(isEmailAllowed(null, []), true);
});

test('isEmailAllowed enforces case-insensitive trimmed allowlist when emails are specified', () => {
  const allowlist = ['Admin@DOAE.go.th', '  staff.zoning@gmail.com  '];

  assert.equal(isEmailAllowed('admin@doae.go.th', allowlist), true);
  assert.equal(isEmailAllowed('  STAFF.ZONING@GMAIL.COM ', allowlist), true);
  assert.equal(isEmailAllowed('outsider@gmail.com', allowlist), false);
  assert.equal(isEmailAllowed('', allowlist), false);
  assert.equal(isEmailAllowed(null, allowlist), false);
  assert.equal(isEmailAllowed(undefined, allowlist), false);
});

test('mapFirebaseAuthError returns clear Thai messages for common Firebase Auth errors', () => {
  assert.ok(
    mapFirebaseAuthError({ code: 'auth/popup-closed-by-user' }).includes('ปิดหน้าต่าง')
  );
  assert.ok(
    mapFirebaseAuthError({ code: 'auth/popup-blocked' }).includes('บล็อกหน้าต่างป๊อปอัป')
  );
  assert.ok(
    mapFirebaseAuthError({ code: 'auth/unauthorized-domain' }).includes(
      'auth/unauthorized-domain'
    )
  );
  assert.ok(
    mapFirebaseAuthError({ code: 'auth/network-request-failed' }).includes('เครือข่าย')
  );
  assert.ok(mapFirebaseAuthError(new Error('unknown')).includes('ไม่สามารถเข้าสู่ระบบได้'));
  assert.equal(
    UNAUTHORIZED_EMAIL_MESSAGE,
    'บัญชีนี้ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบ กรุณาติดต่อผู้ดูแลโครงการ'
  );
});
