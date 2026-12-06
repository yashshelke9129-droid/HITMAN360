"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BarChart3, Check, Plus, Search, Trash2, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const API = (process.env.NEXT_PUBLIC_API_URL || "https://hitman360-api-prod.onrender.com").replace(/\/$/, "");
const formats = ["All", "ODI", "Test", "T20I", "T20", "First-class", "List A"];

type PlayerOption = {
  player_id: number;
  full_name: string;
  country: string | null;
  batting_style: string | null;
  playing_role: string | null;
  recorded_matches: number;
};

type ComparePlayer = PlayerOption & {
  matches: number;
  innings: number;
  runs: number;
  balls_faced: number;
  fours: number;
  sixes: number;
  dismissals: number;
  not_outs: number;
  highest_score: number;
  centuries: number;
  fifties: number;
  wickets: number;
  batting_average: number | null;
  strike_rate: number | null;
};

const number = (value: number | null | undefined) => new Intl.NumberFormat("en-IN").format(Number(value ?? 0));
const decimal = (value: number | null | undefined) => Number(value ?? 0).toFixed(2);

export default function PlayerComparisonPage() {
  const [query, setQuery] = useState("Rohit Sharma");
  const [results, setResults] = useState<PlayerOption[]>([]);
  const [selected, setSelected] = useState<PlayerOption[]>([]);
  const [format, setFormat] = useState("All");
  const [comparison, setComparison] = useState<ComparePlayer[]>([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }
      setSearching(true);
      try {
        const response = await fetch(\`\${API}/api/players/search?q=\${encodeURIComponent(query.trim())}&limit=15\`, { cache: "no-store" });
        if (!response.ok) throw new Error(\`Player search failed (\${response.status})\`);
        const payload = await response.json();
        if (active) setResults(payload.players ?? []);
      } catch (exception) {
        if (active) setError(exception instanceof Error ? exception.message : "Player search failed.");
      } finally {
        if (active) setSearching(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    let active = true;
    fetch(\`\${API}/api/players/search?q=Rohit%20Sharma&limit=5\`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the default player profile.");
        return response.json();
      })
      .then((payload) => {
        if (!active || selected.length > 0) return;
        const rohit = (payload.players ?? []).find((player: PlayerOption) => player.full_name.toLowerCase() === "rohit sharma");
        if (rohit) setSelected([rohit]);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [selected.length]);

  useEffect(() => {
    let active = true;
    if (selected.length < 2) {
      setComparison([]);
      return;
    }
    const run = async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ player_ids: selected.map((player) => player.player_id).join(",") });
        if (format !== "All") params.set("format", format);
        const response = await fetch(\`\${API}/api/players/compare?\${params.toString()}\`, { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.detail || \`Comparison failed (\${response.status})\`);
        if (active) setComparison(payload.players ?? []);
      } catch (exception) {
        if (active) setError(exception instanceof Error ? exception.message : "Comparison could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => { active = false; };
  }, [selected, format]);

  const addPlayer = (player: PlayerOption) => {
    if (selected.some((item) => item.player_id === player.player_id) || selected.length >= 4) return;
    setSelected((current) => [...current, player]);
    setQuery("");
    setResults([]);
  };

  const chartData = useMemo(() => comparison.map((player) => ({
    player: player.full_name,
    runs: Number(player.runs ?? 0),
    average: Number(player.batting_average ?? 0),
    strikeRate: Number(player.strike_rate ?? 0),
  })), [comparison]);

  return (
    <main className="career-format-shell min-h-screen text-white">
      <div className="mx-auto max-w-[1500px] px-4 py-7 sm:px-7 lg:px-10">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[.24em] text-sky-300">HITMAN 360 / PLAYER INTELLIGENCE</div>
            <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"><ArrowLeft size={15}/> Command Center</Link>
            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Player comparison</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">Compare two to four players using batting and bowling statistics recorded in the same Cricsheet archive.</p>
          </div>
          <div className="rounded-2xl border border-sky-300/20 bg-sky-300/5 p-4 text-sm text-sky-100"><Users className="mb-2" size={20}/><strong>2–4 players</strong><div className="mt-1 text-xs text-slate-400">Shared source coverage</div></div>
        </header>

        <section className="grid gap-5 xl:grid-cols-[.95fr_1.6fr]">
          <div className="rounded-3xl border border-white/10 bg-slate-950/50 p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">Select players</h2>
              <span className="text-xs text-slate-500">{selected.length}/4 selected</span>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3.5 text-slate-500" size={16}/>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search player name..." className="w-full rounded-xl border border-white/10 bg-slate-900 py-3 pl-10 pr-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-sky-400/60"/>
            </div>
            <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
              {searching && <p className="px-2 py-3 text-xs text-slate-500">Searching source players…</p>}
              {results.map((player) => (
                <button key={player.player_id} onClick={() => addPlayer(player)} disabled={selected.length >= 4 || selected.some((item) => item.player_id === player.player_id)} className="flex w-full items-center justify-between rounded-xl border border-transparent px-3 py-3 text-left transition hover:border-sky-400/20 hover:bg-sky-400/5 disabled:opacity-40">
                  <span><strong className="block text-sm text-slate-100">{player.full_name}</strong><small className="text-xs text-slate-500">{player.country || "Country unavailable"} · {number(player.recorded_matches)} source matches</small></span>
                  {selected.some((item) => item.player_id === player.player_id) ? <Check size={16} className="text-emerald-300"/> : <Plus size={16} className="text-sky-300"/>}
                </button>
              ))}
              {!searching && query.trim().length >= 2 && results.length === 0 && <p className="px-2 py-3 text-xs text-slate-500">No matching player was found in the imported archive.</p>}
            </div>
            <div className="mt-5 border-t border-white/10 pt-4">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Selected format</label>
              <select value={format} onChange={(event) => setFormat(event.target.value)} className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-3 text-sm text-slate-100 outline-none focus:border-sky-400/60">
                {formats.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="mt-5 space-y-2">
              {selected.map((player) => (
                <div key={player.player_id} className="flex items-center justify-between rounded-xl border border-sky-300/15 bg-sky-300/5 px-3 py-2.5">
                  <span className="min-w-0"><strong className="block truncate text-sm">{player.full_name}</strong><small className="text-xs text-slate-500">{player.country || "Player"}</small></span>
                  <button onClick={() => setSelected((current) => current.filter((item) => item.player_id !== player.player_id))} aria-label={\`Remove \${player.full_name}\`} className="rounded-lg p-2 text-slate-500 hover:bg-white/5 hover:text-rose-300"><Trash2 size={15}/></button>
                </div>
              ))}
              {!selected.length && <p className="text-xs text-slate-500">Search and add at least two players to compare.</p>}
            </div>
          </div>

          <div className="min-w-0 space-y-5">
            <section className="rounded-3xl border border-white/10 bg-slate-950/50 p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div><div className="text-[10px] font-bold uppercase tracking-[.2em] text-sky-300">Comparative performance</div><h2 className="mt-1 text-xl font-bold">Runs scored</h2></div>
                <BarChart3 className="text-sky-300" size={20}/>
              </div>
              <div className="h-[280px]">
                {loading ? <div className="grid h-full place-items-center text-sm text-slate-500">Calculating comparison…</div> :
                  comparison.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{top:12,right:10,left:4,bottom:8}}><CartesianGrid stroke="#263b52" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="player" tick={{fill:"#9fb2c8",fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#7d93ac",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"#071321",border:"1px solid #29445f",borderRadius:12,color:"#fff"}}/><Bar dataKey="runs" name="Runs" fill="#68bfff" radius={[8,8,0,0]}/></BarChart></ResponsiveContainer> :
                  <div className="grid h-full place-items-center text-center text-sm text-slate-500">Select at least two players to unlock the comparison charts.</div>}
              </div>
            </section>
            <section className="rounded-3xl border border-white/10 bg-slate-950/50 p-5">
              <h2 className="mb-4 text-lg font-bold">Batting scorecard comparison</h2>
              {comparison.length ? <div className="overflow-x-auto"><table className="w-full min-w-[690px] text-left text-sm"><thead><tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-500">{["Player","Matches","Innings","Runs","Average","Strike rate","100s","50s","4s","6s"].map((heading)=><th key={heading} className="px-3 py-3 font-bold">{heading}</th>)}</tr></thead><tbody>{comparison.map((player)=><tr key={player.player_id} className="border-b border-white/5 last:border-0"><td className="px-3 py-3 font-bold text-slate-100">{player.full_name}</td><td className="px-3 py-3">{number(player.matches)}</td><td className="px-3 py-3">{number(player.innings)}</td><td className="px-3 py-3 font-bold text-sky-200">{number(player.runs)}</td><td className="px-3 py-3">{decimal(player.batting_average)}</td><td className="px-3 py-3">{decimal(player.strike_rate)}</td><td className="px-3 py-3">{number(player.centuries)}</td><td className="px-3 py-3">{number(player.fifties)}</td><td className="px-3 py-3">{number(player.fours)}</td><td className="px-3 py-3">{number(player.sixes)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">Comparison statistics will appear here after selecting players.</p>}
            </section>
            <section className="rounded-3xl border border-white/10 bg-slate-950/50 p-5">
              <h2 className="mb-3 text-lg font-bold">Bowling and profile context</h2>
              {comparison.length ? <div className="grid gap-3 sm:grid-cols-2">{comparison.map((player)=><div key={player.player_id} className="rounded-xl border border-white/10 bg-white/[.025] p-4"><strong className="text-sm">{player.full_name}</strong><div className="mt-3 grid grid-cols-2 gap-3 text-xs"><div><span className="text-slate-500">Wickets</span><strong className="mt-1 block text-lg">{number(player.wickets)}</strong></div><div><span className="text-slate-500">Highest score</span><strong className="mt-1 block text-lg">{number(player.highest_score)}</strong></div></div></div>)}</div> : <p className="text-sm text-slate-500">Select two or more players to compare all available stats.</p>}
            </section>
          </div>
        </section>
        {error && <div className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200">{error}</div>}
        <div className="mt-6 rounded-2xl border border-amber-300/15 bg-amber-300/[.04] p-4 text-xs leading-6 text-amber-100/75">Coverage note: player comparisons use the same imported Cricsheet archive. The database was assembled from matches featuring Rohit Sharma, so another player’s totals here must not be mistaken for that player’s complete official career statistics.</div>
        <footer className="mt-8 border-t border-white/10 pt-5 text-xs text-slate-600">HITMAN 360 · PLAYER COMPARISON · CRICSHEET MEN'S JSON · ODC-BY 1.0</footer>
      </div>
    </main>
  );
}
