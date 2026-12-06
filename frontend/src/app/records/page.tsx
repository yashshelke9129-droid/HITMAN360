"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Award, MapPin, Trophy } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const API = (process.env.NEXT_PUBLIC_API_URL || "https://hitman360-api-prod.onrender.com").replace(/\/$/, "");
const formats = ["All", "ODI", "Test", "T20I", "T20", "First-class", "List A"];

type Innings = {
  match_id: number; match_date: string | null; match_format: string; season: string | null;
  competition: string; venue: string; innings_number: number; runs: number; balls_faced: number;
  fours: number; sixes: number; is_not_out: boolean; strike_rate: number | null;
};
type Venue = { venue: string; city: string | null; match_format: string; matches: number; batting_innings: number; runs: number; fours: number; sixes: number; batting_average: number | null };
type Competition = { competition: string; match_format: string; matches_with_player_activity: number; batting_innings: number; runs: number; fours: number; sixes: number };
const n = (value: number | null | undefined) => new Intl.NumberFormat("en-IN").format(Number(value ?? 0));
const d = (value: number | null | undefined) => Number(value ?? 0).toFixed(2);
const dt = (value: string | null) => value ? new Date(value).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : "Date unavailable";

export default function RecordsPage() {
  const [format,setFormat]=useState("All");
  const [innings,setInnings]=useState<Innings[]>([]);
  const [venues,setVenues]=useState<Venue[]>([]);
  const [competitions,setCompetitions]=useState<Competition[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  useEffect(()=>{
    let active=true;
    const load=async()=>{
      setLoading(true);setError("");
      try {
        const suffix=format==="All"?"":\`?format=\${encodeURIComponent(format)}\`;
        const [i,v,c]=await Promise.all([
          fetch(\`\${API}/api/career/top-innings?limit=30\${suffix ? "&"+suffix.slice(1) : ""}\`,{cache:"no-store"}),
          fetch(\`\${API}/api/career/venues?limit=25\${suffix ? "&"+suffix.slice(1) : ""}\`,{cache:"no-store"}),
          fetch(\`\${API}/api/career/competitions\${suffix}\`,{cache:"no-store"})
        ]);
        const [ij,vj,cj]=await Promise.all([i.json(),v.json(),c.json()]);
        if(!i.ok||!v.ok||!c.ok) throw new Error(ij.detail||vj.detail||cj.detail||"Records could not be loaded.");
        if(active){setInnings(ij.top_innings??[]);setVenues(vj.venues??[]);setCompetitions(cj.competitions??[]);}
      } catch(e) {if(active)setError(e instanceof Error?e.message:"Unable to load records.");}
      finally {if(active)setLoading(false);}
    };
    void load();
    return ()=>{active=false;};
  },[format]);

  const bestScore=innings[0];
  const mostSixes=useMemo(()=>[...innings].sort((a,b)=>Number(b.sixes)-Number(a.sixes))[0],[innings]);
  const mostFours=useMemo(()=>[...innings].sort((a,b)=>Number(b.fours)-Number(a.fours))[0],[innings]);
  const chart=venues.slice(0,8).map((item)=>({venue:item.venue.length>22?item.venue.slice(0,20)+"…":item.venue,runs:Number(item.runs)}));

  return (
    <main className="career-format-shell min-h-screen text-white">
      <div className="mx-auto max-w-[1500px] px-4 py-7 sm:px-7 lg:px-10">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div><div className="mb-3 text-[10px] font-extrabold uppercase tracking-[.24em] text-sky-300">HITMAN 360 / RECORD BOOK</div><Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={15}/> Command Center</Link><h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Records & venue intelligence</h1><p className="mt-2 text-sm text-slate-400">Explore standout innings, run production by venue and competition performance.</p></div>
          <label className="text-xs text-slate-500">Format<select value={format} onChange={(e)=>setFormat(e.target.value)} className="mt-2 block min-w-40 rounded-xl border border-white/10 bg-slate-900 px-3 py-3 text-sm text-white outline-none">{formats.map(x=><option key={x}>{x}</option>)}</select></label>
        </header>
        {error&&<div className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200">{error}</div>}
        {loading?<div className="rounded-2xl border border-white/10 bg-slate-950/50 p-12 text-center text-sm text-slate-500">Loading recorded milestones…</div>:<>
          <section className="mb-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-sky-300/15 bg-gradient-to-br from-sky-400/10 to-slate-950/70 p-5"><div className="text-xs text-slate-400">Highest recorded score</div><div className="mt-2 text-4xl font-black text-white">{bestScore?bestScore.runs+(bestScore.is_not_out?"*":""):"—"}</div><div className="mt-2 text-xs text-slate-500">{bestScore?\`\${bestScore.match_format} · \${dt(bestScore.match_date)} · \${bestScore.venue}\`:"No innings found"}</div></div>
            <div className="rounded-2xl border border-amber-300/15 bg-gradient-to-br from-amber-300/10 to-slate-950/70 p-5"><div className="text-xs text-slate-400">Most sixes in listed innings</div><div className="mt-2 text-4xl font-black text-white">{mostSixes?.sixes??"—"}</div><div className="mt-2 text-xs text-slate-500">{mostSixes?\`\${mostSixes.runs} runs from \${mostSixes.balls_faced} balls · \${mostSixes.match_format}\`:"No innings found"}</div></div>
            <div className="rounded-2xl border border-emerald-300/15 bg-gradient-to-br from-emerald-300/10 to-slate-950/70 p-5"><div className="text-xs text-slate-400">Most fours in listed innings</div><div className="mt-2 text-4xl font-black text-white">{mostFours?.fours??"—"}</div><div className="mt-2 text-xs text-slate-500">{mostFours?\`\${mostFours.runs} runs from \${mostFours.balls_faced} balls · \${mostFours.match_format}\`:"No innings found"}</div></div>
          </section>
          <section className="mb-6 grid gap-5 xl:grid-cols-[1.25fr_1fr]">
            <div className="rounded-3xl border border-white/10 bg-slate-950/50 p-5"><div className="mb-4 flex items-center gap-2"><MapPin size={17} className="text-sky-300"/><div><h2 className="font-bold">Venue run production</h2><p className="text-xs text-slate-500">Recorded batting runs by venue</p></div></div><div className="h-[330px]">{chart.length?<ResponsiveContainer width="100%" height="100%"><BarChart data={chart} layout="vertical" margin={{left:35,right:15,top:8,bottom:8}}><CartesianGrid stroke="#253b52" strokeDasharray="3 5" horizontal={false}/><XAxis type="number" tick={{fill:"#8ea3ba",fontSize:10}} axisLine={false} tickLine={false}/><YAxis type="category" dataKey="venue" width={125} tick={{fill:"#a9bad0",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"#071321",border:"1px solid #29445f",borderRadius:12,color:"#fff"}}/><Bar dataKey="runs" fill="#68bfff" radius={[0,7,7,0]}/></BarChart></ResponsiveContainer>:<div className="grid h-full place-items-center text-sm text-slate-500">No venue records returned.</div>}</div></div>
            <div className="rounded-3xl border border-white/10 bg-slate-950/50 p-5"><div className="mb-4 flex items-center gap-2"><Trophy size={17} className="text-amber-200"/><div><h2 className="font-bold">Top venues</h2><p className="text-xs text-slate-500">Matches, runs and average within source coverage</p></div></div><div className="space-y-2">{venues.slice(0,10).map((venue,index)=><div key={\`\${venue.venue}-\${venue.match_format}-\${index}\`} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 px-3 py-3"><div className="min-w-0"><strong className="block truncate text-sm">{venue.venue}</strong><small className="text-xs text-slate-500">{venue.city||"City unavailable"} · {venue.match_format} · {n(venue.matches)} matches</small></div><div className="text-right"><strong className="text-sm text-sky-200">{n(venue.runs)}</strong><small className="block text-xs text-slate-500">Avg {d(venue.batting_average)}</small></div></div>)}</div></div>
          </section>
          <section className="mb-6 rounded-3xl border border-white/10 bg-slate-950/50 p-5"><div className="mb-4 flex items-center gap-2"><Award size={17} className="text-sky-300"/><div><h2 className="font-bold">Top individual innings</h2><p className="text-xs text-slate-500">Highest scoring innings in the selected format</p></div></div><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-500">{["Rank","Date","Format","Competition","Venue","Score","4s","6s","Strike rate"].map(x=><th className="px-3 py-3" key={x}>{x}</th>)}</tr></thead><tbody>{innings.slice(0,20).map((row,index)=><tr key={\`\${row.match_id}-\${row.innings_number}\`} className="border-b border-white/5 last:border-0"><td className="px-3 py-3 text-slate-500">{String(index+1).padStart(2,"0")}</td><td className="px-3 py-3">{dt(row.match_date)}</td><td className="px-3 py-3">{row.match_format}</td><td className="px-3 py-3">{row.competition}</td><td className="px-3 py-3">{row.venue}</td><td className="px-3 py-3 font-bold text-sky-200">{row.runs}{row.is_not_out?"*":""}</td><td className="px-3 py-3">{row.fours}</td><td className="px-3 py-3">{row.sixes}</td><td className="px-3 py-3">{d(row.strike_rate)}</td></tr>)}</tbody></table></div></section>
          <section className="rounded-3xl border border-white/10 bg-slate-950/50 p-5"><h2 className="mb-4 font-bold">Competition leaderboard</h2><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-500">{["Competition","Format","Matches","Innings","Runs","4s","6s"].map(x=><th key={x} className="px-3 py-3">{x}</th>)}</tr></thead><tbody>{competitions.slice(0,20).map((row,index)=><tr key={\`\${row.competition}-\${row.match_format}-\${index}\`} className="border-b border-white/5 last:border-0"><td className="px-3 py-3 font-semibold">{row.competition}</td><td className="px-3 py-3">{row.match_format}</td><td className="px-3 py-3">{n(row.matches_with_player_activity)}</td><td className="px-3 py-3">{n(row.batting_innings)}</td><td className="px-3 py-3 font-bold text-sky-200">{n(row.runs)}</td><td className="px-3 py-3">{n(row.fours)}</td><td className="px-3 py-3">{n(row.sixes)}</td></tr>)}</tbody></table></div></section>
        </>}
        <footer className="mt-7 border-t border-white/10 pt-5 text-xs leading-6 text-slate-600">These records describe the imported Cricsheet coverage and are not guaranteed complete official career records.</footer>
      </div>
    </main>
  );
}
