import { useEffect } from "react";
import {
  Activity,
  BatteryMedium,
  CircuitBoard,
  Gauge,
  HeartPulse,
  History,
  RefreshCw,
  Thermometer,
  Timer,
  X,
  Zap,
} from "lucide-react";
import type { PowerBank } from "@/types/powerBank";
import type { SetTaskConfig } from "@/services/serialBridge";
import { TASK_LABEL } from "@/services/powerBankService";
import {
  COLOR_HEX,
  statusColor,
} from "@/lib/powerBankColors";
import { cn } from "@/lib/utils";

const VOLTAGE_MAP: Record<number, number> = { 0: 0, 1: 5, 2: 9, 3: 12 };

interface DetailDrawerProps {
  powerBank: PowerBank | null;
  onClose: () => void;
  setTaskConfig?: SetTaskConfig;
}

export default function DetailDrawer({ powerBank, onClose, setTaskConfig }: DetailDrawerProps) {
  useEffect(() => {
    if (!powerBank) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [powerBank, onClose]);

  const open = !!powerBank;

  return (
    <>
      <div
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-30 bg-black/55 backdrop-blur-sm transition-opacity duration-300",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        className={cn(
          "glass-strong fixed right-0 top-0 z-40 flex h-full w-full max-w-[440px] flex-col",
          "border-l border-white/10 transition-transform duration-300 ease-out",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        {powerBank && (
          <DrawerContent
            powerBank={powerBank}
            onClose={onClose}
            setTaskConfig={setTaskConfig}
          />
        )}
      </aside>
    </>
  );
}

function DrawerContent({
  powerBank,
  onClose,
  setTaskConfig,
}: {
  powerBank: PowerBank;
  onClose: () => void;
  setTaskConfig?: SetTaskConfig;
}) {
  const sColor = statusColor(powerBank.task);
  const sHex = COLOR_HEX[sColor];
  const charging = powerBank.task === "charge";
  const discharging = powerBank.task === "discharge";
  const isEmpty = powerBank.task === "none";

  const hasSetTask = !!setTaskConfig;

  return (
    <>
      <div className="relative flex items-center justify-between border-b border-white/8 px-5 py-4">
        <div className="flex items-center gap-3">
          <div
            className="grid h-10 w-10 place-items-center rounded-lg font-mono text-sm font-bold ring-1"
            style={{ color: sHex, background: `${sHex}12`, boxShadow: `inset 0 0 12px ${sHex}22` }}
          >
            {String(powerBank.slot).padStart(2, "0")}
          </div>
          <div>
            <div className="font-display text-base font-bold tracking-wide text-white">
              {isEmpty ? "仓道空置" : powerBank.id}
            </div>
            <div className="font-mono text-[11px] text-white/45">槽位 #{powerBank.slot} · 详情面板</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid h-8 w-8 place-items-center rounded-lg bg-white/5 text-white/60 ring-1 ring-white/10 transition hover:bg-danger/15 hover:text-danger"
          aria-label="关闭"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5">
        {/* 任务状态横幅 */}
        <div
          className="mb-5 flex items-center justify-between rounded-xl px-4 py-3 ring-1"
          style={{ background: `${sHex}10`, borderColor: `${sHex}33` }}
        >
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              {(charging || discharging) && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-70"
                  style={{ background: sHex }}
                />
              )}
              <span
                className="relative inline-flex h-2.5 w-2.5 rounded-full"
                style={{ background: sHex, boxShadow: `0 0 8px ${sHex}` }}
              />
            </span>
            <span className="text-sm font-semibold" style={{ color: sHex }}>
              {TASK_LABEL[powerBank.task]}
            </span>
          </div>
          <span className="font-mono text-[11px] text-white/40">
            {isEmpty ? "无充电宝" : charging ? "充电中" : discharging ? "放电中" : "空闲"}
          </span>
        </div>

        {isEmpty ? (
          <div className="flex flex-col items-center justify-center py-12 text-white/35">
            <Activity className="h-12 w-12 mb-3 opacity-40" />
            <span className="text-sm">该仓道当前无充电宝</span>
          </div>
        ) : (
          <>
            {/* 电池状态：电量 + 健康度 */}
            <Section title="电池状态" icon={<Activity className="h-4 w-4" />}>
              <div className="space-y-3 rounded-lg bg-base-950/50 px-3 py-3 ring-1 ring-white/5">
                {/* 电量 SOC */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-white/45">
                      <BatteryMedium className="h-3.5 w-3.5 text-cyan" />
                      电量 SOC
                    </span>
                    <span className="font-mono text-sm font-bold tnum text-cyan">{powerBank.soc}%</span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="relative h-full rounded-full transition-[width] duration-700 ease-out"
                      style={{
                        width: `${Math.min(100, powerBank.soc)}%`,
                        background: "linear-gradient(90deg, #00e5ff88, #00e5ff)",
                        boxShadow: "0 0 8px #00e5ff66",
                      }}
                    />
                  </div>
                </div>

                {/* 健康度 SOH */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-white/45">
                      <HeartPulse className="h-3.5 w-3.5" style={{ color: sHex }} />
                      健康度 SOH
                    </span>
                    <span className="font-mono text-sm font-bold tnum" style={{ color: sHex }}>{powerBank.health}%</span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="relative h-full rounded-full transition-[width] duration-700 ease-out"
                      style={{
                        width: `${powerBank.health}%`,
                        background: `linear-gradient(90deg, ${sHex}88, ${sHex})`,
                        boxShadow: `0 0 8px ${sHex}66`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </Section>

            {/* 实时参数 */}
            <Section title="实时参数" icon={<CircuitBoard className="h-4 w-4" />}>
              <div className="grid grid-cols-2 gap-2.5">
                <Param
                  icon={<Zap className="h-3.5 w-3.5" />}
                  label="电压"
                  value={powerBank.voltage.toFixed(2)}
                  unit="V"
                />
                <Param
                  icon={<Zap className="h-3.5 w-3.5" />}
                  label="电流"
                  value={powerBank.current.toFixed(2)}
                  unit="A"
                  warn={discharging}
                />
                <Param
                  icon={<Activity className="h-3.5 w-3.5" />}
                  label="实时电量"
                  value={String(powerBank.soc)}
                  unit="%"
                />
                <Param
                  icon={<Thermometer className="h-3.5 w-3.5" />}
                  label="芯片温度"
                  value={String(powerBank.chipTemperature)}
                  unit="℃"
                  warn={powerBank.chipTemperature >= 45}
                />
                <Param
                  icon={<RefreshCw className="h-3.5 w-3.5" />}
                  label="循环次数"
                  value={String(powerBank.cyclecount)}
                  unit="次"
                />
                <Param
                  icon={<Gauge className="h-3.5 w-3.5" />}
                  label="健康度"
                  value={String(powerBank.health)}
                  unit="%"
                />
              </div>
            </Section>

            {/* 任务统计 */}
            <Section title="任务统计" icon={<Gauge className="h-4 w-4" />}>
              <div className="grid grid-cols-2 gap-2.5">
                <Param
                  icon={<Zap className="h-3.5 w-3.5" />}
                  label="已充电次数"
                  value={String(powerBank.chargeCount)}
                  unit="次"
                />
                <Param
                  icon={<Zap className="h-3.5 w-3.5" />}
                  label="已放电次数"
                  value={String(powerBank.dischargeCount)}
                  unit="次"
                />
                <Param
                  icon={<CircuitBoard className="h-3.5 w-3.5" />}
                  label="循环充电"
                  value={powerBank.isLoop ? "是" : "否"}
                  unit=""
                />
                <Param
                  icon={<CircuitBoard className="h-3.5 w-3.5" />}
                  label="预设电压"
                  value={String(VOLTAGE_MAP[powerBank.voltagePara] ?? 0)}
                  unit="V"
                />
                <Param
                  icon={<CircuitBoard className="h-3.5 w-3.5" />}
                  label="预设电流"
                  value={String(powerBank.currentPara * 100)}
                  unit="mA"
                />
              </div>
            </Section>

            {/* 下发设置参数 */}
            {hasSetTask && setTaskConfig && (
              <Section title="下发设置参数" icon={<History className="h-4 w-4" />}>
                <div className="rounded-lg bg-cyan/5 px-3 py-3 ring-1 ring-cyan/15">
                  <div className="mb-3 flex items-center gap-2 text-[10px] uppercase tracking-wider text-white/40">
                    <Timer className="h-3.5 w-3.5 text-cyan/70" />
                    下发时间
                    <span className="ml-auto font-mono text-white/50 normal-case">
                      {setTaskConfig.timestamp}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Param
                      icon={<Zap className="h-3.5 w-3.5" />}
                      label="任务类型"
                      value={setTaskConfig.task_name}
                      unit=""
                    />
                    <Param
                      icon={<Zap className="h-3.5 w-3.5" />}
                      label="放电电压"
                      value={String(setTaskConfig.voltage)}
                      unit="V"
                    />
                    <Param
                      icon={<Zap className="h-3.5 w-3.5" />}
                      label="放电电流"
                      value={String(setTaskConfig.current)}
                      unit="mA"
                    />
                    <Param
                      icon={<Timer className="h-3.5 w-3.5" />}
                      label="间隔时间"
                      value={setTaskConfig.interval === 0 ? '无' : String(setTaskConfig.interval)}
                      unit={setTaskConfig.interval === 0 ? '' : '分钟'}
                    />
                    <Param
                      icon={<RefreshCw className="h-3.5 w-3.5" />}
                      label="循环充电"
                      value={setTaskConfig.is_loop ? "是" : "否"}
                      unit=""
                    />
                  </div>
                </div>
              </Section>
            )}
          </>
        )}
      </div>
    </>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6">
      <div className="mb-2.5 flex items-center gap-2 text-white/55">
        <span className="text-cyan/80">{icon}</span>
        <h3 className="text-xs font-semibold uppercase tracking-wider">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function Param({
  icon,
  label,
  value,
  unit,
  warn,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  warn?: boolean;
}) {
  return (
    <div className="rounded-lg bg-base-950/50 px-3 py-2.5 ring-1 ring-white/5">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/35">
        <span className={warn ? "text-danger" : ""}>{icon}</span>
        {label}
      </div>
      <div className={cn("mt-1 font-mono text-base font-semibold tnum", warn ? "text-danger" : "text-white")}>
        {value}
        {unit && <span className="ml-1 text-[11px] font-normal text-white/40">{unit}</span>}
      </div>
    </div>
  );
}
