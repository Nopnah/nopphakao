import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  LogOut,
  MapPin,
  RefreshCw,
  Table2,
  User as UserIcon,
} from 'lucide-react';
import { formatRefreshRemaining } from '../config/defaultSource';
import type { RefreshIntervalSec } from './ConnectionBar';

export type DashboardTab = 'overview' | 'plots' | 'table';

export interface HeaderUserInfo {
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface HeaderProps {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  lastUpdated: Date | null;
  autoRefreshSec: RefreshIntervalSec;
  countdownSec: number;
  nextRefreshAt: Date | null;
  isRefreshing: boolean;
  onRefreshNow: () => void;
  user?: HeaderUserInfo | null;
  onSignOut?: () => void;
}

export const DOAE_LOGO_SRC = '/assets/aistudio/image_02a660ad.png';

function DoaeLogo() {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      data-testid="doae-logo-frame"
      className="relative inline-flex items-center justify-center shrink-0"
    >
      {/* แสงฟุ้งสีขาวทรงรีแนวนอน พอดีกับขนาดตัวอักษร DOAE ไม่ล้นไปทับข้อความ */}
      <div
        aria-hidden="true"
        className="absolute -inset-x-3 -inset-y-1.5 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 50% 50%, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.85) 48%, rgba(255,255,255,0.3) 72%, rgba(255,255,255,0) 100%)',
          filter: 'blur(6px)',
        }}
      />
      {/* กล่องครอปตัดขอบขาวบน-ล่างของรูปจัตุรัสออก เพื่อให้ตัวอักษร DOAE ใหญ่สมส่วน */}
      <div className="relative w-32 sm:w-40 md:w-48 h-11 sm:h-12 md:h-14 overflow-hidden flex items-center justify-center mix-blend-multiply">
        {imgError ? (
          <span className="font-display text-lg md:text-2xl font-bold tracking-wide text-[#124E2A] whitespace-nowrap">
            DOAE
          </span>
        ) : (
          <img
            src={DOAE_LOGO_SRC}
            alt="DOAE Logo"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-auto max-w-none object-contain select-none"
            style={{
              filter: 'brightness(1.04) contrast(1.06)',
            }}
          />
        )}
      </div>
    </div>
  );
}

