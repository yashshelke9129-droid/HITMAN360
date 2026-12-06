"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity, ArrowLeft, CheckCircle2, CircleAlert, Database, FileCheck2,
  RefreshCw, ShieldCheck, TriangleAlert
} from "lucide-react";

const API = (process.env.NEXT_PUBLIC_API_URL || "https://hitman360-api-prod.onrender.com").replace(/\/$/, "");
const number = (value: number | null | undefined) => new Intl.NumberFormat("en-IN").format(Number(value ?? 0));
const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Not recorded";

type Check = { key: string; label: string; count: number; severity: string; status: string; detail: string };
type Payload = {
  source: { name: string; type?: string; url?: string; license?: string };
  coverage: {
    matches: number; innings: number; deliveries: number; players: number; seasons: number;
    first_match_date?: string; last_match_date?: string; matches_missing_venue: number;
    formats: Array<{ match_format: string; matches: number }>;
  };
  player_coverage: {
    player: string; recorded_matches: number; batting_innings: number; recorded_runs: number;
    first_recorded_match?: string; last_recorded_match?: string;
  };
  quality: { checks: Check[]; passed: number; warnings: number; failures: number };
  latest_ingestion?: {
    ingestion_id: number; run_status: string; records_read: number; records_inserted: number;
    records_updated: number; started_at?: string; completed_at?: string; error_message?: string | null;
  } | null;
  schema_version?: string | null;
  completeness: { percentage: number | null; status: string; explanation: string };
  generated_at: string;
};

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/55 p-5 shadow-[0_16px_50px_rgba(0,0,0,.18)]">
      <div className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-500">{label}</div>
      <div className="mt-3 text-3xl font-black tracking-tight text-white tabular-nums">{value}</div>
      <div className="mt-2 text-xs leading-5 text-slate-500">{note}</div>
    </div>
  );
}

