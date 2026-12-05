"use client";

export function KpiSkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="kpi-grid">
      {Array.from({ length: count }).map((_, index) => (
        <div className="kpi-card" key={index} aria-hidden="true">
          <div className="kpi-top">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-7 w-7 rounded-[9px]" />
          </div>
          <div className="skeleton mt-4 h-7 w-28" />
          <div className="skeleton mt-3 h-2.5 w-36" />
        </div>
      ))}
    </div>
  );
}

export function AreaChartSkeleton() {
  const heights = ["38%", "56%", "48%", "74%", "64%", "88%", "52%", "79%", "67%", "92%"];
  return (
    <div className="flex h-full w-full flex-col justify-between pt-4 pb-2" aria-hidden="true">
      <div className="flex flex-1 items-end gap-2.5 px-2 pb-3">
        {heights.map((height, index) => (
          <div
            key={index}
            className="skeleton flex-1 rounded-t-md"
            style={{ height }}
          />
        ))}
      </div>
      <div className="flex justify-between gap-2 px-2">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="skeleton h-2.5 w-10" />
        ))}
      </div>
    </div>
  );
}

export function DonutChartSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
      <div className="relative flex h-[148px] w-[148px] items-center justify-center rounded-full">
        <div className="skeleton h-full w-full rounded-full" />
        <div className="absolute h-[94px] w-[94px] rounded-full bg-[#0c1d32]" />
      </div>
    </div>
  );
}

export function LegendSkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div className="legend-list" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div className="legend-row" key={index}>
          <div className="legend-left">
            <div className="skeleton h-2.5 w-2.5 rounded-[3px]" />
            <div className="skeleton h-3 w-14" />
          </div>
          <div className="skeleton h-3 w-12" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 7 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3 py-1" aria-hidden="true">
      <div className="grid gap-3 border-b border-[rgba(133,171,213,0.12)] pb-3" style={{ gridTemplateColumns: `2fr repeat(${cols - 1}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, index) => (
          <div key={index} className="skeleton h-2.5 w-full" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className="grid items-center gap-3 border-b border-[rgba(133,171,213,0.06)] py-2 last:border-b-0"
          style={{ gridTemplateColumns: `2fr repeat(${cols - 1}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((_, colIndex) => (
            <div
              key={colIndex}
              className={`skeleton h-3.5 ${colIndex === 0 ? "w-4/5" : "w-3/5"}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function InningsListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="innings-list" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div className="innings-row" key={index}>
          <div className="skeleton h-[29px] w-[29px] rounded-[8px]" />
          <div className="min-w-0 space-y-2">
            <div className="skeleton h-3.5 w-3/4" />
            <div className="skeleton h-2.5 w-1/2" />
          </div>
          <div className="flex flex-col items-end space-y-1.5">
            <div className="skeleton h-4 w-10" />
            <div className="skeleton h-2.5 w-12" />
          </div>
        </div>
      ))}
    </div>
  );
}
