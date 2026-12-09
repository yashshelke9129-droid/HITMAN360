"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Database,
  Gauge,
  Info,
  LayoutDashboard,
  Menu,
  RefreshCw,
  ShieldCheck,
  Target,
  Trophy,
  Zap,
  Users,
  Award,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HitmanLoader } from "@/components/HitmanLoader";
import {
  AreaChartSkeleton,
  DonutChartSkeleton,
  InningsListSkeleton,
  KpiSkeletonGrid,
  LegendSkeletonList,
  TableSkeleton,
} from "@/components/DashboardSkeletons";

const API_BASE = "/api/proxy";

const FORMAT_COLORS: Record<string, string> = {
  Test: "#153b32",
  ODI: "#16845a",
  T20I: "#d6a52c",
  T20: "#c7464b",
  "First-class": "#315c80",
  "List A": "#8b9b43",
  Other: "#87919a",
};

const FORMAT_ORDER = ["Test", "ODI", "T20I", "T20"];

interface Player {
  player_id: number;
  full_name: string;
  display_name: string | null;
  date_of_birth: string | null;
  country: string | null;
  batting_style: string | null;
  bowling_style: string | null;
  playing_role: string | null;
  cricsheet_id: string;
}

interface ProfileResponse {
  player: Player;
  data_source: string;
  coverage_note: string;
}

interface FormatStat {
  match_format: string;
  matches_with_player_activity: number;
  batting_innings: number;
  runs: number;
  balls_faced: number;
  not_outs: number;
  highest_score: number;
  batting_average: number | null;
  strike_rate: number | null;
  fours: number;
  sixes: number;
  centuries: number;
  fifties: number;
  ducks: number;
  bowling_innings: number;
  balls_bowled: number;
  runs_conceded: number;
  wickets: number;
  bowling_average: number | null;
  economy_rate: number | null;
  catches: number;
  stumpings: number;
  run_outs: number;
}

interface SummaryResponse {
  player: string;
  registry_id: string;
  data_source: string;
  coverage: string;
  formats: FormatStat[];
}

interface YearRow {
  year: number;
  match_format: string;
  matches_with_player_activity: number;
  batting_innings: number;
  runs: number;
  balls_faced: number;
  fours: number;
  sixes: number;
}

interface YearsResponse {
  player: string;
  yearly_performance: YearRow[];
}

interface CompetitionRow {
  match_format: string;
  competition: string;
  matches_with_player_activity: number;
  batting_innings: number;
  runs: number;
  fours: number;
  sixes: number;
}

interface CompetitionsResponse {
  player: string;
  competitions: CompetitionRow[];
}

interface TopInningsRow {
  match_id: number;
  match_date: string | null;
  match_format: string;
  season: string | null;
  competition: string;
  venue: string;
  innings_number: number;
  runs: number;
  balls_faced: number;
  fours: number;
  sixes: number;
  is_not_out: boolean;
  dismissal_kind: string | null;
  strike_rate: number | null;
}

interface TopInningsResponse {
  player: string;
  top_innings: TopInningsRow[];
}

interface RecentMatch {
  match_id: number;
  source_match_id: string | null;
  match_date: string | null;
  match_format: string;
  season: string | null;
  competition: string | null;
  venue: string | null;
  city: string | null;
  team_a: string | null;
  team_b: string | null;
  winner: string | null;
  result_description: string | null;
  match_status: string;
}

interface RecentMatchesResponse {
  player: string;
  matches: RecentMatch[];
}

interface DashboardData {
  profile: ProfileResponse | null;
  summary: SummaryResponse | null;
  years: YearsResponse | null;
  competitions: CompetitionsResponse | null;
  topInnings: TopInningsResponse | null;
  recentMatches: RecentMatchesResponse | null;
}

const DASHBOARD_CACHE_KEY = "hitman360.dashboard.cache.v1";
const DASHBOARD_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const EMPTY_DASHBOARD_DATA: DashboardData = {
  profile: null,
  summary: null,
  years: null,
  competitions: null,
  topInnings: null,
  recentMatches: null,
};