export default function DataQualityPage() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await fetch(API + "/api/analytics/coverage", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail || "Coverage diagnostics could not be loaded.");
      setPayload(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to reach the analytics API.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const failed = payload?.quality.failures ?? 0;
  const warnings = payload?.quality.warnings ?? 0;

  return (
    <main className="career-format-shell min-h-screen text-white">
      <div className="mx-auto max-w-[1500px] px-4 py-7 sm:px-7 lg:px-10">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.24em] text-sky-300"><ShieldCheck size={13}/> HITMAN 360 / TRUST & COVERAGE</div>
            <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"><ArrowLeft size={15}/> Command Center</Link>
            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Data quality & coverage</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">A transparent source audit: what is present, when it covers, which checks pass, and what cannot be inferred from this archive.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/performance-lab" className="rounded-xl border border-sky-300/20 bg-sky-300/5 px-4 py-3 text-xs font-bold text-sky-100 transition hover:bg-sky-300/10">Open Performance Lab</Link>
            <button onClick={() => void load(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-bold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""}/> Refresh audit</button>
          </div>
        </header>

        {error && <div className="mb-6 rounded-2xl border border-rose-400/25 bg-rose-400/5 p-4 text-sm text-rose-200">{error}</div>}
        {loading && !payload ? <div className="rounded-3xl border border-white/10 bg-slate-950/50 p-16 text-center text-sm text-slate-400">Auditing the imported archive and database…</div> : null}
        {payload && <>
          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Matches in source" value={number(payload.coverage.matches)} note="Distinct matches stored under the Cricsheet source"/>
            <Metric label="Ball-by-ball records" value={number(payload.coverage.deliveries)} note="Delivery rows available for analysis"/>
            <Metric label="Players represented" value={number(payload.coverage.players)} note="Players with imported innings statistics"/>
            <Metric label="Seasons represented" value={number(payload.coverage.seasons)} note="Distinct season labels in the database"/>
          </section>

          <section className="mb-6 grid gap-5 xl:grid-cols-[1.35fr_.85fr]">
            <div className="rounded-3xl border border-white/10 bg-slate-950/55 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><div className="text-[10px] font-extrabold uppercase tracking-[.2em] text-sky-300">Source inventory</div><h2 className="mt-2 text-xl font-black">{payload.source.name}</h2><p className="mt-1 text-xs text-slate-500">{payload.source.type || "Historical match data"}</p></div>
                <div className="rounded-xl border border-sky-300/15 bg-sky-300/5 px-3 py-2 text-[10px] font-bold text-sky-100">SCOPED DATASET</div>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/5 bg-white/[.025] p-4"><div className="text-[10px] uppercase tracking-wider text-slate-500">First match</div><div className="mt-2 text-sm font-bold">{dateLabel(payload.coverage.first_match_date)}</div></div>
                <div className="rounded-xl border border-white/5 bg-white/[.025] p-4"><div className="text-[10px] uppercase tracking-wider text-slate-500">Latest match</div><div className="mt-2 text-sm font-bold">{dateLabel(payload.coverage.last_match_date)}</div></div>
                <div className="rounded-xl border border-white/5 bg-white/[.025] p-4"><div className="text-[10px] uppercase tracking-wider text-slate-500">Innings stored</div><div className="mt-2 text-sm font-bold tabular-nums">{number(payload.coverage.innings)}</div></div>
              </div>
              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold">Format coverage</h3><span className="text-[10px] text-slate-500">Match count by format</span></div>
                <div className="space-y-3">
                  {payload.coverage.formats.map((format) => {
                    const width = payload.coverage.matches ? (format.matches / payload.coverage.matches) * 100 : 0;
                    return <div key={format.match_format}>
                      <div className="mb-1.5 flex justify-between text-xs"><span className="font-semibold text-slate-300">{format.match_format}</span><span className="tabular-nums text-slate-400">{number(format.matches)}</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300" style={{ width: width + "%" }}/></div>
                    </div>;
                  })}
                </div>
              </div>
              {payload.source.url && <a href={payload.source.url} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-sky-300 hover:text-sky-100"><Database size={13}/> View source archive</a>}
              {payload.source.license && <p className="mt-3 border-t border-white/5 pt-3 text-[11px] leading-5 text-slate-500">{payload.source.license}</p>}
            </div>

            <div className="rounded-3xl border border-white/10 bg-slate-950/55 p-5 sm:p-6">
              <div className="text-[10px] font-extrabold uppercase tracking-[.2em] text-amber-200">Player-specific coverage</div>
              <h2 className="mt-2 text-xl font-black">{payload.player_coverage.player}</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">Recorded appearances in this source only; not a completeness claim.</p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/5 bg-white/[.025] p-4"><div className="text-[10px] text-slate-500">Matches</div><div className="mt-2 text-2xl font-black">{number(payload.player_coverage.recorded_matches)}</div></div>
                <div className="rounded-xl border border-white/5 bg-white/[.025] p-4"><div className="text-[10px] text-slate-500">Batting innings</div><div className="mt-2 text-2xl font-black">{number(payload.player_coverage.batting_innings)}</div></div>
                <div className="col-span-2 rounded-xl border border-white/5 bg-white/[.025] p-4"><div className="text-[10px] text-slate-500">Runs represented in archive</div><div className="mt-2 text-3xl font-black tabular-nums">{number(payload.player_coverage.recorded_runs)}</div></div>
              </div>
              <div className="mt-5 space-y-2 text-xs text-slate-400"><div className="flex justify-between gap-3"><span>First recorded match</span><strong className="text-slate-200">{dateLabel(payload.player_coverage.first_recorded_match)}</strong></div><div className="flex justify-between gap-3"><span>Last recorded match</span><strong className="text-slate-200">{dateLabel(payload.player_coverage.last_recorded_match)}</strong></div></div>
            </div>
          </section>

          <section className="mb-6 rounded-3xl border border-white/10 bg-slate-950/55 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><div className="text-[10px] font-extrabold uppercase tracking-[.2em] text-sky-300">Integrity monitor</div><h2 className="mt-2 text-xl font-black">Data quality checks</h2><p className="mt-1 text-xs text-slate-500">Database-level checks run when this report is requested.</p></div>
              <div className="flex gap-2">
                <span className="rounded-xl border border-emerald-300/15 bg-emerald-300/5 px-3 py-2 text-xs font-bold text-emerald-200">{payload.quality.passed} passed</span>
                <span className="rounded-xl border border-amber-300/15 bg-amber-300/5 px-3 py-2 text-xs font-bold text-amber-200">{warnings} warnings</span>
                <span className="rounded-xl border border-rose-300/15 bg-rose-300/5 px-3 py-2 text-xs font-bold text-rose-200">{failed} failures</span>
              </div>
            </div>
            <div className="mt-5 space-y-2">
              {payload.quality.checks.map((check) => <div key={check.key} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/5 bg-white/[.025] p-4">
                <div className="flex min-w-0 items-start gap-3">
                  {check.status === "pass" ? <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-300" size={17}/> : check.status === "warning" ? <TriangleAlert className="mt-0.5 shrink-0 text-amber-200" size={17}/> : <CircleAlert className="mt-0.5 shrink-0 text-rose-300" size={17}/>}
                  <div className="min-w-0"><div className="text-sm font-bold text-slate-200">{check.label}</div><div className="mt-1 text-xs leading-5 text-slate-500">{check.detail}</div></div>
                </div>
                <div className="flex items-center gap-3"><span className="text-sm font-black tabular-nums">{number(check.count)}</span><span className={"rounded-lg px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider " + (check.status === "pass" ? "bg-emerald-300/10 text-emerald-200" : check.status === "warning" ? "bg-amber-300/10 text-amber-100" : "bg-rose-300/10 text-rose-200")}>{check.status}</span></div>
              </div>)}
            </div>
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <div className="rounded-3xl border border-amber-300/15 bg-amber-300/[.04] p-5 sm:p-6">
              <div className="flex items-center gap-2 text-amber-100"><FileCheck2 size={17}/><h2 className="text-sm font-extrabold">Completeness is intentionally unscored</h2></div>
              <p className="mt-3 text-xs leading-6 text-amber-100/70">{payload.completeness.explanation}</p>
              <div className="mt-4 text-[10px] font-extrabold uppercase tracking-[.16em] text-amber-200/70">No invented completeness percentage</div>
            </div>
            <div className="rounded-3xl border border-white/10 bg-slate-950/55 p-5 sm:p-6">
              <div className="flex items-center gap-2 text-sky-200"><Activity size={17}/><h2 className="text-sm font-extrabold">Pipeline & schema status</h2></div>
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex justify-between gap-3"><span className="text-slate-500">Schema migration</span><strong>{payload.schema_version || "Not recorded"}</strong></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Latest ingestion</span><strong>{payload.latest_ingestion ? payload.latest_ingestion.run_status : "No run found"}</strong></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Records scanned</span><strong className="tabular-nums">{number(payload.latest_ingestion?.records_read)}</strong></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Rows inserted</span><strong className="tabular-nums">{number(payload.latest_ingestion?.records_inserted)}</strong></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Completed</span><strong>{dateLabel(payload.latest_ingestion?.completed_at)}</strong></div>
              </div>
              {payload.latest_ingestion?.error_message && <p className="mt-4 rounded-xl border border-rose-300/15 bg-rose-300/5 p-3 text-xs leading-5 text-rose-200">{payload.latest_ingestion.error_message}</p>}
              <p className="mt-4 border-t border-white/5 pt-3 text-[10px] text-slate-600">Audit generated {dateLabel(payload.generated_at)}</p>
            </div>
          </section>
        </>}
      </div>
    </main>
  );
}