function HeaderLandscapeArt() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 920 200"
      preserveAspectRatio="xMaxYMax slice"
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-full max-w-[920px] select-none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="hdrMountainBack" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#267342" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#124E2A" stopOpacity="0.18" />
        </linearGradient>
        <linearGradient id="hdrMountainMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2F854D" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#14532D" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id="hdrTerraceFront" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3F9A58" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#1B6035" stopOpacity="0.65" />
        </linearGradient>
        <radialGradient id="hdrSunGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F5DD8D" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#F5DD8D" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft morning sun glow behind eastern ridge */}
      <circle cx="760" cy="48" r="95" fill="url(#hdrSunGlow)" />

      {/* Distant mountain ridge */}
      <path
        d="M280 200L410 112C440 92 480 94 514 116L586 156L684 88C716 66 756 64 790 86L920 166V200H280Z"
        fill="url(#hdrMountainBack)"
      />

      {/* Midground rolling hills */}
      <path
        d="M360 200C430 148 518 124 606 138C692 152 770 112 850 102C876 99 900 103 920 112V200H360Z"
        fill="url(#hdrMountainMid)"
      />

      {/* Terraced agricultural contour layers */}
      <path
        d="M440 200C524 160 618 152 710 164C786 174 858 156 920 138V200H440Z"
        fill="url(#hdrTerraceFront)"
      />
      <path
        d="M488 188C572 162 664 160 752 172C818 181 874 170 920 156"
        stroke="#8ED186"
        strokeOpacity="0.34"
        strokeWidth="2"
      />
      <path
        d="M520 198C602 174 690 173 776 184C834 191 882 183 920 172"
        stroke="#C5E8B8"
        strokeOpacity="0.26"
        strokeWidth="1.6"
      />
      <path
        d="M420 174C498 148 584 142 668 152"
        stroke="#8ED186"
        strokeOpacity="0.24"
        strokeWidth="1.5"
      />

      {/* Modern agricultural greenhouse silhouette on right terrace */}
      <g opacity="0.62" transform="translate(758, 128)">
        {/* Arched greenhouse roof */}
        <path
          d="M6 34V18C6 7.5 18 2 34 2C50 2 62 7.5 62 18V34H6Z"
          fill="#2B7E47"
          stroke="#B9E4B0"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        {/* Structural ribs */}
        <path d="M20 4V34M34 2V34M48 4V34" stroke="#B9E4B0" strokeOpacity="0.38" strokeWidth="1.2" />
        <path d="M6 19H62" stroke="#B9E4B0" strokeOpacity="0.38" strokeWidth="1.2" />
        {/* Greenhouse entrance */}
        <rect x="28" y="21" width="12" height="13" rx="1.5" fill="#14532D" fillOpacity="0.7" />
        {/* Adjacent smaller tunnel greenhouse */}
        <path
          d="M68 34V22C68 15 76 11 86 11C96 11 104 15 104 22V34H68Z"
          fill="#246D3D"
          stroke="#B9E4B0"
          strokeOpacity="0.45"
          strokeWidth="1.3"
        />
        <path d="M80 12V34M92 12V34" stroke="#B9E4B0" strokeOpacity="0.3" strokeWidth="1.1" />
      </g>

      {/* Stylized orchard & agricultural trees */}
      <g opacity="0.68">
        {/* Left cluster */}
        <rect x="652" y="150" width="3.5" height="14" rx="1.5" fill="#114023" />
        <circle cx="653.8" cy="145" r="10.5" fill="#46A358" />
        <circle cx="647" cy="148" r="7" fill="#328748" />

        <rect x="676" y="155" width="3" height="12" rx="1.5" fill="#114023" />
        <circle cx="677.5" cy="151" r="8.5" fill="#5CB664" />

        <rect x="702" y="148" width="3.5" height="15" rx="1.5" fill="#114023" />
        <circle cx="703.8" cy="142" r="11" fill="#3B9350" />
        <circle cx="711" cy="146" r="7.5" fill="#54AE5E" />

        {/* Right edge trees */}
        <rect x="878" y="138" width="3.5" height="16" rx="1.5" fill="#114023" />
        <circle cx="879.8" cy="132" r="12" fill="#4CA75C" />
        <circle cx="888" cy="136" r="8" fill="#348A49" />
      </g>
    </svg>
  );
}

