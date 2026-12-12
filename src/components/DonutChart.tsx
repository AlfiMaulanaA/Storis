"use client";

export interface DonutSegment {
  label: string;
  value: number;
  displayValue: string;
  color: string;
}

export function DonutChart({
  title,
  centerValue,
  centerLabel,
  segments,
}: {
  title: string;
  centerValue: string;
  centerLabel: string;
  segments: DonutSegment[];
}) {
  const size = 148;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const total = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0);

  let cumulativePercent = 0;
  const arcs =
    total > 0
      ? segments
          .filter((s) => s.value > 0)
          .map((s) => {
            const pct = s.value / total;
            const dashLength = pct * circumference;
            const offset = -cumulativePercent * circumference;
            cumulativePercent += pct;
            return {
              ...s,
              pct,
              dashArray: `${dashLength} ${circumference - dashLength}`,
              dashOffset: offset,
            };
          })
      : [];

  return (
    <div className="rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155] p-4 flex flex-col">
      <h3 className="text-xs font-semibold text-[#444746] dark:text-[#CBD5E1] mb-3">
        {title}
      </h3>

      <div className="flex flex-col items-center">
        <div className="relative" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="-rotate-90"
            role="img"
            aria-label={title}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              className="text-[#E5E9F0] dark:text-[#334155]"
            />
            {arcs.map((arc) => (
              <circle
                key={arc.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth={strokeWidth}
                strokeDasharray={arc.dashArray}
                strokeDashoffset={arc.dashOffset}
                strokeLinecap="butt"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <span className="text-sm font-bold text-[#1F1F1F] dark:text-[#F1F5F9] tabular-nums leading-tight">
              {centerValue}
            </span>
            <span className="text-[10px] text-[#5F6368] dark:text-[#94A3B8] mt-0.5">
              {centerLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-1.5 text-xs">
        {segments.map((s) => {
          const pctText = total > 0 ? `${Math.round((s.value / total) * 100)}%` : "0%";
          return (
            <div key={s.label} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span className="text-[#444746] dark:text-[#CBD5E1] truncate">
                  {s.label}
                </span>
              </div>
              <span className="font-medium text-[#1F1F1F] dark:text-[#F1F5F9] tabular-nums shrink-0">
                {s.displayValue}{" "}
                <span className="text-[#5F6368] dark:text-[#94A3B8] font-normal">
                  ({pctText})
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
