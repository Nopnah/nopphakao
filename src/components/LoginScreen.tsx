import { useState } from 'react';
import { AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { DOAE_LOGO_SRC } from './Header';

interface LoginScreenProps {
  isSigningIn: boolean;
  errorMessage: string | null;
  onGoogleSignIn: () => void;
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.39v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.33a7.2 7.2 0 0 1 0-4.66V6.58H1.39a12 12 0 0 0 0 10.84l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.39 6.58l4 3.09A7.15 7.15 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

function LoginBackdropArt() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 520"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] w-full select-none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="loginHillBack" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#267342" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#0E3E20" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id="loginHillMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2F854D" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#124E2A" stopOpacity="0.34" />
        </linearGradient>
        <linearGradient id="loginTerrace" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3F9A58" stopOpacity="0.44" />
          <stop offset="100%" stopColor="#155730" stopOpacity="0.62" />
        </linearGradient>
        <radialGradient id="loginSunGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F5DD8D" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#F5DD8D" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="1180" cy="235" r="150" fill="url(#loginSunGlow)" />

      {/* Distant mountain ridge */}
      <path
        d="M0 520L195 310C255 246 340 250 412 296L570 392L785 248C858 198 948 196 1025 242L1245 362L1440 274V520H0Z"
        fill="url(#loginHillBack)"
      />

      {/* Midground rolling hills */}
      <path
        d="M0 520C140 410 315 362 490 388C680 416 845 330 1055 304C1215 284 1345 308 1440 342V520H0Z"
        fill="url(#loginHillMid)"
      />

      {/* Terraced agricultural contours */}
      <path
        d="M0 520C205 438 430 418 665 446C925 478 1185 430 1440 382V520H0Z"
        fill="url(#loginTerrace)"
      />
      <path
        d="M110 492C330 434 565 426 805 454C1030 480 1245 452 1440 418"
        stroke="#8ED186"
        strokeOpacity="0.28"
        strokeWidth="2.2"
      />
      <path
        d="M240 515C460 462 695 458 935 484C1130 505 1295 486 1440 458"
        stroke="#C5E8B8"
        strokeOpacity="0.22"
        strokeWidth="1.8"
      />

      {/* Stylized greenhouse & orchard cluster on lower right */}
      <g opacity="0.5" transform="translate(1150, 368)">
        <path
          d="M10 56V30C10 12 30 3 56 3C82 3 102 12 102 30V56H10Z"
          fill="#2B7E47"
          stroke="#B9E4B0"
          strokeOpacity="0.5"
          strokeWidth="1.8"
        />
        <path
          d="M34 6V56M56 3V56M78 6V56M10 31H102"
          stroke="#B9E4B0"
          strokeOpacity="0.34"
          strokeWidth="1.4"
        />
        <rect x="46" y="34" width="20" height="22" rx="2" fill="#124E2A" fillOpacity="0.72" />
      </g>

      <g opacity="0.52">
        <rect x="180" y="422" width="5" height="22" rx="2" fill="#0F3C20" />
        <circle cx="182.5" cy="414" r="16" fill="#46A358" />
        <circle cx="172" cy="419" r="11" fill="#328748" />

        <rect x="216" y="430" width="4.5" height="19" rx="2" fill="#0F3C20" />
        <circle cx="218" cy="423" r="13" fill="#5CB664" />

        <rect x="1084" y="408" width="5" height="22" rx="2" fill="#0F3C20" />
        <circle cx="1086.5" cy="399" r="16" fill="#3B9350" />
        <circle cx="1097" cy="405" r="11.5" fill="#54AE5E" />
      </g>
    </svg>
  );
}

