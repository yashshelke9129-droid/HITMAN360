"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  CircleDot,
  Database,
  RefreshCw,
  ShieldCheck,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
  Bar,
} from "recharts";
import { HitmanLoader } from "@/components/HitmanLoader";
import {
  AreaChartSkeleton,
  KpiSkeletonGrid,
  TableSkeleton,
} from "@/components/DashboardSkeletons";

type FormatName = "All" | "ODI" | "Test" | "T20I" | "T20";

type FormatStat = {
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
};

type YearStat = {
  year: number;
  match_format: string;
  matches_with_player_activity: number;
  batting_innings: number;
  runs: number;
  balls_faced: number;
  fours: number;
  sixes: number;
};

type SummaryResponse = {
  player: string;
  registry_id: string;
  data_source: string;
  coverage: string;
  formats: FormatStat[];
};

type YearsResponse = {
  player: string;
  yearly_performance: YearStat[];
};

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://hitman360-api-prod.onrender.com";

const FORMAT_OPTIONS: FormatName[] = [
  "All",
  "ODI",
  "Test",
  "T20I",
  "T20",
];

const FORMAT_COLORS: Record<string, string> = {
  Test: "#60a5fa",
  ODI: "#34d399",
  T20I: "#a78bfa",
  T20: "#fbbf24",
};

const number = (value: number | null | undefined) =>
  new Intl.NumberFormat("en-IN").format(Number(value || 0));

const decimal = (value: number | null | undefined) =>
  Number(value || 0).toFixed(2);

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-2xl border border-[#1e3a5a] bg-[#0d1d30] p-5 transition hover:border-[#3975a8]">
      <div className="flex items-center justify-between">
        <span className="text-sm text-[#8fa8c4]">{label}</span>
        <span className="rounded-xl border border-[#24496c] bg-[#102b47] p-2 text-[#72baff]">
          <Icon size={18} />
        </span>
      </div>
      <div className="mt-5 text-3xl font-bold tracking-tight text-white">
        {value}
      </div>
      <p className="mt-2 text-xs text-[#7892ad]">{detail}</p>
    </div>
  );
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name: string }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-[#285078] bg-[#071526] px-4 py-3 shadow-xl">
      <p className="mb-1 text-xs text-[#91a9c3]">{label}</p>
      {payload.map((item, index) => (
        <p key={index} className="text-sm font-semibold text-white">
          {item.name}: {number(item.value)}
        </p>
      ))}
    </div>
  );
}

