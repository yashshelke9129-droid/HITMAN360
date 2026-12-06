"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity, ArrowLeft, BarChart3, ChartNoAxesCombined, Gauge, RefreshCw, Target, TrendingUp
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from "recharts";

const API = (process.env.NEXT_PUBLIC_API_URL || "https://hitman360-api-prod.onrender.com").replace(/\/$/, "");
const number = (value: number | null | undefined) => new Intl.NumberFormat("en-IN").format(Number(value ?? 0));
const decimal = (value: number | null | undefined) => value == null ? "—" : Number(value).toFixed(2);

type Stats = {
  innings: number; total_runs: number; mean_score: number | null; median_score: number | null;
  score_std_dev: number | null; q1_score: number | null; q3_score: number | null; score_iqr: number | null;
  coefficient_of_variation_pct: number | null; batting_average: number | null; strike_rate: number | null;
  fifties: number; centuries: number; top_score: number | null; boundary_run_share_pct: number | null;
  score_distribution: Record<string, number>;
};
type FormatStats = Stats & { match_format: string };
type RollingPoint = { match_date: string; match_id: number; runs: number; rolling_innings: number; rolling_10_mean: number; match_format: string };
type Report = {
  player: string; format: string; innings_scope: number; overall: Stats;
  by_format: FormatStats[]; rolling_10: RollingPoint[]; recent_10_mean: number | null; source_note: string;
};

function Metric({ label, value, note, icon: Icon }: { label: string; value: string; note: string; icon: typeof Activity }) {
  return <div className="rounded-2xl border border-white/10 bg-slate-950/55 p-5 shadow-[0_16px_50px_rgba(0,0,0,.18)]">
    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-slate-500"><span>{label}</span><Icon size={16} className="text-sky-300"/></div>
    <div className="mt-3 text-3xl font-black tracking-tight text-white tabular-nums">{value}</div>
    <div className="mt-2 text-xs leading-5 text-slate-500">{note}</div>
  </div>;
}

