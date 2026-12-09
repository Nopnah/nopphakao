import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import { Header, type DashboardTab } from './components/Header';
import { AuthLoadingScreen, LoginScreen } from './components/LoginScreen';
import type { RefreshIntervalSec } from './components/ConnectionBar';
import { KpiStrip } from './components/KpiStrip';
import { FilterBar } from './components/FilterBar';
import { OldNewCropSplitSection } from './components/OldNewCropSplitSection';
import { CropPathwaySection } from './components/CropPathwaySection';
import { PlotMapSection } from './components/PlotMapSection';
import { LaborCostSection } from './components/LaborCostSection';
import { ChartsGrid } from './components/ChartsGrid';
import { ProductionMarketKnowledgeSection } from './components/ProductionMarketKnowledgeSection';
import { CostStructureSection } from './components/CostStructureSection';
import { ResponsesTable } from './components/ResponsesTable';
import { ResponseDetailDrawer } from './components/ResponseDetailDrawer';
import { PrintReportView } from './components/PrintReportView';
import { analyzeCropPathways } from './utils/agriAnalytics';
import {
  buildDistribution,
  computeNumericSummary,
  detectIncomingNewRows,
  filterDatasetRows,
  getRowFingerprint,
  profileDataset,
  type FilterState,
} from './utils/analytics';
import {
  isEmailAllowed,
  mapFirebaseAuthError,
  UNAUTHORIZED_EMAIL_MESSAGE,
} from './utils/authGuard';
import { toCsvString } from './utils/csv';
import { isForbiddenHeader, sanitizeHeaders } from './utils/sanitize';
import { fetchLockedGoogleSheetCsv, type FetchResult } from './services/dataFetcher';
import {
  DEFAULT_AUTO_REFRESH_SEC,
  DEFAULT_PROJECT_TITLE,
} from './config/defaultSource';

/**
 * กำหนดรายชื่ออีเมลที่ได้รับอนุญาตให้เข้าใช้งาน Dashboard:
 * - หากเป็นอาเรย์ว่าง ([]) = อนุญาตทุกบัญชี Google ที่เข้าสู่ระบบสำเร็จ
 * - หากระบุอีเมลในอาเรย์ = อนุญาตเฉพาะอีเมลที่ระบุเท่านั้น
 */
const ALLOWED_EMAILS: string[] = [];