export function Header({
  activeTab,
  onTabChange,
  lastUpdated,
  autoRefreshSec,
  countdownSec,
  nextRefreshAt,
  isRefreshing,
  onRefreshNow,
  user,
  onSignOut,
}: HeaderProps) {
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.photoURL]);

  const userDisplayLabel =
    user?.displayName?.trim() || user?.email?.trim() || 'ผู้ใช้งานระบบ';
  const formattedLastUpdated = lastUpdated
    ? lastUpdated.toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'กำลังซิงค์...';

  const formattedNextRefresh = nextRefreshAt
    ? nextRefreshAt.toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const tabs: Array<{
    id: DashboardTab;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'overview', label: 'ภาพรวมข้อมูล', icon: LayoutDashboard },
    { id: 'plots', label: 'ข้อมูลรายแปลง', icon: MapPin },
    { id: 'table', label: 'ตารางข้อมูล', icon: Table2 },
  ];

  return (
    <header className="relative overflow-hidden border-b border-[#0E3F21] bg-gradient-to-r from-[#124E2A] via-[#165730] to-[#1B6035] text-white shadow-sm print:hidden">
      {/* Harmonious Agricultural Vector Landscape on the Right */}
      <HeaderLandscapeArt />

      {/* Subtle left-to-right readability scrim so title & tabs always keep WCAG AA contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#124E2A]/85 via-[#14532D]/45 to-transparent"
      />

      <div className="relative mx-auto max-w-[1440px] px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        {/* Top Row: DOAE Identity on Left, Real-time Status + Refresh on Right */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: DOAE Logo + 2-Line Project Title */}
          <div className="flex items-center gap-5 md:gap-6 min-w-0">
            <DoaeLogo />
            <div className="min-w-0 flex flex-col justify-center">
              <h1 className="font-display text-xl sm:text-2xl md:text-[26px] font-bold tracking-tight text-white leading-tight">
                ZONING 2570{' '}
                <span className="font-light text-emerald-200/80 mx-1">|</span>{' '}
                กรมส่งเสริมการเกษตร
              </h1>
              <p className="text-xs sm:text-sm text-emerald-50/90 mt-1 leading-snug max-w-2xl">
                โครงการปรับเพิ่มผลิตภาพการใช้ประโยชน์ที่ดินและทรัพยากรตามแผนที่เกษตรเพื่อการบริหารจัดการเชิงรุก
                ปี 2570
              </p>
            </div>
          </div>

          {/* Right: Top User Profile + Sign Out row, cleanly separated from Auto-Refresh + Manual Refresh row */}
          <div className="flex flex-col gap-2.5 lg:items-end shrink-0">
            {user && onSignOut && (
              <div
                data-testid="header-user-controls"
                className="flex flex-wrap items-center gap-2 sm:gap-2.5"
              >
                <div
                  title={user.email ?? userDisplayLabel}
                  className="inline-flex max-w-[230px] sm:max-w-[260px] items-center gap-2 rounded-xl border border-white/20 bg-[#0E3F21]/55 px-2.5 py-1.5 backdrop-blur-xs"
                >
                  {user.photoURL && !avatarError ? (
                    <img
                      src={user.photoURL}
                      alt={userDisplayLabel}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="h-7 w-7 shrink-0 rounded-full border border-white/40 object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/15 text-emerald-100"
                    >
                      <UserIcon className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-xs font-semibold text-white">
                      {userDisplayLabel}
                    </p>
                    {user.displayName && user.email && (
                      <p className="truncate text-[11px] text-emerald-100/80">
                        {user.email}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="sign-out-btn"
                  onClick={onSignOut}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/30 bg-[#0D3A1F]/65 px-3.5 py-1.5 text-xs font-semibold text-emerald-50 hover:border-red-200/60 hover:bg-red-600/85 hover:text-white active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D55D]"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>ออกจากระบบ</span>
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <div
                data-testid="header-realtime-status"
                className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl border border-[#E6DFC5] bg-[#FAF7EB] px-3.5 py-2 text-xs font-medium text-[#164A29] shadow-xs tabular-nums"
              >
                <span>อัปเดตล่าสุด {formattedLastUpdated}</span>
                <span aria-hidden="true" className="text-[#8FA896]">
                  ·
                </span>
                {autoRefreshSec > 0 ? (
                  <span className="text-[#2D7A31] font-semibold">
                    อัปเดตอัตโนมัติใน {formatRefreshRemaining(countdownSec)}
                    {formattedNextRefresh ? (
                      <span className="hidden sm:inline font-normal text-[#4E6B59]">
                        {' '}
                        (รอบถัดไป {formattedNextRefresh} น.)
                      </span>
                    ) : null}
                  </span>
                ) : (
                  <span className="text-[#6B7E72] font-medium">ปิดอัปเดตอัตโนมัติ</span>
                )}
              </div>

              <button
                type="button"
                data-testid="manual-refresh-btn"
                onClick={onRefreshNow}
                disabled={isRefreshing}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-white/35 bg-white/15 px-4 py-2 text-xs sm:text-sm font-semibold text-white backdrop-blur-xs hover:bg-white/25 active:scale-[0.99] disabled:opacity-60 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D55D]"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isRefreshing ? 'กำลังอัปเดต...' : 'รีเฟรชข้อมูลทันที'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Row: Concise Rounded Navigation Tabs */}
        <nav
          aria-label="เมนูหลัก"
          role="tablist"
          className="mt-4 flex flex-wrap items-center gap-2 sm:gap-2.5 pt-3 border-t border-white/15"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`panel-${tab.id}`}
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 sm:gap-2 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D55D] ${
                  isActive
                    ? 'bg-gradient-to-r from-[#34964B] to-[#56B257] font-semibold text-white shadow-sm ring-1 ring-white/30'
                    : 'border border-white/35 bg-[#104324]/45 font-medium text-white/90 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
