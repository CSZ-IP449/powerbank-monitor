import { COLOR_HEX, healthColor, healthGrade } from "@/lib/powerBankColors";
import { cn } from "@/lib/utils";

interface HealthBarProps {
  /** 健康度百分比 0-100 */
  health: number;
  className?: string;
}

/**
 * 电池健康度（SOH）进度条
 */
export default function HealthBar({ health, className }: HealthBarProps) {
  const color = healthColor(health);
  const hex = COLOR_HEX[color];
  const clamped = Math.max(0, Math.min(100, health));

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-white/45">
            健康度 SOH
          </span>
          <span
            className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
            style={{ color: hex, background: `${hex}1a` }}
          >
            {healthGrade(clamped)}
          </span>
        </div>
        <span className="font-mono text-sm font-semibold tnum" style={{ color: hex }}>
          {Math.round(clamped)}%
        </span>
      </div>

      <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
        {/* 分段背景 */}
        <div className="pointer-events-none absolute inset-0 flex">
          {Array.from({ length: 20 }).map((_, i) => (
            <div key={i} className="flex-1 border-r border-base-950/60 last:border-r-0" />
          ))}
        </div>
        <div
          className="relative h-full rounded-full transition-[width] duration-700 ease-out"
          style={{
            width: `${clamped}%`,
            background: `linear-gradient(90deg, ${hex}88, ${hex})`,
            boxShadow: `0 0 10px ${hex}66`,
          }}
        />
      </div>
    </div>
  );
}
