"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowLeft, Crosshair, Target } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const API = (process.env.NEXT_PUBLIC_API_URL || "https://hitman360-api-prod.onrender.com").replace(/\/$/, "");
const formats = ["T20I", "T20", "ODI", "List A", "Test"];

type Outcome = { outcome: string; deliveries: number; batter_runs: number; share_percent: number };
type Phase = { phase: string; deliveries: number; batter_runs: number; average_batter_runs_per_delivery: number; scoring_fours: number; scoring_sixes: number };

const n=(value:number)=>new Intl.NumberFormat("en-IN").format(Number(value||0));
const d=(value:number)=>Number(value||0).toFixed(2);

export default function ScoringLabPage() {
  const [format,setFormat]=useState("T20I");
  const [outcomes,setOutcomes]=useState<Outcome[]>([]);
  const [phases,setPhases]=useState<Phase[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  useEffect(()=>{
    let active=true;
    const load=async()=>{
      setLoading(true);setError("");
      try {
        const [a,b]=await Promise.all([
          fetch(\`\${API}/api/career/scoring-outcomes?format=\${encodeURIComponent(format)}\`,{cache:"no-store"}),
          fetch(\`\${API}/api/career/scoring-phases?format=\${encodeURIComponent(format)}\`,{cache:"no-store"})
        ]);
        const [aj,bj]=await Promise.all([a.json(),b.json()]);
        if(!a.ok||!b.ok) throw new Error(aj.detail||bj.detail||"Scoring data could not be loaded.");
        if(active){setOutcomes(aj.outcomes??[]);setPhases(bj.phases??[]);}
      } catch(e){if(active)setError(e instanceof Error?e.message:"Unable to load scoring data.");}
      finally{if(active)setLoading(false);}
    };
    void load();return()=>{active=false;};
  },[format]);

  const totalDeliveries=outcomes.reduce((sum,item)=>sum+Number(item.deliveries||0),0);
  const boundaryDeliveries=outcomes.filter(item=>item.outcome==="4"||item.outcome==="6").reduce((sum,item)=>sum+Number(item.deliveries||0),0);
  const totalBatterRuns=outcomes.reduce((sum,item)=>sum+Number(item.batter_runs||0),0);

  return (
    <main className="career-format-shell min-h-screen text-white">
      <div className="mx-auto max-w-[1450px] px-4 py-7 sm:px-7 lg:px-10">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6"><div><div className="mb-3 text-[10px] font-extrabold uppercase tracking-[.24em] text-sky-300">HITMAN 360 / BALL-BY-BALL ANALYTICS</div><Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={15}/> Command Center</Link><h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Scoring Lab</h1><p className="mt-2 text-sm text-slate-400">Understand scoring outcomes and over phases from the imported deliveries.</p></div><label className="text-xs text-slate-500">Format<select value={format} onChange={(e)=>setFormat(e.target.value)} className="mt-2 block min-w-40 rounded-xl border border-white/10 bg-slate-900 px-3 py-3 text-sm text-white outline-none">{formats.map(x=><option key={x}>{x}</option>)}</select></label></header>
        {error&&<div className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-200">{error}</div>}
        {loading?<div className="rounded-2xl border border-white/10 bg-slate-950/50 p-12 text-center text-sm text-slate-500">Analysing recorded deliveries…</div>:<>
          <section className="mb-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-sky-300/15 bg-sky-300/5 p-5"><div className="text-xs text-slate-400">Recorded deliveries</div><div className="mt-2 text-3xl font-black">{n(totalDeliveries)}</div><div className="mt-1 text-xs text-slate-500">{format} source records</div></div>
            <div className="rounded-2xl border border-amber-300/15 bg-amber-300/5 p-5"><div className="text-xs text-slate-400">Boundary deliveries</div><div className="mt-2 text-3xl font-black">{n(boundaryDeliveries)}</div><div className="mt-1 text-xs text-slate-500">Scoring shots recorded as 4 or 6 batter runs</div></div>
            <div className="rounded-2xl border border-emerald-300/15 bg-emerald-300/5 p-5"><div className="text-xs text-slate-400">Batter runs</div><div className="mt-2 text-3xl font-black">{n(totalBatterRuns)}</div><div className="mt-1 text-xs text-slate-500">Excludes extras from the batter-run total</div></div>
          </section>
          <section className="mb-6 grid gap-5 xl:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-slate-950/50 p-5"><div className="mb-3 flex items-center gap-2"><Activity size={18} className="text-sky-300"/><div><h2 className="font-bold">Scoring outcome distribution</h2><p className="text-xs text-slate-500">Delivery counts by batter runs scored</p></div></div><div className="h-[320px]">{outcomes.length?<ResponsiveContainer width="100%" height="100%"><BarChart data={outcomes} margin={{top:12,right:10,left:0,bottom:8}}><CartesianGrid stroke="#253b52" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="outcome" tick={{fill:"#a9bad0",fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#8ea3ba",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:"#071321",border:"1px solid #29445f",borderRadius:12,color:"#fff"}}/><Bar dataKey="deliveries" name="Deliveries" fill="#68bfff" radius={[7,7,0,0]}/></BarChart></ResponsiveContainer>:<div className="grid h-full place-items-center text-sm text-slate-500">No scoring outcomes in this selection.</div>}</div><div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">{outcomes.map((item)=><div key={item.outcome} className="rounded-xl border border-white/5 bg-white/[.025] p-3 text-center"><div className="text-lg font-black">{item.outcome==="Other"?"OT":item.outcome}</div><div className="mt-1 text-xs text-slate-500">{Number(item.share_percent).toFixed(1)}%</div></div>)}</div></div>
            <div className="rounded-3xl border border-white/10 bg-slate-950/50 p-5"><div className="mb-3 flex items-center gap-2"><Target size={18} className="text-amber-200"/><div><h2 className="font-bold">Limited-overs phase analysis</h2><p className="text-xs text-slate-500">Powerplay, middle and death overs using format-specific bands</p></div></div><div className="space-y-3">{phases.map((phase)=><div key={phase.phase} className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="flex items-center justify-between"><strong>{phase.phase}</strong><span className="text-xs text-slate-500">{n(phase.deliveries)} deliveries</span></div><div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4"><div><span className="text-[10px] uppercase text-slate-500">Batter runs</span><strong className="mt-1 block text-xl">{n(phase.batter_runs)}</strong></div><div><span className="text-[10px] uppercase text-slate-500">Runs / ball</span><strong className="mt-1 block text-xl">{d(phase.average_batter_runs_per_delivery)}</strong></div><div><span className="text-[10px] uppercase text-slate-500">4-run hits</span><strong className="mt-1 block text-xl">{n(phase.scoring_fours)}</strong></div><div><span className="text-[10px] uppercase text-slate-500">6-run hits</span><strong className="mt-1 block text-xl">{n(phase.scoring_sixes)}</strong></div></div></div>)}{!phases.length&&<p className="py-12 text-center text-sm text-slate-500">No phase statistics for this format.</p>}</div></div>
          </section>
        </>}
        <div className="rounded-2xl border border-amber-300/15 bg-amber-300/[.04] p-4 text-xs leading-6 text-amber-100/75"><Crosshair size={15} className="mr-2 inline"/>Source limitation: Cricsheet records delivery outcomes and over numbers, but not physical shot coordinates. This page therefore presents scoring distributions and phase analysis instead of fabricating a wagon-wheel or 3D shot map.</div>
        <footer className="mt-7 border-t border-white/10 pt-5 text-xs text-slate-600">HITMAN 360 · SCORING LAB · CRICSHEET MEN&apos;S JSON · ODC-BY 1.0</footer>
      </div>
    </main>
  );
}
