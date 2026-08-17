import { BatteryMedium, ChevronRight, CircuitBoard, HeartPulse, Thermometer, Timer, Zap } from "lucide-react";
import type { PowerBank } from "@/types/powerBank";
import { TASK_LABEL } from "@/services/powerBankService";
import { COLOR_HEX, healthColor, statusColor } from "@/lib/powerBankColors";
import { cn } from "@/lib/utils";

const VOLTAGE_MAP: Record<number, number> = { 0: 0, 1: 5, 2: 9, 3: 12 };

interface PowerBankCardProps {
  powerBank: PowerBank;
  index: number;
  onOpen: (pb: PowerBank) => void;
  setTaskConfig?: {
    interval: number;
    voltage: number;
    current: number;
    task_name: string;
    is_loop: boolean;
  };
}

export default function PowerBankCard({ powerBank, index, onOpen, setTaskConfig }: PowerBankCardProps) {
  const { task } = powerBank;
  const charging = task === "charge";
  const discharging = task === "discharge";
  const isEmpty = task === "none";
  const sColor = statusColor(task);
  const sHex = COLOR_HEX[sColor];
  const socClamped = Math.max(0, Math.min(100, powerBank.soc));
  const hColor = healthColor(powerBank.health);
  const hHex = COLOR_HEX[hColor];

  return (
    <button
      type="button"
      onClick={() => onOpen(powerBank)}
      style={{ animationDelay: `${index * 90}ms` }}
      className={cn(
        "glass group relative animate-card-in overflow-hidden rounded-2xl p-5 text-left",
        "transition duration-300 hover:-translate-y-1",
        "ring-1 ring-white/[0.06] hover:ring-white/15",
        isEmpty && "opacity-60",
      )}
    >
      {/* 顶部状态光带 */}
      <div
        className="absolute inset-x-0 top-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${sHex}, transparent)` }}
      />

      {/* 角标：槽位号 */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div
            className="grid h-9 w-9 place-items-center rounded-lg font-mono text-sm font-bold ring-1"
            style={{ color: sHex, background: `${sHex}12`, boxShadow: `inset 0 0 10px ${sHex}22` }}
          >
            {String(powerBank.slot).padStart(2, "0")}
          </div>
          <div className="leading-tight">
            <div className="font-display text-sm font-semibold tracking-wide text-white">
              {isEmpty ? "—" : powerBank.id}
            </div>
            {!isEmpty && (
              <div className="mt-0.5 font-mono text-[11px] text-white/40">
                循环 {powerBank.cyclecount} 次
              </div>
            )}
          </div>
        </div>

        {/* 任务标签 */}
        <div
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1"
          style={{ color: sHex, background: `${sHex}12`, borderColor: `${sHex}40` }}
        >
          {(charging || discharging) && (
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-70"
                style={{ background: sHex }}
              />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full"
                style={{ background: sHex }}
              />
            </span>
          )}
          {!(charging || discharging) && (
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: sHex, boxShadow: `0 0 6px ${sHex}` }}
            />
          )}
          {TASK_LABEL[task]}
        </div>
      </div>

      {/* 空仓遮罩 */}
      {isEmpty && (
        <div className="mt-5 flex flex-col items-center justify-center py-6 text-white/35">
          <BatteryMedium className="h-8 w-8 mb-2 opacity-40" />
          <span className="text-sm font-medium">仓道空置</span>
        </div>
      )}

      {/* 电量 + 健康度 双进度条 */}
      {!isEmpty && (
        <div className="mt-5 space-y-3">
          {/* 电量 SOC */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5">
                <BatteryMedium className="h-3.5 w-3.5 text-cyan" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-white/45">
                  电量 SOC
                </span>
              </div>
              <span className="font-mono text-xs font-semibold tnum text-cyan text-glow-cyan">
                {socClamped}%
              </span>
            </div>
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="relative h-full rounded-full transition-[width] duration-700 ease-out"
                style={{
                  width: `${socClamped}%`,
                  background: `linear-gradient(90deg, #00e5ff88, #00e5ff)`,
                  boxShadow: `0 0 8px #00e5ff66`,
                }}
              />
            </div>
          </div>

          {/* 健康度 SOH */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5">
                <HeartPulse className="h-3.5 w-3.5" style={{ color: hHex }} />
                <span className="text-[11px] font-medium uppercase tracking-wider text-white/45">
                  健康度 SOH
                </span>
              </div>
              <span className="font-mono text-xs font-semibold tnum" style={{ color: hHex }}>
                {powerBank.health}%
              </span>
            </div>
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="relative h-full rounded-full transition-[width] duration-700 ease-out"
                style={{
                  width: `${powerBank.health}%`,
                  background: `linear-gradient(90deg, ${hHex}88, ${hHex})`,
                  boxShadow: `0 0 8px ${hHex}66`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 底部参数 */}
      {!isEmpty && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Metric
            icon={<Zap className="h-3.5 w-3.5" />}
            label="电压"
            value={powerBank.voltage.toFixed(2)}
            unit="V"
          />
          <Metric
            icon={<Zap className="h-3.5 w-3.5" />}
            label="电流"
            value={powerBank.current.toFixed(2)}
            unit="A"
            warn={discharging}
          />
          <Metric
            icon={<Thermometer className="h-3.5 w-3.5" />}
            label="温度"
            value={String(powerBank.chipTemperature)}
            unit="℃"
            warn={powerBank.chipTemperature >= 45}
          />
        </div>
      )}

      {/* 预设放电参数（固定显示，不区分充/放电状态） */}
      {!isEmpty && (
        <div className="mt-3 flex items-center gap-4 rounded-lg bg-base-950/30 px-3 py-2 ring-1 ring-white/5">
          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white/35">
            <CircuitBoard className="h-3 w-3" />
            <span>预设</span>
          </div>
          <span className="font-mono text-xs text-white/70">
            {VOLTAGE_MAP[powerBank.voltagePara] ?? 0}V / {powerBank.currentPara * 100}mA
          </span>
          <span className="ml-auto text-[10px] text-white/25">放电参数</span>
        </div>
      )}

      {/* 已下发设置参数（含间隔时间） */}
      {!isEmpty && setTaskConfig && (
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-cyan/5 px-3 py-1.5 ring-1 ring-cyan/15">
          <Timer className="h-3 w-3 text-cyan/70" />
          <span className="text-[10px] text-white/50">间隔</span>
          <span className="font-mono text-xs text-cyan">
            {setTaskConfig.interval === 0 ? '无间隔时间' : `${setTaskConfig.interval} 分钟`}
          </span>
          <span className="ml-auto text-[10px] text-white/35">
            {setTaskConfig.task_name} · {setTaskConfig.is_loop ? '循环' : '单次'}
          </span>
        </div>
      )}

      {/* 计数统计 / 详情入口 */}
      <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3">
        {isEmpty ? (
          <span className="font-mono text-[11px] text-white/25">无充电宝</span>
        ) : (
          <span className="font-mono text-[11px] text-white/35">
            充 {powerBank.chargeCount} · 放 {powerBank.dischargeCount}
          </span>
        )}
        <span className="flex items-center gap-1 text-xs font-medium text-white/50 transition group-hover:text-cyan">
          详情
          <ChevronRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

interface MetricProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  warn?: boolean;
}

function Metric({ icon, label, value, unit, warn }: MetricProps) {
  return (
    <div className="rounded-lg bg-base-950/50 px-2.5 py-2 ring-1 ring-white/5">
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white/35">
        <span className={warn ? "text-danger" : ""}>{icon}</span>
        {label}
      </div>
      <div className={cn("mt-1 font-mono text-sm font-semibold tnum", warn ? "text-danger" : "text-white/90")}>
        {value}
        <span className="ml-0.5 text-[10px] font-normal text-white/40">{unit}</span>
      </div>
    </div>
  );
}
