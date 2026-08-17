import { FileCode2, History, RefreshCw, Send, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import type { CabinetInfo, PowerBank } from "@/types/powerBank";
import { useClock } from "@/hooks/useClock";
import { useSerialStatus } from "@/contexts/SerialStatusContext";
import { cn } from "@/lib/utils";

interface TopStatusBarProps {
  cabinet: CabinetInfo;
  powerBanks: PowerBank[];
  refreshing: boolean;
  onRefresh: () => void;
  onOpenSetTask: () => void;
}

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

export default function TopStatusBar({
  cabinet,
  powerBanks,
  refreshing,
  onRefresh,
  onOpenSetTask,
}: TopStatusBarProps) {
  const now = useClock();
  const { status: serialStatus } = useSerialStatus();

  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  return (
    <header className="glass-strong relative z-20 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl px-5 py-3.5">
      {/* 左：设备标识 */}
      <div className="flex items-center gap-3">
        <div className="relative grid h-11 w-11 place-items-center rounded-xl bg-cyan/10 ring-1 ring-cyan/30">
          <Zap className="h-5 w-5 text-cyan" strokeWidth={2.2} />
          <span className="absolute inset-0 rounded-xl ring-1 ring-cyan/40 animate-pulse-ring" />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-base font-bold tracking-wide text-white text-glow-cyan">
              {cabinet.name}
            </h1>
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-white/45">
            {cabinet.totalSlots} 槽位
          </div>
        </div>
      </div>

      {/* 中：串口连接状态 + 协议入口 */}
      <div className="flex items-center gap-2">
        <Link
          to="/serial-test"
          className={cn(
            "inline-flex h-8 items-center gap-2 rounded-full px-3 py-0 ring-1 transition",
            serialStatus.connected
              ? "bg-ok/10 text-ok ring-ok/25 hover:bg-ok/20"
              : "bg-white/5 text-white/50 ring-white/10 hover:bg-white/10"
          )}
          title={serialStatus.connected ? `已连接 ${serialStatus.port}` : "未连接"}
        >
          <span className="relative flex h-2 w-2">
            {serialStatus.connected && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-70"
                style={{ background: "currentColor" }}
              />
            )}
            <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: "currentColor" }} />
          </span>
          <span className="text-xs font-medium leading-none">
            {serialStatus.connected ? `串口: ${serialStatus.port}` : "串口未连接"}
          </span>
        </Link>

        {/* 协议查询直达入口 */}
        <Link
          to="/protocol"
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/5 px-3 py-0 text-xs font-medium text-white/60 ring-1 ring-white/10 transition hover:bg-cyan/10 hover:text-cyan hover:ring-cyan/40"
          title="进入 HDLC 协议查询面板"
        >
          <FileCode2 className="h-3.5 w-3.5" />
          <span>协议查询</span>
        </Link>

        {/* 数据日志入口 */}
        <Link
          to="/data-log"
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/5 px-3 py-0 text-xs font-medium text-white/60 ring-1 ring-white/10 transition hover:bg-cyan/10 hover:text-cyan hover:ring-cyan/40"
          title="查看历史数据日志"
        >
          <History className="h-3.5 w-3.5" />
          <span>数据日志</span>
        </Link>

        {/* 下发指令按钮 */}
        <button
          type="button"
          onClick={onOpenSetTask}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-cyan/10 px-3 py-0 text-xs font-medium text-cyan ring-1 ring-cyan/30 transition hover:bg-cyan/20 hover:ring-cyan/50"
          title="下发充放电设置指令"
        >
          <Send className="h-3.5 w-3.5" />
          <span>下发指令</span>
        </button>
      </div>

      {/* 右侧统计 */}
      <div className="ml-auto flex flex-wrap items-center gap-2.5">
        {/* 时钟 */}
        <div className="flex flex-col items-end rounded-lg bg-base-950/50 px-3 py-1 ring-1 ring-white/5">
          <span className="font-mono text-sm font-semibold tnum text-cyan text-glow-cyan">
            {time}
          </span>
          <span className="font-mono text-[10px] text-white/40">{date}</span>
        </div>

        {/* 刷新按钮 */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className={cn(
            "group grid h-9 w-9 place-items-center rounded-lg bg-base-950/50 ring-1 ring-white/10 transition",
            "hover:ring-cyan/40 hover:bg-cyan/10 disabled:opacity-50",
          )}
          aria-label="刷新数据"
          title="刷新数据"
        >
          <RefreshCw
            className={cn("h-4 w-4 text-white/70 transition group-hover:text-cyan", refreshing && "animate-spin")}
          />
        </button>
      </div>
    </header>
  );
}