type AuthStatus = 'checking' | 'unauthenticated' | 'authenticated';

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [sourceTitle, setSourceTitle] = useState(DEFAULT_PROJECT_TITLE);
  const [autoRefreshSec, setAutoRefreshSec] = useState<RefreshIntervalSec>(
    DEFAULT_AUTO_REFRESH_SEC
  );
  const [refreshCycleVersion, setRefreshCycleVersion] = useState(0);
  const [nextRefreshAt, setNextRefreshAt] = useState<Date | null>(() =>
    DEFAULT_AUTO_REFRESH_SEC > 0
      ? new Date(Date.now() + DEFAULT_AUTO_REFRESH_SEC * 1000)
      : null
  );
  const [countdownSec, setCountdownSec] = useState<number>(DEFAULT_AUTO_REFRESH_SEC);

  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [newArrivalAlert, setNewArrivalAlert] = useState<{
    count: number;
    timeLabel: string;
    latestFingerprint: string | null;
  } | null>(null);
  const [highlightedFingerprints, setHighlightedFingerprints] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [latestFocusRequest, setLatestFocusRequest] = useState<{
    fingerprint: string;
    nonce: number;
  } | null>(null);

  const [filters, setFilters] = useState<FilterState>({
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    columnFilters: {},
  });
  const [selectedRow, setSelectedRow] = useState<Record<string, string> | null>(null);

  const rowsRef = useRef<Record<string, string>[]>([]);
  rowsRef.current = rows;
  const headersRef = useRef<string[]>([]);
  headersRef.current = headers;

  const applyFetchResult = useCallback(
    (result: FetchResult, detectNewRows: boolean) => {
      const prevRows = rowsRef.current;
      const prevHeaders = headersRef.current;
      const nextHeaders = result.table.headers;
      const nextRows = result.table.rows;

      if (detectNewRows && prevRows.length > 0) {
        const prevFingerprints = prevRows.map((r) =>
          getRowFingerprint(r, prevHeaders.length > 0 ? prevHeaders : nextHeaders)
        );
        const nextProfile = profileDataset(nextHeaders, nextRows);
        const detection = detectIncomingNewRows(
          prevFingerprints,
          prevRows.length,
          nextRows,
          nextHeaders,
          nextProfile.timestampColumn
        );
        if (detection.addedCount > 0) {
          setHighlightedFingerprints(new Set(detection.newRowFingerprints));
          setNewArrivalAlert({
            count: detection.addedCount,
            timeLabel: new Date().toLocaleTimeString('th-TH', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
            latestFingerprint: detection.latestRowFingerprint,
          });
        }
      }

      setHeaders(nextHeaders);
      setRows(nextRows);
      setSourceTitle(result.sourceTitle || DEFAULT_PROJECT_TITLE);
      setLastUpdated(new Date());
      setErrorMessage(null);
    },
    []
  );

  const loadLockedSheet = useCallback(
    async (detectNew = false) => {
      setIsRefreshing(true);
      setErrorMessage(null);
      try {
        const result = await fetchLockedGoogleSheetCsv();
        applyFetchResult(result, detectNew);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการดึงข้อมูล Google Sheets';
        setErrorMessage(msg);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [applyFetchResult]
  );

  const resetDashboardState = useCallback(() => {
    setHeaders([]);
    setRows([]);
    setLastUpdated(null);
    setErrorMessage(null);
    setNewArrivalAlert(null);
    setHighlightedFingerprints(new Set());
    setLatestFocusRequest(null);
    setSelectedRow(null);
    setIsLoading(true);
    setIsRefreshing(false);
    setActiveTab('overview');
    setFilters({
      searchQuery: '',
      dateFrom: '',
      dateTo: '',
      columnFilters: {},
    });
  }, []);

  // Auth Guard: listen to Firebase auth state immediately before loading any dashboard data
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;

      if (!firebaseUser) {
        setAuthUser(null);
        setAuthStatus('unauthenticated');
        resetDashboardState();
        return;
      }

      if (!isEmailAllowed(firebaseUser.email, ALLOWED_EMAILS)) {
        resetDashboardState();
        setAuthUser(null);
        setAuthError(UNAUTHORIZED_EMAIL_MESSAGE);
        setAuthStatus('unauthenticated');
        try {
          await signOut(auth);
        } catch {
          // ignore sign-out error on unauthorized user cleanup
        }
        return;
      }

      setAuthError(null);
      setAuthUser(firebaseUser);
      setAuthStatus('authenticated');
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [resetDashboardState]);

  const handleGoogleSignIn = useCallback(async () => {
    if (isSigningIn) return;
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      if (!isEmailAllowed(credential.user.email, ALLOWED_EMAILS)) {
        resetDashboardState();
        setAuthUser(null);
        setAuthStatus('unauthenticated');
        setAuthError(UNAUTHORIZED_EMAIL_MESSAGE);
        await signOut(auth);
      }
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  }, [isSigningIn, resetDashboardState]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // Ensure local state still clears even if network fails during sign-out
    } finally {
      resetDashboardState();
      setAuthError(null);
      setAuthUser(null);
      setAuthStatus('unauthenticated');
    }
  }, [resetDashboardState]);

  // Initial load ONLY after user is authenticated & authorized
  useEffect(() => {
    if (authStatus !== 'authenticated' || !authUser) return;
    void loadLockedSheet(false);
  }, [authStatus, authUser, loadLockedSheet]);

  // Auto-refresh scheduler (24 hours = 86,400,000 ms by default), active only when authenticated
  useEffect(() => {
    if (authStatus !== 'authenticated' || !authUser) {
      return;
    }

    if (autoRefreshSec === 0) {
      setNextRefreshAt(null);
      setCountdownSec(0);
      return;
    }

    const intervalMs = autoRefreshSec * 1000;
    const targetEpoch = Date.now() + intervalMs;
    setNextRefreshAt(new Date(targetEpoch));
    setCountdownSec(autoRefreshSec);

    const refreshTimeout = window.setTimeout(() => {
      void loadLockedSheet(true).finally(() => {
        setRefreshCycleVersion((v) => v + 1);
      });
    }, intervalMs);

    // Update displayed remaining time once per minute without heavy per-second re-renders
    const displayTicker = window.setInterval(() => {
      const remaining = Math.max(0, Math.round((targetEpoch - Date.now()) / 1000));
      setCountdownSec(remaining);
    }, 60_000);

    return () => {
      window.clearTimeout(refreshTimeout);
      window.clearInterval(displayTicker);
    };
  }, [authStatus, authUser, autoRefreshSec, refreshCycleVersion, loadLockedSheet]);

  const handleRefreshNow = () => {
    if (isRefreshing || authStatus !== 'authenticated' || !authUser) return;
    void loadLockedSheet(true).finally(() => {
      setRefreshCycleVersion((v) => v + 1);
    });
  };

  const profile = useMemo(() => profileDataset(headers, rows), [headers, rows]);

  const filteredRows = useMemo(
    () => filterDatasetRows(rows, profile, filters),
    [rows, profile, filters]
  );

  const cropPathwayAnalysis = useMemo(
    () => analyzeCropPathways(headers, filteredRows),
    [headers, filteredRows]
  );

  const handleToggleChartFilter = (column: string, value: string) => {
    setFilters((prev) => {
      const current = prev.columnFilters[column];
      const nextFilters = { ...prev.columnFilters };
      if (current === value) {
        delete nextFilters[column];
      } else {
        nextFilters[column] = value;
      }
      return { ...prev, columnFilters: nextFilters };
    });
  };

  const handleExportCsv = () => {
    const safeHeaders = sanitizeHeaders(profile.activeHeaders);
    const csvContent = toCsvString(safeHeaders, filteredRows);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zoning2570-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSummaryJson = () => {
    const activeNumericCol =
      profile.numericColumns.find((c) => !isForbiddenHeader(c)) ?? null;

    const summaryPayload = {
      sourceTitle: DEFAULT_PROJECT_TITLE,
      exportedAt: new Date().toISOString(),
      totalResponses: filteredRows.length,
      numericSummary: computeNumericSummary(filteredRows, activeNumericCol),
      distributions: Object.fromEntries(
        [...profile.categoricalColumns, ...profile.multiSelectColumns]
          .filter((col) => !isForbiddenHeader(col))
          .slice(0, 6)
          .map((col) => [
            col,
            buildDistribution(
              filteredRows,
              col,
              profile.multiSelectColumns.includes(col),
              15
            ),
          ])
      ),
    };

    const blob = new Blob([JSON.stringify(summaryPayload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zoning2570-summary-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (authStatus === 'checking') {
    return <AuthLoadingScreen />;
  }

  if (authStatus !== 'authenticated' || !authUser) {
    return (
      <LoginScreen
        isSigningIn={isSigningIn}
        errorMessage={authError}
        onGoogleSignIn={() => void handleGoogleSignIn()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-[#17281E]">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        lastUpdated={lastUpdated}
        autoRefreshSec={autoRefreshSec}
        countdownSec={countdownSec}
        nextRefreshAt={nextRefreshAt}
        isRefreshing={isRefreshing}
        onRefreshNow={handleRefreshNow}
        user={{
          displayName: authUser.displayName,
          email: authUser.email,
          photoURL: authUser.photoURL,
        }}
        onSignOut={() => void handleSignOut()}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 space-y-5 print:p-0">
        {/* Error Alert Banner (if live Google Sheets fetch fails) */}
        {errorMessage && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAC5C2] bg-[#FDF3F2] px-4 py-3 text-xs sm:text-sm text-[#8F2822] print:hidden"
          >
            <div>
              <strong className="font-semibold">ไม่สามารถดึงข้อมูลล่าสุดได้:</strong>{' '}
              {errorMessage}
            </div>
            <button
              type="button"
              onClick={handleRefreshNow}
              disabled={isRefreshing}
              className="rounded-xl border border-[#DFB0AC] bg-white px-3 py-1.5 text-xs font-semibold text-[#8F2822] hover:bg-[#FCE8E6] disabled:opacity-50 cursor-pointer"
            >
              ลองใหม่อีกครั้ง
            </button>
          </div>
        )}

        {/* Real-time New Submission Notification */}
        {newArrivalAlert && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-3 rounded-2xl border border-[#BFE0C8] bg-[#ECF7EF] px-4 py-3 text-sm text-[#124E2A] print:hidden"
          >
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-[#1B6035] shrink-0" aria-hidden="true" />
              <span>
                ตรวจพบข้อมูลใหม่เข้ามาเพิ่ม{' '}
                <strong className="font-bold tabular-nums">
                  +{newArrivalAlert.count} รายการ
                </strong>{' '}
                เมื่อเวลา {newArrivalAlert.timeLabel}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {newArrivalAlert.latestFingerprint && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('plots');
                    setLatestFocusRequest({
                      fingerprint: newArrivalAlert.latestFingerprint!,
                      nonce: Date.now(),
                    });
                  }}
                  className="rounded-lg bg-[#124E2A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1B6035] cursor-pointer whitespace-nowrap"
                >
                  ดูรายการล่าสุด
                </button>
              )}
              <button
                type="button"
                onClick={() => setNewArrivalAlert(null)}
                aria-label="ปิดการแจ้งเตือนรายการใหม่"
                className="rounded-lg p-1 text-[#1B6035] hover:bg-[#DCF0E2] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Compact Shared Filter Bar Directly Below Header */}
        <FilterBar
          allRows={rows}
          filteredCount={filteredRows.length}
          profile={profile}
          filters={filters}
          onFiltersChange={setFilters}
        />

        {/* Tab 1: ภาพรวมข้อมูล (4 structured rows) */}
        {activeTab === 'overview' && (
          <div
            id="panel-overview"
            role="tabpanel"
            aria-labelledby="tab-overview"
            className="space-y-5 print:hidden"
          >
            {/* Row 1: 4 Equal KPI Cards */}
            <KpiStrip
              headers={headers}
              allRows={rows}
              filteredRows={filteredRows}
              isLoading={isLoading}
            />

            {/* Row 2 (Soil Suitability 100% Pill Bar) & Row 3 (Unified 2-Donut Card) */}
            <ChartsGrid
              headers={headers}
              filteredRows={filteredRows}
              activeColumnFilters={filters.columnFilters}
              onToggleFilter={handleToggleChartFilter}
            />

            {/* Row 4: Split Old Crop (4.1) & New Crop (5.1) Cards Side-by-Side */}
            {filteredRows.length > 0 && (
              <OldNewCropSplitSection
                analysis={cropPathwayAnalysis}
                activeColumnFilters={filters.columnFilters}
                onFilterByCrop={handleToggleChartFilter}
              />
            )}

            {/* Row 5: Full-Width Crop Transition Pathway Explorer (4.1 -> 5.1) */}
            {filteredRows.length > 0 && (
              <CropPathwaySection analysis={cropPathwayAnalysis} />
            )}

            {/* Row 6: 2x2 Grid — Soil Problems (4.3), Market Channels (4.6), New Crop Skills (5.3), Knowledge Transfer (5.4) */}
            <ProductionMarketKnowledgeSection
              headers={headers}
              filteredRows={filteredRows}
              activeColumnFilters={filters.columnFilters}
              onToggleFilter={handleToggleChartFilter}
            />

            {/* Row 7: Full-Width Card — Production Cost Structure Grouped Bar Chart (4.5, 4.5.1, 4.5.2, 4.5.3) */}
            <CostStructureSection
              headers={headers}
              filteredRows={filteredRows}
            />

            {/* Row 8: Average Labor Cost Breakdown */}
            {filteredRows.length > 0 && (
              <LaborCostSection
                headers={headers}
                filteredRows={filteredRows}
              />
            )}
          </div>
        )}

        {/* Tab 2: ข้อมูลรายแปลง (Large Interactive UTM Map + Boundary Panel + Plot Detail Card) */}
        {activeTab === 'plots' && (
          <div
            id="panel-plots"
            role="tabpanel"
            aria-labelledby="tab-plots"
            className="print:hidden"
          >
            <PlotMapSection
              headers={headers}
              allRows={rows}
              filteredRows={filteredRows}
              columnFilters={filters.columnFilters}
              highlightedFingerprints={highlightedFingerprints}
              latestFocusRequest={latestFocusRequest}
              onUpdateColumnFilters={(nextColumnFilters) =>
                setFilters((prev) => ({ ...prev, columnFilters: nextColumnFilters }))
              }
              onSelectPlotRow={setSelectedRow}
            />
          </div>
        )}

        {/* Tab 3: ตารางข้อมูล (Summary Table + Report Export Controls) */}
        {activeTab === 'table' && (
          <div
            id="panel-table"
            role="tabpanel"
            aria-labelledby="tab-table"
            className="print:hidden"
          >
            <ResponsesTable
              headers={headers}
              rows={filteredRows}
              totalAllRows={rows.length}
              profile={profile}
              highlightedFingerprints={highlightedFingerprints}
              autoRefreshSec={autoRefreshSec}
              onAutoRefreshChange={setAutoRefreshSec}
              onExportCsv={handleExportCsv}
              onExportSummaryJson={handleExportSummaryJson}
              onPrintReport={() => window.print()}
              onSelectRow={setSelectedRow}
              onClearFilters={() =>
                setFilters({
                  searchQuery: '',
                  dateFrom: '',
                  dateTo: '',
                  columnFilters: {},
                })
              }
            />
          </div>
        )}

        <PrintReportView
          sourceTitle={sourceTitle}
          lastUpdated={lastUpdated}
          filteredRows={filteredRows}
          profile={profile}
          selectedNumericCol=""
        />
      </main>

      <ResponseDetailDrawer
        row={selectedRow}
        headers={profile.activeHeaders}
        onClose={() => setSelectedRow(null)}
      />
    </div>
  );
}
