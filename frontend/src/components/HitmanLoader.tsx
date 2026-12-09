"use client";

import { AnimatePresence, motion } from "framer-motion";

interface HitmanLoaderProps {
  visible: boolean;
  statusText?: string;
}

export function HitmanLoader({
  visible,
  statusText = "Initializing career intelligence...",
}: HitmanLoaderProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="hitman-loader"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="hitman-loader fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#030b12]/96 px-6 backdrop-blur-xl"
          role="status"
          aria-live="polite"
          aria-label="Loading HITMAN 360"
        >
          <div className="pointer-events-none absolute h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(58,151,255,0.22),transparent_68%)] blur-2xl" />

          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="relative flex flex-col items-center text-center"
          >
            <div className="relative flex h-40 w-40 items-center justify-center sm:h-44 sm:w-44">
              <div className="animate-orbit-slow absolute inset-0 rounded-full border border-dashed border-[#58a6ff]/40" />
              <div className="animate-orbit-reverse absolute inset-2.5 rounded-full border border-[#55d6e8]/30 border-t-[#69baff] border-r-transparent" />
              <div className="relative h-28 w-28 overflow-hidden rounded-full border-2 border-[#69baff]/55 bg-[#0b1f38] shadow-[0_0_45px_rgba(58,151,255,0.35)] sm:h-32 sm:w-32">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/Hitman.jpg"
                  alt="Rohit Sharma - HITMAN 360"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>

            <div className="mt-6 text-xl font-black tracking-[0.2em] text-white sm:text-2xl">
              HITMAN <span className="text-[#58a6ff]">360</span>
            </div>
            <div className="mt-1.5 text-[10px] font-bold tracking-[0.24em] text-[#7ea6cf] uppercase">
              Rohit Sharma · Career Intelligence
            </div>

            <div className="mt-5 h-1 w-48 overflow-hidden rounded-full bg-[#122944]">
              <div className="animate-loader-bar h-full w-20 rounded-full bg-gradient-to-r from-[#3e8cff] via-[#55d6e8] to-[#58a6ff]" />
            </div>

            <div className="mt-3 text-[11px] font-medium text-[#849cb8]">
              {statusText}
            </div>

            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#58a6ff]/20 bg-[#0d223b]/80 px-3.5 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#9ec8f5] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#55d6e8] shadow-[0_0_8px_#55d6e8]" />
              By Yash Shelke
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
