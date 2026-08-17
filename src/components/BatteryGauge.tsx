import { COLOR_HEX, levelColor } from "@/lib/powerBankColors";
import { cn } from "@/lib/utils";

interface BatteryGaugeProps {
  /** 电量百分比 0-100 */
  level: number;
  /** 是否充电中 */
  charging: boolean;
  /** 是否故障 */
  fault: boolean;
  className?: string;
}

/**
 * 横向电池单元可视化
 * - 根据电量显示填充高度与颜色
 * - 充电中显示流光动画
 */
export default function BatteryGauge({ level, charging, fault, className }: BatteryGaugeProps) {
  const color = fault ? "danger" : levelColor(level);
  const hex = COLOR_HEX[color];
  const clamped = Math.max(0, Math.min(100, level));

  return (
    <div className={cn("relative", className)}>
      {/* 电池主体 */}
      <div className="relative h-[68px] w-full overflow-hidden rounded-lg border border-white/10 bg-base-950/70 clip-corner">
        {/* 内部分段刻度 */}
        <div className="pointer-events-none absolute inset-0 flex">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="flex-1 border-r border-white/[0.04] last:border-r-0"
            />
          ))}
        </div>

        {/* 电量填充 */}
        <div
          className="absolute inset-x-0 bottom-0 transition-[height] duration-700 ease-out"
          style={{
            height: `${clamped}%`,
            background: `linear-gradient(180deg, ${hex}, ${hex}66)`,
            boxShadow: `0 0 22px ${hex}55, inset 0 0 12px ${hex}44`,
          }}
        >
          {/* 充电流光 */}
          {charging && !fault && (
            <div className="absolute inset-0 overflow-hidden">
              <div
                className="absolute -inset-y-2 w-1/3 animate-flow"
                style={{
                  background: `linear-gradient(90deg, transparent, ${hex}aa, transparent)`,
                }}
              />
            </div>
          )}
        </div>

        {/* 故障扫描线 */}
        {fault && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute inset-x-0 h-8 animate-scan bg-danger/10" />
          </div>
        )}

        {/* 中央百分比 */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className="font-mono text-2xl font-bold tnum text-glow-cyan"
            style={{ color: hex, textShadow: `0 0 14px ${hex}66` }}
          >
            {Math.round(clamped)}
            <span className="ml-0.5 text-sm font-medium opacity-70">%</span>
          </span>
        </div>
      </div>

      {/* 电池正极 */}
      <div className="absolute -top-1 left-1/2 h-1.5 w-12 -translate-x-1/2 rounded-t-sm bg-white/15" />
    </div>
  );
}
