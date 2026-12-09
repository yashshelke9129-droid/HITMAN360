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
          className="hitman-loader fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#102b25]/96 px-6 backdrop-blur-xl"
          role="status"
          aria-live="polite"
          aria-label="Loading HITMAN 360"
        >
          <div className="pointer-events-none absolute h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(227,180,63,0.18),transparent_68%)] blur-2xl" />

          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="relative flex flex-col items-center text-center"
          >
            <div className="relative flex h-40 w-40 items-center justify-center sm:h-44 sm:w-44">
              <div className="animate-orbit-slow absolute inset-0 rounded-full border border-dashed border-[#e3b43f]/40" />
              <div className="animate-orbit-reverse absolute inset-2.5 rounded-full border border-[#8bb99a]/35 border-t-[#e3b43f] border-r-transparent" />
              <div className="relative h-28 w-28 overflow-hidden rounded-full border-2 border-[#e3b43f]/55 bg-[#183b2d] shadow-[0_0_45px_rgba(227,180,63,0.2)] sm:h-32 sm:w-32">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/Hitman.jpg"
                  alt="Rohit Sharma - HITMAN 360"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>

            <div className="mt-6 text-xl font-black tracking-[0.2em] text-white sm:text-2xl">
              HITMAN <span className="text-[#e3b43f]">360</span>
            </div>
            <div className="mt-1.5 text-[10px] font-bold tracking-[0.24em] text-[#a9c4b2] uppercase">
              Rohit Sharma · Career Intelligence
            </div>

            <div className="mt-5 h-1 w-48 overflow-hidden rounded-full bg-[#284c3a]">
              <div className="animate-loader-bar h-full w-20 rounded-full bg-gradient-to-r from-[#1c6948] via-[#e3b43f] to-[#c8494c]" />
            </div>

            <div className="mt-3 text-[11px] font-medium text-[#b2c6b8]">
              {statusText}
            </div>

            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#e3b43f]/25 bg-[#17382b]/85 px-3.5 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#f0d16f] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a9db70] shadow-[0_0_8px_#a9db70]" />
              By Yash Shelke
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