function readDashboardCache(): DashboardData | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(DASHBOARD_CACHE_KEY);
    if (!raw) return null;

    const cached = JSON.parse(raw) as {
      savedAt?: number;
      data?: Partial<DashboardData>;
    };

    const isExpired =
      typeof cached.savedAt !== "number" ||
      Date.now() - cached.savedAt > DASHBOARD_CACHE_TTL_MS ||
      Date.now() < cached.savedAt;

    if (isExpired || !cached.data || typeof cached.data !== "object") {
      window.localStorage.removeItem(DASHBOARD_CACHE_KEY);
      return null;
    }

    return { ...EMPTY_DASHBOARD_DATA, ...cached.data };
  } catch {
    return null;
  }
}

function writeDashboardCache<K extends keyof DashboardData>(
  key: K,
  value: DashboardData[K],
): void {
  if (typeof window === "undefined") return;

  try {
    const current = readDashboardCache() ?? EMPTY_DASHBOARD_DATA;
    const next = { ...current, [key]: value } as DashboardData;

    window.localStorage.setItem(
      DASHBOARD_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), data: next }),
    );
  } catch {
    // Storage may be unavailable in private browsing or restricted environments.
  }
}

function hasCompleteDashboardData(data: DashboardData): boolean {
  return Object.values(data).every((value) => value !== null);
}

const NAV_ITEMS = [
  { id: "overview", label: "Command Center", icon: LayoutDashboard },
  { id: "formats", label: "Career Formats", icon: BarChart3 },
  { id: "comparison", label: "Player Comparison", icon: Users, href: "/player-comparison" },
  { id: "archive", label: "Match Archive", icon: CalendarDays, href: "/match-archive" },
  { id: "records", label: "Records & Venues", icon: Trophy, href: "/records" },
  { id: "shot-lab", label: "Scoring Lab", icon: Target, href: "/scoring-lab" },
  { id: "biomechanics", label: "3D Stance Lab", icon: Activity, href: "/biomechanics" },
  { id: "performance-lab", label: "Performance Lab", icon: Gauge, href: "/performance-lab" },
  { id: "data-quality", label: "Data Quality & Coverage", icon: Database, href: "/data-quality" },
  { id: "ai-insights", label: "Performance Insights", icon: Award },
];

const numberFormat = new Intl.NumberFormat("en-IN");

function num(value: number | null | undefined): number {
  return Number(value ?? 0);
}

