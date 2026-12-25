interface RiskGaugeProps {
  /** 0 (safe/balanced) to 1 (high immediate concern) */
  score: number;
  label?: string;
  sublabel?: string;
  compact?: boolean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

function arcSegmentPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const s = polarToCartesian(cx, cy, r, startDeg);
  const e = polarToCartesian(cx, cy, r, endDeg);
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 0 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

const SEGMENTS = [
  { start: 180, end: 147, color: "#22C57E" },
  { start: 143, end: 109, color: "#7C5CFF" },
  { start: 105, end: 71, color: "#F5B922" },
  { start: 67, end: 34, color: "#F0442B" },
  { start: 30, end: 0, color: "#202026" },
];

export function RiskGauge({ score, label, sublabel, compact = false }: RiskGaugeProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(score) ? score : 0));
  // Needle sweeps left (180°, safe green) to right (34°, high risk red)
  const angle = 180 - clamped * 146;
  const cx = 110;
  const cy = 104;
  const r = 74;
  const tip = polarToCartesian(cx, cy, 52, angle);
  const leftBase = polarToCartesian(cx, cy, 6, angle + 90);
  const rightBase = polarToCartesian(cx, cy, 6, angle - 90);

  const toneColor =
    clamped >= 0.6
      ? "text-[#F0442B]"
      : clamped >= 0.35
        ? "text-[#F5B922]"
        : "text-[#22C57E]";

  const computedLabel =
    label ?? (clamped >= 0.6 ? "Check-in needed" : clamped >= 0.35 ? "Watch closely" : "Balanced");

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 220 120"
        className={compact ? "w-44" : "w-full max-w-[240px]"}
        aria-label={`Risk score ${Math.round(clamped * 100)} percent`}
      >
        {SEGMENTS.map((seg, i) => (
          <path
            key={i}
            d={arcSegmentPath(cx, cy, r, seg.start, seg.end)}
            fill="none"
            stroke={seg.color}
            strokeWidth={compact ? 20 : 24}
            strokeLinecap="butt"
          />
        ))}
        {/* Needle */}
        <polygon
          points={`${leftBase.x.toFixed(1)},${leftBase.y.toFixed(1)} ${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${rightBase.x.toFixed(1)},${rightBase.y.toFixed(1)}`}
          fill="#F5F5F7"
          opacity={0.92}
        />
        <circle cx={cx} cy={cy} r={8.5} fill="#18181D" stroke="#F5F5F7" strokeWidth={2.5} />
      </svg>
      <div className="-mt-1 text-center">
        <div className={`text-sm font-semibold tabular-nums ${toneColor}`}>
          {Math.round(clamped * 100)}% · {computedLabel}
        </div>
        {sublabel && <p className="mt-0.5 text-xs text-muted-foreground">{sublabel}</p>}
      </div>
    </div>
  );
}