export default function PerformanceLabPage() {
  const [format, setFormat] = useState("All");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const suffix = format === "All" ? "" : "?format=" + encodeURIComponent(format);
      const response = await fetch(API + "/api/analytics/advanced" + suffix, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail || "Performance report could not be loaded.");
      setReport(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to reach the analytics API.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { void load(); }, [format]);

  const distribution = useMemo(() => report
    ? Object.entries(report.overall.score_distribution).map(([band, count]) => ({ band, count }))
    : [], [report]);

  return (
    <main className="career-format-shell min-h-screen text-white">
      <div className="mx-auto max-w-[1500px] px-4 py-7 sm:px-7 lg:px-10">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.24em] text-sky-300"><ChartNoAxesCombined size={13}/> HITMAN 360 / STATISTICAL INTELLIGENCE</div>
            <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"><ArrowLeft size={15}/> Command Center</Link>
            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Performance lab</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">Go beyond totals: inspect score distributions, dispersion, not-out-aware batting averages and rolling ten-innings form.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={format} onChange={(e) => setFormat(e.target.value)} className="rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-xs font-bold text-white outline-none focus:border-sky-300/40">
              {["All", "Test", "ODI", "T20I", "T20", "First-class", "List A"].map(value => <option key={value}>{value}</option>)}
            </select>
            <button onClick={() => void load(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-bold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""}/> Refresh</button>
          </div>
        </header>

        {error && <div className="mb-6 rounded-2xl border border-rose-400/25 bg-rose-400/5 p-4 text-sm text-rose-200">{error}</div>}
        {loading && !report ? <div className="rounded-3xl border border-white/10 bg-slate-950/50 p-16 text-center text-sm text-slate-400">Calculating performance distributions…</div> : null}
        {report && <>
          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Recorded innings" value={number(report.overall.innings)} note="Batting innings in the selected archive slice" icon={BarChart3}/>
            <Metric label="Mean score" value={decimal(report.overall.mean_score)} note={"Median score " + decimal(report.overall.median_score)} icon={Target}/>
            <Metric label="Batting average" value={decimal(report.overall.batting_average)} note="Dismissal-aware: not-outs excluded from denominator" icon={Gauge}/>
            <Metric label="Strike rate" value={decimal(report.overall.strike_rate)} note="Runs per 100 balls faced" icon={TrendingUp}/>
          </section>

          <section className="mb-6 grid gap-5 xl:grid-cols-[1.35fr_.85fr]">
            <div className="rounded-3xl border border-white/10 bg-slate-950/55 p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-black">Rolling 10-innings form</h2><p className="mt-1 text-xs text-slate-500">Mean runs in the latest ten available batting innings, calculated chronologically</p></div><span className="rounded-xl border border-sky-300/15 bg-sky-300/5 px-3 py-2 text-[10px] font-bold text-sky-100">RECENT MEAN {decimal(report.recent_10_mean)}</span></div>
              <div className="h-[320px]">
                {report.rolling_10.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={report.rolling_10} margin={{top:12,right:14,left:0,bottom:5}}>
                  <CartesianGrid stroke="#24364e" strokeDasharray="3 5" vertical={false}/>
                  <XAxis dataKey="match_date" tick={{fill:"#91a4bd",fontSize:9}} tickFormatter={(value) => String(value).slice(0,4)} axisLine={false} tickLine={false}/>
                  <YAxis tick={{fill:"#91a4bd",fontSize:10}} axisLine={false} tickLine={false}/>
                  <Tooltip contentStyle={{background:"#071321",border:"1px solid #29445f",borderRadius:12,color:"#fff"}} labelFormatter={(value) => "Date: " + value}/>
                  <Line type="monotone" dataKey="rolling_10_mean" name="Rolling mean" stroke="#69bdff" strokeWidth={2.5} dot={false} activeDot={{r:4}}/>
                  <Line type="monotone" dataKey="runs" name="Innings runs" stroke="#e6b85c" strokeWidth={1.4} dot={false} opacity={0.7}/>
                </LineChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-sm text-slate-500">No innings available for this selection.</div>}
              </div>
            </div>
            <div className="rounded-3xl border border-white/10 bg-slate-950/55 p-5 sm:p-6">
              <div className="mb-5"><h2 className="text-base font-black">Score distribution</h2><p className="mt-1 text-xs text-slate-500">Number of innings inside each score band</p></div>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%"><BarChart data={distribution} margin={{top:10,right:8,left:-10,bottom:4}}>
                  <CartesianGrid stroke="#24364e" strokeDasharray="3 5" vertical={false}/>
                  <XAxis dataKey="band" tick={{fill:"#91a4bd",fontSize:10}} axisLine={false} tickLine={false}/>
                  <YAxis allowDecimals={false} tick={{fill:"#91a4bd",fontSize:10}} axisLine={false} tickLine={false}/>
                  <Tooltip contentStyle={{background:"#071321",border:"1px solid #29445f",borderRadius:12,color:"#fff"}}/>
                  <Bar dataKey="count" name="Innings" fill="#63b8f4" radius={[7,7,0,0]}/>
                </BarChart></ResponsiveContainer>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/5 bg-white/[.025] p-3"><div className="text-[10px] text-slate-500">50s</div><div className="mt-1 text-xl font-black">{number(report.overall.fifties)}</div></div>
                <div className="rounded-xl border border-white/5 bg-white/[.025] p-3"><div className="text-[10px] text-slate-500">100s</div><div className="mt-1 text-xl font-black">{number(report.overall.centuries)}</div></div>
              </div>
            </div>
          </section>

          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Score standard deviation" value={decimal(report.overall.score_std_dev)} note="Population standard deviation across observed innings" icon={Activity}/>
            <Metric label="Interquartile range" value={decimal(report.overall.score_iqr)} note={"Middle 50% spans " + decimal(report.overall.q1_score) + " to " + decimal(report.overall.q3_score)} icon={BarChart3}/>
            <Metric label="Coefficient of variation" value={report.overall.coefficient_of_variation_pct == null ? "—" : decimal(report.overall.coefficient_of_variation_pct) + "%"} note="Relative score dispersion; lower is less variable for comparable slices" icon={Gauge}/>
            <Metric label="Boundary run share" value={report.overall.boundary_run_share_pct == null ? "—" : decimal(report.overall.boundary_run_share_pct) + "%"} note="Runs from recorded fours and sixes / total runs" icon={Target}/>
          </section>

          <section className="mb-6 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/55">
            <div className="border-b border-white/5 p-5"><h2 className="text-base font-black">Format-level statistical profile</h2><p className="mt-1 text-xs text-slate-500">Each format is summarised independently to avoid mixing scoring environments.</p></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-xs">
                <thead className="bg-white/[.025] text-[9px] uppercase tracking-[.14em] text-slate-500"><tr>{["Format","Innings","Runs","Mean","Median","Std dev","Average","Strike rate","50s","100s"].map(h => <th key={h} className="px-4 py-4 font-bold">{h}</th>)}</tr></thead>
                <tbody>{report.by_format.map(row => <tr key={row.match_format} className="border-t border-white/5 text-slate-300 hover:bg-white/[.025]">
                  <td className="px-4 py-4 font-bold text-white">{row.match_format}</td><td className="px-4 py-4 tabular-nums">{number(row.innings)}</td><td className="px-4 py-4 tabular-nums">{number(row.total_runs)}</td><td className="px-4 py-4 tabular-nums">{decimal(row.mean_score)}</td><td className="px-4 py-4 tabular-nums">{decimal(row.median_score)}</td><td className="px-4 py-4 tabular-nums">{decimal(row.score_std_dev)}</td><td className="px-4 py-4 tabular-nums">{decimal(row.batting_average)}</td><td className="px-4 py-4 tabular-nums">{decimal(row.strike_rate)}</td><td className="px-4 py-4 tabular-nums">{number(row.fifties)}</td><td className="px-4 py-4 tabular-nums">{number(row.centuries)}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </section>

          <div className="rounded-2xl border border-amber-300/15 bg-amber-300/[.04] p-4 text-xs leading-6 text-amber-100/75">{report.source_note} This page is statistical analysis, not a machine-learning prediction. A model should only be added after defining a defensible prediction target, feature set, time-based validation split and baseline.</div>
        </>}
      </div>
    </main>
  );
}