export default function CareerFormatsPage() {
  const [selectedFormat, setSelectedFormat] =
    useState<FormatName>("All");

  const [summary, setSummary] =
    useState<FormatStat[]>([]);

  const [yearly, setYearly] =
    useState<YearStat[]>([]);

  const [loading, setLoading] = useState(true);
  const [minLoaderElapsed, setMinLoaderElapsed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setMinLoaderElapsed(true), 750);
    return () => window.clearTimeout(timer);
  }, []);

  const showIntroLoader = loading || !minLoaderElapsed;

  const loadData = useCallback(async () => {
    setError("");
    setRefreshing(true);

    try {
      const suffix =
        selectedFormat === "All"
          ? ""
          : `?format=${encodeURIComponent(selectedFormat)}`;

      const [summaryResponse, yearsResponse] = await Promise.all([
        fetch(`${API_BASE}/api/career/summary${suffix}`, {
          cache: "no-store",
        }),
        fetch(`${API_BASE}/api/career/years${suffix}`, {
          cache: "no-store",
        }),
      ]);

      if (!summaryResponse.ok) {
        throw new Error(
          `Career summary API returned ${summaryResponse.status}`
        );
      }

      if (!yearsResponse.ok) {
        throw new Error(
          `Year-wise API returned ${yearsResponse.status}`
        );
      }

      const summaryData: SummaryResponse =
        await summaryResponse.json();

      const yearsData: YearsResponse =
        await yearsResponse.json();

      setSummary(summaryData.formats || []);
      setYearly(yearsData.yearly_performance || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load career statistics."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedFormat]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totals = useMemo(() => {
    return summary.reduce(
      (acc, item) => {
        acc.runs += Number(item.runs || 0);
        acc.matches += Number(
          item.matches_with_player_activity || 0
        );
        acc.innings += Number(item.batting_innings || 0);
        acc.fours += Number(item.fours || 0);
        acc.sixes += Number(item.sixes || 0);
        acc.centuries += Number(item.centuries || 0);
        acc.fifties += Number(item.fifties || 0);
        acc.balls += Number(item.balls_faced || 0);
        acc.notOuts += Number(item.not_outs || 0);
        acc.wickets += Number(item.wickets || 0);
        return acc;
      },
      {
        runs: 0,
        matches: 0,
        innings: 0,
        fours: 0,
        sixes: 0,
        centuries: 0,
        fifties: 0,
        balls: 0,
        notOuts: 0,
        wickets: 0,
      }
    );
  }, [summary]);

  const totalDismissals = Math.max(
    totals.innings - totals.notOuts,
    0
  );

  const overallAverage =
    totalDismissals > 0
      ? totals.runs / totalDismissals
      : 0;

  const overallStrikeRate =
    totals.balls > 0
      ? (totals.runs / totals.balls) * 100
      : 0;

  const chartData = useMemo(() => {
    const grouped = new Map<
      number,
      { year: number; [key: string]: number }
    >();

    yearly.forEach((item) => {
      if (!item.year) return;

      if (!grouped.has(item.year)) {
        grouped.set(item.year, { year: item.year });
      }

      const entry = grouped.get(item.year)!;
      entry[item.match_format] = Number(item.runs || 0);
    });

    return Array.from(grouped.values()).sort(
      (a, b) => a.year - b.year
    );
  }, [yearly]);

  const visibleFormats =
    selectedFormat === "All"
      ? summary
      : summary.filter(
          (item) => item.match_format === selectedFormat
        );

  const formatColors = Object.keys(FORMAT_COLORS);

  return (
    <main className="career-format-shell min-h-screen bg-[#061321] text-white">
      <HitmanLoader visible={showIntroLoader} statusText="Loading career formats breakdown..." />
      <div className="mx-auto max-w-[1600px] px-5 py-7 lg:px-9">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#19324c] pb-6">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-[#70b8ff]">
              <Activity size={15} />
              HITMAN 360 / CAREER INTELLIGENCE
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/"
                className="flex items-center gap-1 text-sm text-[#91a9c3] hover:text-white"
              >
                <ChevronLeft size={16} />
                Command Center
              </Link>
              <span className="text-[#45617c]">/</span>
              <span className="text-sm font-semibold text-white">
                Career Formats
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">
              Career Formats
            </h1>

            <p className="mt-2 max-w-2xl text-sm text-[#8fa8c4]">
              Explore Rohit Sharma&apos;s recorded batting and
              bowling performance across cricket formats.
            </p>
          </div>

          <button
            onClick={loadData}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-xl border border-[#285078] bg-[#102b47] px-4 py-3 text-sm font-semibold text-[#b9ddff] transition hover:bg-[#173b60] disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh data
          </button>
        </header>

        <section className="mb-7 rounded-2xl border border-[#24496c] bg-gradient-to-r from-[#102e4d] via-[#0c2540] to-[#10203a] p-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#78bdff]">
                <Zap size={15} />
                Player performance intelligence
              </div>
              <h2 className="text-3xl font-black sm:text-4xl">
                ROHIT <span className="text-[#65b7ff]">SHARMA</span>
              </h2>
              <p className="mt-2 text-sm text-[#b1c8df]">
                India · Opening Batter · Right-hand Bat
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="flex items-center gap-2 rounded-full border border-[#315779] bg-[#0b2036] px-3 py-2 text-xs text-[#c3d9ed]">
                <ShieldCheck size={14} />
                Registry verified
              </span>
              <span className="flex items-center gap-2 rounded-full border border-[#315779] bg-[#0b2036] px-3 py-2 text-xs text-[#c3d9ed]">
                <Database size={14} />
                Cricsheet historical data
              </span>
            </div>
          </div>

          <p className="mt-5 max-w-3xl text-sm leading-6 text-[#91b0cf]">
            Statistics represent the matches and player innings
            available in the imported Cricsheet dataset. They
            should not be interpreted as guaranteed complete
            career totals.
          </p>
        </section>

        <section className="mb-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Select format</h2>
              <p className="mt-1 text-xs text-[#829bb5]">
                Filter all career statistics and charts
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {FORMAT_OPTIONS.map((format) => (
                <button
                  key={format}
                  onClick={() => setSelectedFormat(format)}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    selectedFormat === format
                      ? "border-[#4b9ee9] bg-[#17436a] text-white shadow-[0_0_18px_rgba(60,150,230,0.18)]"
                      : "border-[#203b56] bg-[#0b1b2c] text-[#91a9c3] hover:border-[#396b98] hover:text-white"
                  }`}
                >
                  {format}
                </button>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <div className="mb-6 rounded-xl border border-[#8c4b39] bg-[#291d1b] p-4 text-sm text-[#ffc09d]">
            <strong>Unable to load career data.</strong>
            <p className="mt-1">{error}</p>
            <p className="mt-2 text-xs">
              Check that FastAPI is running at {API_BASE}.
            </p>
          </div>
        )}

        {loading ? (
          <div className="space-y-6">
            <KpiSkeletonGrid count={4} />
            <div className="grid gap-6 xl:grid-cols-2">
              <div className="rounded-2xl border border-[#19324c] bg-[#0b1b2c] p-5">
                <div className="skeleton mb-4 h-4 w-44" />
                <div className="h-64">
                  <AreaChartSkeleton />
                </div>
              </div>
              <div className="rounded-2xl border border-[#19324c] bg-[#0b1b2c] p-5">
                <div className="skeleton mb-4 h-4 w-44" />
                <div className="h-64">
                  <AreaChartSkeleton />
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-[#19324c] bg-[#0b1b2c] p-5">
              <TableSkeleton rows={5} cols={7} />
            </div>
          </div>
        ) : (
          <>
            <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Runs recorded"
                value={number(totals.runs)}
                detail="Runs in selected dataset coverage"
                icon={Activity}
              />
              <MetricCard
                label="Match appearances"
                value={number(totals.matches)}
                detail="Matches with recorded player activity"
                icon={CalendarDays}
              />
              <MetricCard
                label="Batting average"
                value={decimal(overallAverage)}
                detail={`${number(totals.innings)} batting innings`}
                icon={Target}
              />
              <MetricCard
                label="Strike rate"
                value={decimal(overallStrikeRate)}
                detail={`${number(totals.balls)} balls faced`}
                icon={Zap}
              />
            </section>

            <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Centuries"
                value={number(totals.centuries)}
                detail="Recorded scores of 100 or more"
                icon={Trophy}
              />
              <MetricCard
                label="Half-centuries"
                value={number(totals.fifties)}
                detail="Recorded scores from 50 to 99"
                icon={Award}
              />
              <MetricCard
                label="Boundary fours"
                value={number(totals.fours)}
                detail="Recorded fours"
                icon={ArrowUpRight}
              />
              <MetricCard
                label="Boundary sixes"
                value={number(totals.sixes)}
                detail="Recorded sixes"
                icon={ArrowDownRight}
              />
            </section>

            <section className="mb-8 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
              <div className="rounded-2xl border border-[#1e3a5a] bg-[#0b1b2c] p-5">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold">
                      Year-wise runs progression
                    </h2>
                    <p className="mt-1 text-xs text-[#819ab5]">
                      Recorded runs by calendar year
                    </p>
                  </div>
                  <span className="rounded-lg border border-[#234568] bg-[#102b47] px-3 py-1.5 text-xs text-[#9bcaff]">
                    {selectedFormat}
                  </span>
                </div>

                <div className="h-[310px] w-full">
                  {chartData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={chartData}
                        margin={{
                          top: 10,
                          right: 10,
                          left: -18,
                          bottom: 0,
                        }}
                      >
                        <defs>
                          <linearGradient
                            id="runsGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#42a5ff"
                              stopOpacity={0.4}
                            />
                            <stop
                              offset="95%"
                              stopColor="#42a5ff"
                              stopOpacity={0.02}
                            />
                          </linearGradient>
                        </defs>

                        <CartesianGrid
                          stroke="#20364d"
                          strokeDasharray="3 5"
                          vertical={false}
                        />

                        <XAxis
                          dataKey="year"
                          stroke="#708aa6"
                          tick={{ fill: "#829bb5", fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                        />

                        <YAxis
                          stroke="#708aa6"
                          tick={{ fill: "#829bb5", fontSize: 11 }}
                          tickLine={false}
                          axisLine={false}
                        />

                        <Tooltip content={<ChartTooltip />} />

                        {selectedFormat === "All" ? (
                          formatColors.map((format) => (
                            <Area
                              key={format}
                              type="monotone"
                              dataKey={format}
                              name={format}
                              stroke={FORMAT_COLORS[format]}
                              fill="none"
                              strokeWidth={2.5}
                              connectNulls
                              dot={false}
                            />
                          ))
                        ) : (
                          <Area
                            type="monotone"
                            dataKey={selectedFormat}
                            name="Runs"
                            stroke="#58b4ff"
                            fill="url(#runsGradient)"
                            strokeWidth={3}
                            connectNulls
                            dot={false}
                            activeDot={{ r: 5 }}
                          />
                        )}
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-[#829bb5]">
                      No year-wise records available.
                    </div>
                  )}
                </div>

                {selectedFormat === "All" && (
                  <div className="mt-3 flex flex-wrap gap-4">
                    {formatColors.map((format) => (
                      <span
                        key={format}
                        className="flex items-center gap-2 text-xs text-[#a3b7cb]"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            background: FORMAT_COLORS[format],
                          }}
                        />
                        {format}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#1e3a5a] bg-[#0b1b2c] p-5">
                <h2 className="font-bold">
                  Format performance
                </h2>
                <p className="mt-1 text-xs text-[#819ab5]">
                  Runs recorded by format
                </p>

                <div className="mt-5 space-y-5">
                  {visibleFormats.map((item) => {
                    const maxRuns = Math.max(
                      ...visibleFormats.map((x) => x.runs),
                      1
                    );

                    const width =
                      (item.runs / maxRuns) * 100;

                    return (
                      <div key={item.match_format}>
                        <div className="mb-2 flex items-center justify-between">
                          <span className="flex items-center gap-2 text-sm font-semibold">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{
                                background:
                                  FORMAT_COLORS[item.match_format] ||
                                  "#60a5fa",
                              }}
                            />
                            {item.match_format}
                          </span>
                          <span className="text-sm font-bold text-white">
                            {number(item.runs)}
                          </span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-[#172c42]">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${width}%`,
                              background:
                                FORMAT_COLORS[item.match_format] ||
                                "#60a5fa",
                            }}
                          />
                        </div>

                        <div className="mt-2 flex justify-between text-xs text-[#819ab5]">
                          <span>
                            {number(item.matches_with_player_activity)}{" "}
                            match appearances
                          </span>
                          <span>
                            Avg {decimal(item.batting_average)}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {!visibleFormats.length && (
                    <p className="py-10 text-center text-sm text-[#829bb5]">
                      No format statistics available.
                    </p>
                  )}
                </div>
              </div>
            </section>

            <section className="mb-8 rounded-2xl border border-[#1e3a5a] bg-[#0b1b2c] p-5">
              <div className="mb-5 flex items-center gap-3">
                <div className="rounded-xl border border-[#285078] bg-[#102b47] p-2 text-[#72baff]">
                  <BarChart3 size={20} />
                </div>
                <div>
                  <h2 className="font-bold">
                    Runs and boundaries by format
                  </h2>
                  <p className="mt-1 text-xs text-[#819ab5]">
                    Comparison of scoring output in the imported records
                  </p>
                </div>
              </div>

              <div className="h-[300px] w-full">
                {visibleFormats.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={visibleFormats}
                      margin={{
                        top: 10,
                        right: 10,
                        left: -15,
                        bottom: 0,
                      }}
                    >
                      <CartesianGrid
                        stroke="#20364d"
                        strokeDasharray="3 5"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="match_format"
                        stroke="#708aa6"
                        tick={{ fill: "#9ab0c7", fontSize: 12 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="#708aa6"
                        tick={{ fill: "#829bb5", fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar
                        dataKey="runs"
                        name="Runs"
                        fill="#42a5ff"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="fours"
                        name="Fours"
                        fill="#34d399"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="sixes"
                        name="Sixes"
                        fill="#a78bfa"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-[#829bb5]">
                    No comparison data available.
                  </div>
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-[#1e3a5a] bg-[#0b1b2c]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20364d] p-5">
                <div>
                  <h2 className="font-bold">
                    Format statistics table
                  </h2>
                  <p className="mt-1 text-xs text-[#819ab5]">
                    Detailed batting and bowling records
                  </p>
                </div>
                <span className="flex items-center gap-2 text-xs text-[#8eabc7]">
                  <CircleDot size={13} />
                  {visibleFormats.length} formats
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-[#10243a] text-xs uppercase tracking-wider text-[#8ca5bf]">
                    <tr>
                      <th className="px-5 py-4">Format</th>
                      <th className="px-5 py-4">Matches</th>
                      <th className="px-5 py-4">Innings</th>
                      <th className="px-5 py-4">Runs</th>
                      <th className="px-5 py-4">Average</th>
                      <th className="px-5 py-4">Strike rate</th>
                      <th className="px-5 py-4">100s</th>
                      <th className="px-5 py-4">50s</th>
                      <th className="px-5 py-4">Wickets</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleFormats.map((item) => (
                      <tr
                        key={item.match_format}
                        className="border-t border-[#1b334b] transition hover:bg-[#10243a]"
                      >
                        <td className="px-5 py-4 font-bold text-white">
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{
                                background:
                                  FORMAT_COLORS[item.match_format] ||
                                  "#60a5fa",
                              }}
                            />
                            {item.match_format}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-[#c1d3e5]">
                          {number(item.matches_with_player_activity)}
                        </td>
                        <td className="px-5 py-4 text-[#c1d3e5]">
                          {number(item.batting_innings)}
                        </td>
                        <td className="px-5 py-4 font-bold text-white">
                          {number(item.runs)}
                        </td>
                        <td className="px-5 py-4 text-[#c1d3e5]">
                          {decimal(item.batting_average)}
                        </td>
                        <td className="px-5 py-4 text-[#c1d3e5]">
                          {decimal(item.strike_rate)}
                        </td>
                        <td className="px-5 py-4 text-[#c1d3e5]">
                          {number(item.centuries)}
                        </td>
                        <td className="px-5 py-4 text-[#c1d3e5]">
                          {number(item.fifties)}
                        </td>
                        <td className="px-5 py-4 text-[#c1d3e5]">
                          {number(item.wickets)}
                        </td>
                      </tr>
                    ))}

                    {!visibleFormats.length && (
                      <tr>
                        <td
                          colSpan={9}
                          className="px-5 py-10 text-center text-[#829bb5]"
                        >
                          No statistics available for this selection.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#19324c] pt-5 text-xs text-[#718aa5]">
          <span className="flex items-center gap-2">
            <Database size={13} />
            Source: Cricsheet Men&apos;s JSON · ODC-BY 1.0
          </span>
          <span>
            HITMAN 360 · Career Intelligence · By Yash Shelke
          </span>
        </footer>
      </div>
    </main>
  );
}