"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Search, SlidersHorizontal } from "lucide-react";

const API = (process.env.NEXT_PUBLIC_API_URL || "https://hitman360-api-prod.onrender.com").replace(/\/$/, "");
const PAGE_SIZE = 25;
const formats = ["All", "ODI", "Test", "T20I", "T20", "First-class", "List A", "Other"];

type Match = {
  match_id: number;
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
};

const date = (value: string | null) => value ? new Date(value).toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" }) : "Date unavailable";

export default function MatchArchivePage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [format, setFormat] = useState("All");
  const [season, setSeason] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
        if (format !== "All") params.set("format", format);
        if (season.trim()) params.set("season", season.trim());
        if (query.trim()) params.set("q", query.trim());
        const response = await fetch(\`\${API}/api/matches/archive?\${params.toString()}\`, { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.detail || \`Archive request failed (\${response.status})\`);
        if (active) {
          setMatches(payload.matches ?? []);
          setTotal(Number(payload.total ?? 0));
        }
      } catch (exception) {
        if (active) setError(exception instanceof Error ? exception.message : "Could not load match archive.");
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [format, season, query, offset]);

  const setFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setOffset(0);
  };

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="career-format-shell min-h-screen text-white">
      <div className="mx-auto max-w-[1450px] px-4 py-7 sm:px-7 lg:px-10">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[.24em] text-sky-300">HITMAN 360 / MATCH INTELLIGENCE</div>
            <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={15}/> Command Center</Link>
            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Match archive</h1>
            <p className="mt-2 text-sm text-slate-400">Search the available match records by opponent, competition, venue, season and format.</p>
          </div>
          <div className="rounded-2xl border border-sky-300/20 bg-sky-300/5 p-4 text-sm text-sky-100"><CalendarDays size={20} className="mb-2"/><strong>{total.toLocaleString("en-IN")}</strong><div className="text-xs text-slate-400">Matches in current filter</div></div>
        </header>

        <section className="mb-5 rounded-3xl border border-white/10 bg-slate-950/50 p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-bold"><SlidersHorizontal size={16} className="text-sky-300"/> Archive filters</div>
          <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr_auto]">
            <label className="relative block"><span className="mb-2 block text-xs text-slate-500">Search</span><Search size={15} className="absolute left-3 top-[39px] text-slate-500"/><input value={query} onChange={(e)=>setFilter(setQuery)(e.target.value)} placeholder="Team, venue, competition..." className="w-full rounded-xl border border-white/10 bg-slate-900 py-3 pl-9 pr-3 text-sm outline-none focus:border-sky-400/60"/></label>
            <label><span className="mb-2 block text-xs text-slate-500">Format</span><select value={format} onChange={(e)=>setFilter(setFormat)(e.target.value)} className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-3 text-sm outline-none focus:border-sky-400/60">{formats.map((item)=><option value={item==="All"?"All":item} key={item}>{item}</option>)}</select></label>
            <label><span className="mb-2 block text-xs text-slate-500">Season / year</span><input value={season} onChange={(e)=>setFilter(setSeason)(e.target.value)} placeholder="e.g. 2019 or 2019/20" className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-3 text-sm outline-none focus:border-sky-400/60"/></label>
            <button onClick={()=>{setQuery("");setSeason("");setFormat("All");setOffset(0);}} className="self-end rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300 hover:border-sky-300/30 hover:text-white">Clear filters</button>
          </div>
        </section>

        {error && <div className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200">{error}</div>}
        <section className="overflow-hidden rounded-3xl border border-white/10 bg-slate-950/50">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4"><div><h2 className="font-bold">Recorded matches</h2><p className="mt-1 text-xs text-slate-500">Source records featuring Rohit Sharma</p></div><span className="text-xs text-slate-500">Page {currentPage} of {pages}</span></div>
          {loading ? <div className="p-10 text-center text-sm text-slate-500">Loading match records…</div> : matches.length ? <div className="divide-y divide-white/5">{matches.map((match)=><article key={match.match_id} className="grid gap-3 px-5 py-5 transition hover:bg-white/[.025] md:grid-cols-[1fr_auto] md:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-md border border-sky-300/20 bg-sky-300/5 px-2 py-1 text-[10px] font-bold text-sky-200">{match.match_format}</span><span className="text-xs text-slate-500">{date(match.match_date)}</span><span className="text-xs text-slate-600">{match.season || "Season unavailable"}</span></div><h3 className="mt-2 text-base font-bold text-slate-100">{match.team_a || "Team A"} <span className="px-1 text-slate-600">vs</span> {match.team_b || "Team B"}</h3><p className="mt-1 text-xs text-slate-400">{match.competition || "Competition unavailable"} · {match.venue || "Venue unavailable"}{match.city ? \`, \${match.city}\` : ""}</p></div><div className="md:max-w-[260px] md:text-right"><p className="text-sm font-semibold text-slate-200">{match.result_description || match.match_status || "Result not recorded"}</p>{match.winner && <p className="mt-1 text-xs text-emerald-300">Winner: {match.winner}</p>}</div></article>)}</div> : <div className="p-12 text-center text-sm text-slate-500">No matches match the current filters.</div>}
          <div className="flex items-center justify-between border-t border-white/10 px-5 py-4"><span className="text-xs text-slate-500">Showing {total ? offset+1 : 0}–{Math.min(offset+PAGE_SIZE,total)} of {total}</span><div className="flex gap-2"><button disabled={offset===0 || loading} onClick={()=>setOffset(Math.max(0,offset-PAGE_SIZE))} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 disabled:opacity-30"><ChevronLeft size={14}/> Previous</button><button disabled={offset+PAGE_SIZE>=total || loading} onClick={()=>setOffset(offset+PAGE_SIZE)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 disabled:opacity-30">Next <ChevronRight size={14}/></button></div></div>
        </section>
        <footer className="mt-7 border-t border-white/10 pt-5 text-xs leading-6 text-slate-600">Coverage is limited to matches containing Rohit Sharma that are represented in the imported Cricsheet Men&apos;s JSON data.</footer>
      </div>
    </main>
  );
}
