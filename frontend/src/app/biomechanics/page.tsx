"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Bone,
  CircleDot,
  Eye,
  EyeOff,
  Footprints,
  Hand,
  Info,
  RotateCcw,
  Scan,
  ShieldCheck,
  Target,
} from "lucide-react";

const CricketStanceScene = dynamic(() => import("@/components/CricketStanceScene"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full min-h-[420px] place-items-center bg-[#071422]">
      <div className="text-center">
        <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-sky-300/20 border-t-sky-300" />
        <p className="mt-4 text-[10px] font-bold uppercase tracking-[.22em] text-sky-200">Preparing 3D athlete model</p>
      </div>
    </div>
  ),
});

type ViewMode = "front" | "side" | "rear";

const viewOptions: Array<{ id: ViewMode; label: string; rotation: number }> = [
  { id: "front", label: "Front 3/4", rotation: 0 },
  { id: "side", label: "Side", rotation: Math.PI / 2 },
  { id: "rear", label: "Rear", rotation: Math.PI },
];

const analystPoints = [
  {
    id: "base",
    title: "Base & lower body",
    value: "Staggered, flexed base",
    icon: Footprints,
    accent: "text-cyan-300",
    note: "A stable foot base and soft knee flexion create a platform for balance and ground-up force transfer. Check knee tracking and foot pressure in real footage.",
    cue: "Watch the front knee and the distance between the feet.",
  },
  {
    id: "head",
    title: "Head & visual alignment",
    value: "Quiet head position",
    icon: Eye,
    accent: "text-sky-300",
    note: "A relatively quiet head helps the batter maintain visual tracking through the bowler's release and the ball's approach. The model shows a coaching reference, not measured head movement.",
    cue: "Look for unnecessary lateral movement before contact.",
  },
  {
    id: "hands",
    title: "Hands & bat control",
    value: "Compact two-hand grip",
    icon: Hand,
    accent: "text-violet-300",
    note: "Hands close to the body can support a compact backlift and controlled bat-face presentation. Grip pressure and actual hand separation require video or sensor evidence.",
    cue: "Check whether the hands stay connected to the body's rotation.",
  },
  {
    id: "front-side",
    title: "Front-side organisation",
    value: "Prepared lead side",
    icon: Target,
    accent: "text-amber-300",
    note: "The lead side helps organise the body through the shot. Front-knee position, hip rotation and trunk control should be assessed together rather than in isolation.",
    cue: "Review the front leg from landing through the follow-through.",
  },
];

const phases = [
  { label: "SET-UP", detail: "Establish a comfortable base, balanced posture and clear view of the bowler." },
  { label: "LOAD", detail: "Coordinate the backlift, hands and lower-body preparation without losing balance." },
  { label: "CONTACT", detail: "Assess head stability, bat-face control and the body's position at impact." },
  { label: "FOLLOW-THROUGH", detail: "Review deceleration, balance recovery and the direction of the finishing movement." },
];