function formatNumber(value: number | null | undefined): string {
  return numberFormat.format(num(value));
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "Date unavailable";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

async function fetchApi<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "GET",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${path}: HTTP ${response.status} ${body.slice(0, 180)}`);
  }

  return (await response.json()) as T;
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; name?: string; color?: string }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{label}</div>
      {payload.map((item, index) => (
        <div className="chart-tooltip-value" key={`${item.name}-${index}`}>
          {item.name ? `${item.name}: ` : ""}
          {formatNumber(item.value)}
        </div>
      ))}
    </div>
  );
}

function Sidebar({
  activeSection,
  mobileOpen,
  onClose,
  onNavigate,
  connected,
}: {
  activeSection: string;
  mobileOpen: boolean;
  onClose: () => void;
  onNavigate: (id: string) => void;
  connected: boolean;
}) {
  return (
    <>
      {mobileOpen && <button className="fixed inset-0 z-40 bg-black/60 md:hidden" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">H360</div>
          <div>
            <div className="brand-name">HITMAN 360</div>
            <div className="brand-sub">CAREER INTELLIGENCE</div>
          </div>
        </div>

        <div className="nav-label">Workspace</div>
        <nav className="nav-list" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const content = (
              <>
                <Icon />
                <span>{item.label}</span>
                {active && <ChevronRight size={14} className="ml-auto" />}
              </>
            );
            return item.href ? (
              <Link
                className={`nav-item ${active ? "active" : ""}`}
                key={item.id}
                href={item.href}
              >
                {content}
              </Link>
            ) : (
              <button
                className={`nav-item ${active ? "active" : ""}`}
                key={item.id}
                onClick={() => onNavigate(item.id)}
              >
                {content}
              </button>
            );
          })}
        </nav>

        <div className="nav-spacer" />

        <div className="sidebar-note">
          <div className="sidebar-note-title">
            <span className="source-dot" style={{ background: connected ? "#45d6a0" : "#f5b85c" }} />
            {connected ? "Historical data connected" : "API connection pending"}
          </div>
          <div className="sidebar-note-copy">
            Source: Cricsheet Men&apos;s JSON. Statistics represent available dataset coverage, not a guaranteed complete career record.
          </div>
        </div>
        <div className="sidebar-footer">
          <span>H360 / V1.0</span>
          <span>BY YASH SHELKE</span>
        </div>
      </aside>
    </>
  );
}

function KpiCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Activity;
}) {
  return (
    <div className="kpi-card">
      <div className="kpi-top">
        <span>{label}</span>
        <span className="kpi-icon"><Icon size={15} /></span>
      </div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-foot">{detail}</div>
    </div>
  );
}

function PanelTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="panel-head">
      <div>
        <h3 className="panel-title">{title}</h3>
        <div className="panel-subtitle">{subtitle}</div>
      </div>
    </div>
  );
}

export default function Home() {
  const [data, setData] = useState<DashboardData>({
    profile: null,
    summary: null,
    years: null,
    competitions: null,
    topInnings: null,
    recentMatches: null,
  });
  const [loading, setLoading] = useState(true);
  const [minLoaderElapsed, setMinLoaderElapsed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [apiErrors, setApiErrors] = useState<string[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const [chartFormat, setChartFormat] = useState("ALL");

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    // Update each section as soon as its own request completes instead of
    // waiting for the slowest API request before rendering any new data.
    const requests = await Promise.allSettled([
      fetchApi<ProfileResponse>("/api/career/profile").then((value) => {
        writeDashboardCache("profile", value);
        setData((previous) => ({ ...previous, profile: value }));
        return value;
      }),
      fetchApi<SummaryResponse>("/api/career/summary").then((value) => {
        writeDashboardCache("summary", value);
        setData((previous) => ({ ...previous, summary: value }));
        return value;
      }),
      fetchApi<YearsResponse>("/api/career/years").then((value) => {
        writeDashboardCache("years", value);
        setData((previous) => ({ ...previous, years: value }));
        return value;
      }),
      fetchApi<CompetitionsResponse>("/api/career/competitions").then((value) => {
        writeDashboardCache("competitions", value);
        setData((previous) => ({ ...previous, competitions: value }));
        return value;
      }),
      fetchApi<TopInningsResponse>("/api/career/top-innings?limit=8").then((value) => {
        writeDashboardCache("topInnings", value);
        setData((previous) => ({ ...previous, topInnings: value }));
        return value;
      }),
      fetchApi<RecentMatchesResponse>("/api/matches/recent?limit=8").then((value) => {
        writeDashboardCache("recentMatches", value);
        setData((previous) => ({ ...previous, recentMatches: value }));
        return value;
      }),
    ]);

    const errors = requests.flatMap((result) =>
      result.status === "rejected"
        ? [
            result.reason instanceof Error
              ? result.reason.message
              : String(result.reason),
          ]
        : [],
    );

    setApiErrors(errors);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    const cached = readDashboardCache();

    if (cached) {
      setData(cached);

      const complete = hasCompleteDashboardData(cached);
      setLoading(!complete);

      // A complete cache is shown immediately and refreshed in the background.
      // A partial cache keeps skeletons only for the sections still missing.
      void loadData(complete);
      return;
    }

    void loadData();
  }, [loadData]);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinLoaderElapsed(true), 750);
    return () => window.clearTimeout(timer);
  }, []);

  const showIntroLoader = loading && !minLoaderElapsed;

  const formats = data.summary?.formats ?? [];
  const yearRows = data.years?.yearly_performance ?? [];
  const competitionRows = data.competitions?.competitions ?? [];
  const topInnings = data.topInnings?.top_innings ?? [];
  const recentMatches = data.recentMatches?.matches ?? [];

  const totals = useMemo(() => {
    const battingFormats = formats;
    const runs = battingFormats.reduce((sum, row) => sum + num(row.runs), 0);
    const matches = battingFormats.reduce((sum, row) => sum + num(row.matches_with_player_activity), 0);
    const centuries = battingFormats.reduce((sum, row) => sum + num(row.centuries), 0);
    const fifties = battingFormats.reduce((sum, row) => sum + num(row.fifties), 0);
    const innings = battingFormats.reduce((sum, row) => sum + num(row.batting_innings), 0);
    const notOuts = battingFormats.reduce((sum, row) => sum + num(row.not_outs), 0);
    const dismissed = Math.max(0, innings - notOuts);
    const average = dismissed > 0 ? runs / dismissed : 0;
    return { runs, matches, centuries, fifties, average, innings };
  }, [formats]);

  const yearlyChart = useMemo(() => {
    const grouped = new Map<number, { year: number; runs: number; matches: number }>();
    yearRows
      .filter((row) => chartFormat === "ALL" || row.match_format === chartFormat)
      .forEach((row) => {
        const existing = grouped.get(row.year) ?? { year: row.year, runs: 0, matches: 0 };
        existing.runs += num(row.runs);
        existing.matches += num(row.matches_with_player_activity);
        grouped.set(row.year, existing);
      });
    return Array.from(grouped.values()).sort((a, b) => a.year - b.year);
  }, [yearRows, chartFormat]);

  const formatChart = useMemo(
    () => formats
      .filter((row) => num(row.runs) > 0)
      .sort((a, b) => FORMAT_ORDER.indexOf(a.match_format) - FORMAT_ORDER.indexOf(b.match_format))
      .map((row) => ({
        format: row.match_format,
        runs: num(row.runs),
        matches: num(row.matches_with_player_activity),
        color: FORMAT_COLORS[row.match_format] ?? "#91a4bd",
      })),
    [formats],
  );

  const sortedCompetitions = useMemo(
    () => [...competitionRows].sort((a, b) => num(b.runs) - num(a.runs)).slice(0, 7),
    [competitionRows],
  );

  const connected = Boolean(data.summary && data.profile);

  const handleNav = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setMobileOpen(false);
  };

  return (
    <div className="app-shell">
      <HitmanLoader visible={showIntroLoader} statusText="Loading Rohit Sharma career analytics..." />
      <Sidebar
        activeSection={activeSection}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onNavigate={handleNav}
        connected={connected}
      />

      <main className="main-area">
        <header className="topbar">
          <div className="flex items-center gap-3">
            <button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu size={17} />
            </button>
            <div className="breadcrumb">HITMAN 360 <span className="mx-2 text-slate-600">/</span> <strong>Command Center</strong></div>
          </div>
          <div className="top-actions">
            <div className={`status-pill ${connected ? "" : "offline"}`}>
              {connected ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
              {connected ? "Data connected" : "API offline"}
            </div>
            <button className="icon-button" onClick={() => void loadData(true)} disabled={refreshing} aria-label="Refresh dashboard" title="Refresh dashboard">
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            </button>
          </div>
        </header>

        <div className="content-wrap">
          <div className="page-heading" id="overview">
            <div>
              <div className="eyebrow"><span className="eyebrow-signal" /> PLAYER PERFORMANCE INTELLIGENCE <span className="eyebrow-index">/ 01</span></div>
              <h1 className="page-title">Command <span>Center</span></h1>
              <p className="page-description">A data-led view of Rohit Sharma&apos;s recorded cricket career and match performances.</p>
            </div>
            <button className="refresh-button" onClick={() => void loadData(true)} disabled={refreshing}>
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
              Refresh data
            </button>
          </div>

          {apiErrors.length > 0 && (
            <div className="error-banner">
              <div className="font-bold">Some dashboard data could not be loaded.</div>
              <div className="mt-1">{apiErrors.join(" | ")}</div>
              <div className="mt-1">Check that FastAPI is running at {API_BASE}, then use Refresh data.</div>
            </div>
          )}

          <section className="athlete-stage" aria-label="Rohit Sharma player performance profile">
            <div className="athlete-stage-rail">
              <span className="athlete-stage-index">H360 / ATHLETE PROFILE 001</span>
              <span className="athlete-stage-source"><i /> ARCHIVE CONNECTED · CRICSHEET</span>
            </div>
            <div className="athlete-stage-main">
              <div className="athlete-stage-copy">
                <div className="athlete-stage-kicker"><span>INDIA</span><span className="athlete-kicker-divider" /> OPENING BATTER <span className="athlete-kicker-divider" /> RIGHT-HAND BAT</div>
                <div className="athlete-stage-title">ROHIT<br /><em>SHARMA</em></div>
                <p className="athlete-stage-description">A career performance dossier. Explore batting output, format splits, scoring behaviour and match-by-match records from the imported historical archive.</p>
                <div className="athlete-stage-actions">
                  <a href="#career-snapshot" className="athlete-primary-action">EXPLORE PERFORMANCE <span>↗</span></a>
                  <span className="athlete-registry">REGISTRY ID <strong>740742EF</strong></span>
                </div>
              </div>
              <div className="athlete-stage-portrait" aria-label="Rohit Sharma portrait">
                <div className="athlete-portrait-coordinate">19°N / 72°E · INDIA</div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/Hitman.jpg" alt="Rohit Sharma in India cricket colours" width="440" height="520" fetchPriority="high" />
                <div className="athlete-portrait-caption"><span>PLAYER DOSSIER</span><strong>THE HITMAN</strong></div>
                <div className="athlete-portrait-watermark">45</div>
              </div>
              <div className="athlete-stage-scoreboard">
                <div className="scoreboard-heading"><span>CAREER INDEX</span><span>01 / 03</span></div>
                <div className="scoreboard-stat scoreboard-stat-primary"><span>RUNS RECORDED</span><strong>{formatNumber(totals.runs)}</strong><small>ACROSS IMPORTED FORMATS</small></div>
                <div className="scoreboard-stat"><span>MATCH APPEARANCES</span><strong>{formatNumber(totals.matches)}</strong></div>
                <div className="scoreboard-stat"><span>CENTURIES</span><strong>{formatNumber(totals.centuries)}</strong></div>
                <div className="scoreboard-stat"><span>BATTING AVERAGE</span><strong>{totals.average.toFixed(2)}</strong></div>
                <div className="scoreboard-foot"><span className="scoreboard-live-dot" /> DATASET-BASED PERFORMANCE</div>
              </div>
            </div>
            <div className="athlete-stage-bottom">
              <span><b>01</b> CAREER OVERVIEW</span><span><b>02</b> FORMAT INTELLIGENCE</span><span><b>03</b> MATCH ARCHIVE</span>
              <span className="athlete-stage-bottom-note">SOURCE COVERAGE · NOT A COMPLETE OFFICIAL CAREER CLAIM</span>
            </div>
          </section>

          <div className="telemetry-strip" aria-label="Dashboard system information">
            <div><span className="telemetry-pulse" /><span>ANALYTICS ENGINE</span><strong>READY</strong></div>
            <div><span>PLAYER REGISTRY</span><strong>740742EF</strong></div>
            <div><span>DATA SOURCE</span><strong>CRICSHEET MEN&apos;S JSON</strong></div>
            <div><span>CAREER COVERAGE</span><strong>IMPORTED RECORDS</strong></div>
          </div>

          <section className="section-block" id="career-snapshot" aria-label="Career key performance indicators">
            <div className="section-head">
              <div>
                <h3 className="section-title">Career snapshot</h3>
                <div className="section-caption">Aggregated across the formats available in this dataset</div>
              </div>
              <span className="text-[9px] font-bold tracking-[.12em] text-slate-500">HISTORICAL COVERAGE</span>
            </div>
            {loading && formats.length === 0 ? (
              <KpiSkeletonGrid count={4} />
            ) : (
              <div className="kpi-grid">
                <KpiCard label="Runs recorded" value={formatNumber(totals.runs)} detail="Across imported match formats" icon={Activity} />
                <KpiCard label="Match appearances" value={formatNumber(totals.matches)} detail="Matches with recorded player activity" icon={CalendarDays} />
                <KpiCard label="Centuries" value={formatNumber(totals.centuries)} detail={`${formatNumber(totals.fifties)} half-centuries`} icon={Trophy} />
                <KpiCard label="Batting average" value={totals.average.toFixed(2)} detail={`${formatNumber(totals.innings)} recorded batting innings`} icon={Gauge} />
              </div>
            )}
          </section>

          <section className="section-block" id="formats">
            <div className="section-head">
              <div>
                <h3 className="section-title">Format performance</h3>
                <div className="section-caption">Runs, appearances and batting output by recorded match format</div>
              </div>
              <span className="section-link">CAREER BREAKDOWN</span>
            </div>
            <div className="format-grid">
              {formats.length === 0 && loading ? (
                Array.from({ length: 4 }).map((_, index) => <div className="format-card h-[130px]" key={index}><div className="skeleton h-3 w-20" /><div className="skeleton mt-5 h-7 w-28" /><div className="skeleton mt-3 h-2 w-full" /></div>)
              ) : formats.length === 0 ? (
                <div className="panel col-span-full empty-state">No format statistics returned by the API.</div>
              ) : formats.map((row) => {
                const maxRuns = Math.max(...formats.map((item) => num(item.runs)), 1);
                const color = FORMAT_COLORS[row.match_format] ?? "#91a4bd";
                return (
                  <div className="format-card" key={row.match_format}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="format-name">{row.match_format.toUpperCase()}</div>
                      <span className="h-2 w-2 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
                    </div>
                    <div className="format-runs">{formatNumber(row.runs)}</div>
                    <div className="format-meta"><span>{formatNumber(row.matches_with_player_activity)} matches</span><span>Avg {num(row.batting_average).toFixed(2)}</span></div>
                    <div className="format-bar"><div className="format-bar-fill" style={{ width: `${(num(row.runs) / maxRuns) * 100}%`, background: color }} /></div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="section-block">
            <div className="two-column">
              <div className="panel">
                <div className="panel-head">
                  <div>
                    <h3 className="panel-title">Runs through the years</h3>
                    <div className="panel-subtitle">Annual runs aggregated from the imported innings records</div>
                  </div>
                  <select className="mini-select" value={chartFormat} onChange={(event) => setChartFormat(event.target.value)} aria-label="Filter performance chart by format">
                    <option value="ALL">All formats</option>
                    <option value="ODI">ODI</option>
                    <option value="Test">Test</option>
                    <option value="T20I">T20I</option>
                    <option value="T20">T20</option>
                  </select>
                </div>
                <div className="chart-wrap">
                  {loading && yearlyChart.length === 0 ? (
                    <AreaChartSkeleton />
                  ) : yearlyChart.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={yearlyChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                        <defs>
                          <linearGradient id="runsGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#238453" stopOpacity={0.34} />
                            <stop offset="95%" stopColor="#238453" stopOpacity={0.015} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#dfe7dd" strokeDasharray="3 5" vertical={false} />
                        <XAxis dataKey="year" tick={{ fill: "#7a877d", fontSize: 9 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: "#7a877d", fontSize: 9 }} axisLine={false} tickLine={false} />
                        <Tooltip content={<CustomTooltip />} />
                        <Area type="monotone" dataKey="runs" name="Runs" stroke="#1c6948" strokeWidth={2.3} fill="url(#runsGradient)" activeDot={{ r: 4, fill: "#e3b43f", stroke: "#12365a", strokeWidth: 2 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : <div className="empty-state">No yearly performance data available.</div>}
                </div>
              </div>

              <div className="panel">
                <PanelTitle title="Runs by format" subtitle="Share of runs in the imported dataset" />
                <div className="format-chart-layout">
                  <div className="donut-wrap">
                    {loading && formatChart.length === 0 ? (
                      <DonutChartSkeleton />
                    ) : formatChart.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={formatChart} dataKey="runs" nameKey="format" innerRadius={51} outerRadius={75} paddingAngle={4} stroke="none">
                            {formatChart.map((entry) => <Cell key={entry.format} fill={entry.color} />)}
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : <div className="empty-state">No format data</div>}
                  </div>
                  {loading && formatChart.length === 0 ? (
                    <LegendSkeletonList rows={4} />
                  ) : (
                    <div className="legend-list">
                      {formatChart.map((entry) => (
                        <div className="legend-row" key={entry.format}>
                          <div className="legend-left"><span className="legend-swatch" style={{ background: entry.color }} /><span>{entry.format}</span></div>
                          <span className="legend-value">{formatNumber(entry.runs)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="section-block" id="competitions">
            <div className="section-head">
              <div>
                <h3 className="section-title">Competition intelligence</h3>
                <div className="section-caption">Competition labels supplied by the historical source</div>
              </div>
              <span className="section-link">TOP COMPETITIONS</span>
            </div>
            <div className="panel">
              {loading && sortedCompetitions.length === 0 ? (
                <TableSkeleton rows={5} cols={7} />
              ) : sortedCompetitions.length > 0 ? (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Competition</th><th>Format</th><th>Matches</th><th>Innings</th><th>Runs</th><th>4s</th><th>6s</th></tr></thead>
                    <tbody>
                      {sortedCompetitions.map((row, index) => (
                        <tr key={`${row.competition}-${row.match_format}-${index}`}>
                          <td className="table-primary">{row.competition}</td>
                          <td><span className="format-tag">{row.match_format}</span></td>
                          <td>{formatNumber(row.matches_with_player_activity)}</td>
                          <td>{formatNumber(row.batting_innings)}</td>
                          <td className="table-number">{formatNumber(row.runs)}</td>
                          <td>{formatNumber(row.fours)}</td>
                          <td>{formatNumber(row.sixes)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <div className="empty-state">No competition records available.</div>}
            </div>
            <div className="notice mt-3"><Info size={14} /><span>The T20 category can include franchise and domestic T20 competitions; it should not be interpreted as IPL-only statistics. Competition coverage depends on the source archive.</span></div>
          </section>

          <section className="section-block" id="matches">
            <div className="two-column">
              <div className="panel">
                <PanelTitle title="Highest batting innings" subtitle="Top innings in the imported Cricsheet records" />
                <div className="innings-list">
                  {loading && topInnings.length === 0 ? (
                    <InningsListSkeleton rows={5} />
                  ) : topInnings.length > 0 ? topInnings.slice(0, 7).map((row, index) => (
                    <div className="innings-row" key={`${row.match_id}-${row.innings_number}`}>
                      <div className="innings-rank">{String(index + 1).padStart(2, "0")}</div>
                      <div className="min-w-0">
                        <div className="innings-opponent">{row.competition || row.match_format} <span className="text-slate-600">·</span> {row.venue || "Venue unavailable"}</div>
                        <div className="innings-details">{formatDate(row.match_date)} · {row.match_format} · {row.balls_faced} balls · {row.fours} fours · {row.sixes} sixes</div>
                      </div>
                      <div className="innings-score">{row.runs}{row.is_not_out ? "*" : ""}<small>SR {num(row.strike_rate).toFixed(1)}</small></div>
                    </div>
                  )) : <div className="empty-state">No innings available.</div>}
                </div>
              </div>

              <div className="panel">
                <PanelTitle title="Recent match archive" subtitle="Latest matches in the available dataset" />
                <div className="innings-list">
                  {loading && recentMatches.length === 0 ? (
                    <InningsListSkeleton rows={5} />
                  ) : recentMatches.length > 0 ? recentMatches.slice(0, 7).map((match) => (
                    <div className="innings-row" key={match.match_id}>
                      <div className="innings-rank"><CalendarDays size={14} /></div>
                      <div className="min-w-0">
                        <div className="innings-opponent">{match.team_a || "Team A"} vs {match.team_b || "Team B"}</div>
                        <div className="innings-details">{formatDate(match.match_date)} · {match.match_format} · {match.venue || "Venue unavailable"}</div>
                      </div>
                      <div className="text-right"><span className="format-tag">{match.match_format}</span><small className="mt-2 block max-w-[115px] truncate text-[8px] text-slate-500">{match.competition || "Competition"}</small></div>
                    </div>
                  )) : <div className="empty-state">No match records available.</div>}
                </div>
              </div>
            </div>
          </section>

          <section className="section-block" id="shot-lab">
            <div className="section-head">
              <div><h3 className="section-title">Scoring Lab</h3><div className="section-caption">Ball-by-ball scoring outcomes and limited-overs phase analysis</div></div>
              <Link href="/scoring-lab" className="section-link">OPEN SCORING LAB <ChevronRight size={13} className="inline" /></Link>
            </div>
            <div className="coming-card">
              <div className="coming-icon"><Target size={18} /></div>
              <div><div className="coming-title">Explore scoring patterns</div><div className="coming-copy">Compare dot balls, running runs, boundaries and over phases from recorded deliveries. Spatial shot coordinates are not included in the source data, so no invented wagon wheel is shown.</div></div>
            </div>
          </section>

          <section className="section-block" id="ai-insights">
            <div className="section-head">
              <div><h3 className="section-title">Performance Insights</h3><div className="section-caption">Transparent observations calculated from the imported career records</div></div>
              <span className="section-link">DATA-DERIVED</span>
            </div>
            <div className="kpi-grid">
              <div className="panel">
                <div className="panel-subtitle">TOP RUN-SCORING FORMAT</div>
                <div className="kpi-value">{formats.slice().sort((a, b) => num(b.runs) - num(a.runs))[0]?.match_format ?? "—"}</div>
                <div className="kpi-foot">{formatNumber(formats.slice().sort((a, b) => num(b.runs) - num(a.runs))[0]?.runs)} recorded runs</div>
              </div>
              <div className="panel">
                <div className="panel-subtitle">MOST PRODUCTIVE YEAR</div>
                <div className="kpi-value">{yearRows.length ? (() => { const years = new Map<number, number>(); yearRows.forEach((row) => years.set(row.year, (years.get(row.year) ?? 0) + num(row.runs))); return Array.from(years.entries()).sort((a,b) => b[1]-a[1])[0]?.[0] ?? "—"; })() : "—"}</div>
                <div className="kpi-foot">{yearRows.length ? (() => { const years = new Map<number, number>(); yearRows.forEach((row) => years.set(row.year, (years.get(row.year) ?? 0) + num(row.runs))); return formatNumber(Array.from(years.values()).sort((a,b) => b-a)[0]); })() : "No yearly data"} runs in source records</div>
              </div>
              <div className="panel">
                <div className="panel-subtitle">BOUNDARY RUN CONTRIBUTION</div>
                <div className="kpi-value">{totals.runs ? `${(((formats.reduce((sum,row)=>sum + num(row.fours)*4 + num(row.sixes)*6,0))/totals.runs)*100).toFixed(1)}%` : "—"}</div>
                <div className="kpi-foot">{formatNumber(formats.reduce((sum,row)=>sum + num(row.fours)*4 + num(row.sixes)*6,0))} runs from recorded fours and sixes</div>
              </div>
              <div className="panel">
                <div className="panel-subtitle">TOP RECORDED INNINGS</div>
                <div className="kpi-value">{topInnings[0] ? `${topInnings[0].runs}${topInnings[0].is_not_out ? "*" : ""}` : "—"}</div>
                <div className="kpi-foot">{topInnings[0] ? `${topInnings[0].match_format} · ${formatDate(topInnings[0].match_date)}` : "No innings in source records"}</div>
              </div>
            </div>
            <div className="notice mt-3"><Info size={14} /><span>These are descriptive calculations, not machine-learning predictions. Their coverage is limited to the currently imported Cricsheet archive.</span></div>
          </section>

          <div className="notice mt-6"><ShieldCheck size={14} /><span>Data note: Dashboard values are computed from the currently imported Cricsheet Men&apos;s JSON records. Coverage may be incomplete for Rohit Sharma&apos;s full international, IPL and domestic career. Treat these as source-coverage statistics until cross-verified.</span></div>

          <footer className="footer">
            <span>HITMAN 360 · ROHIT SHARMA CAREER INTELLIGENCE · BY YASH SHELKE</span>
            <span>DATA SOURCE: CRICSHEET MEN&apos;S JSON · ODC-BY 1.0 ATTRIBUTION REQUIRED</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