export function AuthLoadingScreen() {
  return (
    <div
      data-testid="auth-loading-screen"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#124E2A] via-[#165730] to-[#1B6035] px-4 text-white"
    >
      <LoginBackdropArt />
      <div className="relative z-10 flex flex-col items-center gap-4 rounded-3xl border border-white/15 bg-white/10 px-8 py-7 text-center backdrop-blur-md shadow-xl">
        <Loader2 className="h-9 w-9 animate-spin text-[#E6F4E9]" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-display text-base font-semibold tracking-tight text-white">
            กำลังตรวจสอบสิทธิ์การเข้าใช้งาน
          </p>
          <p className="text-xs text-emerald-100/85">
            ZONING 2570 | กรมส่งเสริมการเกษตร
          </p>
        </div>
      </div>
    </div>
  );
}

export function LoginScreen({
  isSigningIn,
  errorMessage,
  onGoogleSignIn,
}: LoginScreenProps) {
  const [logoError, setLogoError] = useState(false);

  return (
    <div
      data-testid="login-screen"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#124E2A] via-[#165730] to-[#1B6035] px-4 py-10"
    >
      {/* Subtle radial glow & Header-matched agricultural contour art */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#4BAE5A]/20 blur-3xl"
      />
      <LoginBackdropArt />

      <main className="relative z-10 w-full max-w-[500px]">
        <div className="rounded-3xl border border-white/25 bg-white px-7 py-9 sm:px-10 sm:py-10 shadow-[0_24px_60px_rgba(6,36,18,0.38)]">
          {/* DOAE Logo */}
          <div className="flex justify-center">
            <div className="flex h-16 w-48 items-center justify-center overflow-hidden">
              {logoError ? (
                <span className="font-display text-3xl font-bold tracking-wider text-[#124E2A]">
                  DOAE
                </span>
              ) : (
                <img
                  src={DOAE_LOGO_SRC}
                  alt="DOAE Logo"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-auto max-w-none object-contain select-none"
                />
              )}
            </div>
          </div>

          {/* Project Heading */}
          <div className="mt-5 text-center">
            <h1 className="font-display text-lg sm:text-[22px] font-bold tracking-tight text-[#124E2A] leading-snug">
              <span className="whitespace-nowrap">ZONING 2570</span>
              <span className="hidden sm:inline font-light text-[#84A98C] mx-2">|</span>
              <span className="block sm:inline whitespace-nowrap">กรมส่งเสริมการเกษตร</span>
            </h1>
            <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#4E6958]">
              โครงการปรับเพิ่มผลิตภาพการใช้ประโยชน์ที่ดินและทรัพยากรตามแผนที่เกษตรเพื่อการบริหารจัดการเชิงรุก
              ปี 2570
            </p>
          </div>

          <div className="my-6 h-px bg-[#E5EEE8]" />

          {/* Error Alert Banner */}
          {errorMessage && (
            <div
              role="alert"
              data-testid="login-error-alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs sm:text-sm text-red-800 leading-relaxed"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Google Sign-In Button */}
          <button
            type="button"
            data-testid="google-signin-btn"
            onClick={onGoogleSignIn}
            disabled={isSigningIn}
            className="group flex w-full min-h-[48px] items-center justify-center gap-3 rounded-xl border border-[#CBDAD0] bg-white px-5 py-3 text-sm sm:text-base font-semibold text-[#17281E] shadow-xs transition-all hover:border-[#1B6035]/50 hover:bg-[#F4FAF6] hover:shadow-sm active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6035] focus-visible:ring-offset-2"
          >
            {isSigningIn ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#1B6035]" aria-hidden="true" />
            ) : (
              <GoogleIcon />
            )}
            <span>{isSigningIn ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}</span>
          </button>

          {/* Privacy & Access Note */}
          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-[#F4F8F5] px-3.5 py-2.5 text-[11px] sm:text-xs text-[#4C6656]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#1B6035]" aria-hidden="true" />
            <span>กรุณายืนยันตัวตนด้วยบัญชี Google ก่อนเข้าดูข้อมูลโครงการ</span>
          </div>
        </div>
      </main>
    </div>
  );
}