export default function BiomechanicsPage() {
  const [view, setView] = useState<ViewMode>("front");
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [showCallouts, setShowCallouts] = useState(true);

  const rotation = useMemo(
    () => viewOptions.find((option) => option.id === view)?.rotation ?? 0,
    [view],
  );

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050d17] text-slate-100">
      <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: "radial-gradient(ellipse at 16% 0%, rgba(21,108,170,.2), transparent 40%), radial-gradient(ellipse at 95% 35%, rgba(21,132,126,.12), transparent 34%)" }} />
      <div className="relative mx-auto max-w-[1600px] px-4 py-6 sm:px-7 lg:px-10">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl border border-sky-300/25 bg-sky-300/10 text-sm font-black tracking-tight text-sky-200">H360</div>
            <div>
              <div className="text-xs font-black tracking-[.19em] text-white">HITMAN 360</div>
              <div className="mt-1 text-[9px] font-bold tracking-[.2em] text-slate-500">PLAYER PERFORMANCE INTELLIGENCE</div>
            </div>
          </div>
          <Link href="/" className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.035] px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:border-sky-300/30 hover:text-white">
            <ArrowLeft size={14} /> Command Center
          </Link>
        </header>

        <section className="mb-7 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.24em] text-cyan-300">
              <Activity size={13} /> Sports analysis / Biomechanics workspace
            </div>
            <h1 className="text-3xl font-black tracking-[-.045em] text-white sm:text-4xl">3D Stance Lab</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
              Explore a right-handed batter reference stance in three dimensions, inspect the kinetic chain and review practical coaching cues from a sports analyst&apos;s perspective.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/[.06] px-3 py-2 text-[9px] font-extrabold uppercase tracking-[.13em] text-emerald-200">
              <ShieldCheck size={12} /> Interactive 3D model
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/[.05] px-3 py-2 text-[9px] font-extrabold uppercase tracking-[.13em] text-amber-100">
              <Info size={12} /> Reference stance
            </span>
          </div>
        </section>

        <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "PLAYER PROFILE", value: "Rohit Sharma", sub: "Right-hand batting reference" },
            { label: "STANCE TYPE", value: "Balanced set-up", sub: "Staggered base · soft knees" },
            { label: "ANALYSIS LENS", value: "Kinetic chain", sub: "Base → hips → trunk → hands" },
            { label: "MODEL STATUS", value: "Procedural 3D", sub: "Not motion-captured footage" },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-white/[.085] bg-[#0a1725]/90 px-4 py-4 shadow-[0_12px_38px_rgba(0,0,0,.16)]">
              <div className="text-[9px] font-extrabold tracking-[.18em] text-slate-500">{item.label}</div>
              <div className="mt-2 text-lg font-extrabold tracking-tight text-white">{item.value}</div>
              <div className="mt-1 text-[11px] text-slate-500">{item.sub}</div>
            </div>
          ))}
        </section>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,.8fr)]">
          <section className="overflow-hidden rounded-[26px] border border-sky-300/15 bg-[#081523] shadow-[0_26px_80px_rgba(0,0,0,.32)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] px-5 py-4">
              <div>
                <div className="text-[9px] font-extrabold tracking-[.2em] text-sky-300">3D ATHLETE VIEWER</div>
                <h2 className="mt-1 text-sm font-bold text-white">Right-handed batting stance</h2>
              </div>
              <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[.12em] text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Drag to rotate · Scroll to zoom
              </div>
            </div>

            <div className="relative h-[470px] sm:h-[590px]">
              <CricketStanceScene rotation={rotation} showSkeleton={showSkeleton} showCallouts={showCallouts} />
              <div className="pointer-events-none absolute left-4 top-4 rounded-lg border border-white/10 bg-slate-950/75 px-3 py-2 backdrop-blur">
                <div className="text-[8px] font-extrabold tracking-[.2em] text-slate-500">SUBJECT</div>
                <div className="mt-1 text-[11px] font-bold text-slate-200">BATTER / RH</div>
              </div>
              <div className="pointer-events-none absolute bottom-4 left-4 rounded-lg border border-white/10 bg-slate-950/75 px-3 py-2 backdrop-blur">
                <div className="text-[8px] font-extrabold tracking-[.2em] text-slate-500">VISUALISATION</div>
                <div className="mt-1 text-[10px] font-semibold text-slate-300">Stylised body geometry · protective equipment</div>
              </div>
              <div className="pointer-events-none absolute right-4 top-4 flex items-center gap-2 rounded-lg border border-white/10 bg-slate-950/75 px-3 py-2 backdrop-blur">
                <CircleDot size={12} className="text-cyan-300" />
                <span className="text-[9px] font-bold uppercase tracking-[.12em] text-cyan-100">Live 3D scene</span>
              </div>
            </div>

            <div className="flex flex-col gap-4 border-t border-white/[.07] bg-[#091827] px-4 py-4 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {viewOptions.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setView(option.id)}
                      className={`rounded-lg border px-3 py-2 text-[10px] font-bold transition ${view === option.id ? "border-sky-300/35 bg-sky-300/10 text-sky-100" : "border-white/10 bg-white/[.025] text-slate-400 hover:border-white/20 hover:text-white"}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <button onClick={() => setView("front")} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-[10px] font-bold text-slate-400 transition hover:text-white">
                  <RotateCcw size={12} /> Reset view
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setShowSkeleton((value) => !value)}
                  aria-pressed={showSkeleton}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-[10px] font-bold transition ${showSkeleton ? "border-teal-300/35 bg-teal-300/10 text-teal-100" : "border-white/10 bg-white/[.025] text-slate-400 hover:text-white"}`}
                >
                  <Bone size={13} /> {showSkeleton ? "Hide skeleton overlay" : "Show skeleton overlay"}
                </button>
                <button
                  onClick={() => setShowCallouts((value) => !value)}
                  aria-pressed={showCallouts}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-[10px] font-bold transition ${showCallouts ? "border-sky-300/35 bg-sky-300/10 text-sky-100" : "border-white/10 bg-white/[.025] text-slate-400 hover:text-white"}`}
                >
                  {showCallouts ? <Eye size={13} /> : <EyeOff size={13} />} {showCallouts ? "Hide equipment labels" : "Show equipment labels"}
                </button>
              </div>
            </div>
          </section>

          <aside className="space-y-4">
            <section className="rounded-[24px] border border-white/10 bg-[#0a1725] p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[9px] font-extrabold tracking-[.2em] text-cyan-300">ANALYST&apos;S BREAKDOWN</div>
                  <h2 className="mt-1 text-lg font-extrabold text-white">Movement checkpoints</h2>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/[.07] text-cyan-200"><Scan size={18} /></div>
              </div>
              <p className="mt-2 text-[11px] leading-5 text-slate-500">Use these checkpoints when reviewing a real batting clip. They are coaching observations, not measurements extracted from the Cricsheet archive.</p>

              <div className="mt-5 space-y-3">
                {analystPoints.map((point, index) => {
                  const Icon = point.icon;
                  return (
                    <article key={point.id} className="rounded-2xl border border-white/[.07] bg-white/[.025] p-4">
                      <div className="flex items-start gap-3">
                        <div className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-slate-950/50 ${point.accent}`}>
                          <Icon size={15} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-[11px] font-extrabold text-slate-100">{point.title}</h3>
                            <span className="text-[8px] font-black tracking-[.16em] text-slate-600">0{index + 1}</span>
                          </div>
                          <div className={`mt-1 text-xs font-bold ${point.accent}`}>{point.value}</div>
                          <p className="mt-2 text-[10px] leading-[1.65] text-slate-400">{point.note}</p>
                          <div className="mt-3 border-t border-white/[.06] pt-2 text-[9px] font-semibold text-slate-500">
                            <span className="text-slate-300">ANALYST CUE</span> · {point.cue}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="rounded-[24px] border border-sky-300/15 bg-gradient-to-br from-sky-400/[.09] to-cyan-300/[.025] p-5">
              <div className="text-[9px] font-extrabold tracking-[.2em] text-sky-200">PERFORMANCE INTERPRETATION</div>
              <h3 className="mt-2 text-base font-extrabold text-white">Read the kinetic chain</h3>
              <p className="mt-2 text-[11px] leading-6 text-slate-300">
                Batting mechanics are a linked sequence. Evaluate the base, pelvis, trunk, shoulder line and hands as one coordinated action rather than treating a single joint position as a performance score.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-[9px] font-bold uppercase tracking-[.12em] text-slate-400">
                <span className="rounded-md border border-white/10 bg-slate-950/45 px-2 py-1.5">Base</span>
                <span className="text-sky-300">→</span>
                <span className="rounded-md border border-white/10 bg-slate-950/45 px-2 py-1.5">Hips</span>
                <span className="text-sky-300">→</span>
                <span className="rounded-md border border-white/10 bg-slate-950/45 px-2 py-1.5">Trunk</span>
                <span className="text-sky-300">→</span>
                <span className="rounded-md border border-white/10 bg-slate-950/45 px-2 py-1.5">Hands</span>
              </div>
            </section>
          </aside>
        </div>

        <section className="mt-6 rounded-[24px] border border-white/10 bg-[#091725] p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[9px] font-extrabold tracking-[.2em] text-sky-300">ANALYSIS FRAMEWORK</div>
              <h2 className="mt-1 text-lg font-extrabold text-white">Four phases to review in batting footage</h2>
            </div>
            <div className="text-[9px] font-semibold uppercase tracking-[.12em] text-slate-600">Video-analysis checklist</div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {phases.map((phase, index) => (
              <article key={phase.label} className="rounded-2xl border border-white/[.07] bg-white/[.025] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-black tracking-[.18em] text-sky-200">{phase.label}</span>
                  <span className="text-xs font-black text-slate-700">0{index + 1}</span>
                </div>
                <p className="mt-3 text-[10px] leading-[1.7] text-slate-400">{phase.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
          <div className="rounded-[22px] border border-amber-300/15 bg-amber-300/[.045] p-5">
            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.18em] text-amber-100">
              <Info size={14} /> Data integrity & interpretation
            </div>
            <p className="mt-3 text-[11px] leading-6 text-amber-50/75">
              Cricsheet provides ball-by-ball events and scorecard information. It does not provide body-pose landmarks, joint-angle time series, bat-sensor readings or verified 3D coordinates. This page therefore uses a stylised procedural athlete and general coaching principles. It is not a photogrammetric reconstruction, medical assessment or measured analysis of Rohit Sharma&apos;s actual batting motion.
            </p>
          </div>
          <div className="rounded-[22px] border border-white/10 bg-[#091725] p-5">
            <div className="text-[9px] font-extrabold tracking-[.18em] text-slate-500">MODEL CONTROLS</div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-[10px] text-slate-400">
              <div className="flex items-center gap-2"><RotateCcw size={14} className="text-sky-300" /> Orbit / rotate</div>
              <div className="flex items-center gap-2"><CircleDot size={14} className="text-sky-300" /> Zoom / inspect</div>
              <div className="flex items-center gap-2"><Bone size={14} className="text-teal-300" /> Skeleton overlay</div>
              <div className="flex items-center gap-2"><Eye size={14} className="text-sky-300" /> Equipment callouts</div>
            </div>
          </div>
        </section>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] pt-5 text-[9px] font-semibold tracking-[.12em] text-slate-600">
          <span>HITMAN 360 · 3D STANCE LAB · SPORTS ANALYST WORKSPACE</span>
          <span>DATA SOURCE: CRICSHEET MEN&apos;S JSON · ODC-BY 1.0</span>
        </footer>
      </div>
    </main>
  );
}
