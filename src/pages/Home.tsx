import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ServerCrash } from "lucide-react";
import type { CabinetInfo, PowerBank } from "@/types/powerBank";
import {
  fetchCabinetInfo,
  fetchPowerBanks,
  refreshPowerBanks,
} from "@/services/powerBankService";
import { getSetTaskConfig, type SetTaskConfig } from "@/services/serialBridge";
import TopStatusBar from "@/components/TopStatusBar";
import PowerBankCard from "@/components/PowerBankCard";
import DetailDrawer from "@/components/DetailDrawer";
import { SetTaskDialog } from "@/components/SetTaskDialog";

export default function Home() {
  const [cabinet, setCabinet] = useState<CabinetInfo | null>(null);
  const [powerBanks, setPowerBanks] = useState<PowerBank[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<PowerBank | null>(null);
  const [showSetTask, setShowSetTask] = useState(false);
  const [setTaskConfigs, setSetTaskConfigs] = useState<Map<number, SetTaskConfig>>(new Map());
  const [isDegraded, setIsDegraded] = useState(false);

  // 加载设置参数（间隔时间等）
  const loadConfigs = useCallback(async () => {
    try {
      const configs = await getSetTaskConfig();
      setSetTaskConfigs(configs);
    } catch {
      // 后端可能还没启动，忽略错误
    }
  }, []);

  // 首次加载
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const [cab, pbResult] = await Promise.all([
          fetchCabinetInfo(),
          fetchPowerBanks(),
          loadConfigs(),
        ]);
        if (!active) return;
        setCabinet(cab);
        setPowerBanks(pbResult.powerbanks);
        setIsDegraded(pbResult.degraded);
      } catch {
        if (active) setError("数据加载失败，请稍后重试");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadConfigs]);

  // 手动刷新
  const handleRefresh = useCallback(async () => {
    if (refreshing) return;
    try {
      setRefreshing(true);
      const result = await refreshPowerBanks(powerBanks);
      setPowerBanks(result.powerbanks);
      setIsDegraded(result.degraded);
      setSelected((prev) =>
        prev ? result.powerbanks.find((p) => p.id === prev.id) ?? prev : prev,
      );
    } finally {
      setRefreshing(false);
    }
  }, [powerBanks, refreshing]);

  // 自动刷新（每 6 秒一次）
  useEffect(() => {
    if (loading || error) return;
    const id = setInterval(() => {
      setPowerBanks((prev) => {
        refreshPowerBanks(prev).then((result) => {
          setPowerBanks(result.powerbanks);
          setIsDegraded(result.degraded);
          setSelected((cur) => (cur ? result.powerbanks.find((p) => p.id === cur.id) ?? cur : cur));
        });
        return prev;
      });
    }, 6000);
    return () => clearInterval(id);
  }, [loading, error]);

  // 统计概览
  const stats = useMemo(() => {
    const total = powerBanks.length;
    const charging = powerBanks.filter((p) => p.task === "charge").length;
    const discharging = powerBanks.filter((p) => p.task === "discharge").length;
    const idle = powerBanks.filter((p) => p.task === "idle").length;
    return { total, charging, discharging, idle };
  }, [powerBanks]);

  return (
    <div className="app-bg flex h-full flex-col overflow-hidden">
      <div className="relative z-10 flex h-full flex-col gap-5 p-5 lg:p-7">
        {/* 顶部状态栏 */}
        {cabinet && (
          <TopStatusBar
            cabinet={cabinet}
            powerBanks={powerBanks}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            onOpenSetTask={() => setShowSetTask(true)}
          />
        )}

        {/* 加载态 */}
        {loading && <LoadingState />}

        {/* 错误态 */}
        {error && !loading && (
          <ErrorState message={error} onRetry={() => window.location.reload()} />
        )}

        {/* 主内容 */}
        {!loading && !error && cabinet && (
          <main className="flex min-h-0 flex-1 flex-col gap-4">
            {/* 概览条 */}
            <OverviewBar stats={stats} isDegraded={isDegraded} />

            {/* 充电宝卡片网格 */}
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto sm:grid-cols-2 xl:grid-cols-4 pr-1">
              {powerBanks.map((pb, i) => (
                <PowerBankCard
                  key={pb.id}
                  powerBank={pb}
                  index={i}
                  onOpen={setSelected}
                  setTaskConfig={setTaskConfigs.get(pb.slot)}
                />
              ))}
            </div>
          </main>
        )}

        {/* 底部状态条 */}
        <FooterBar />
      </div>

      {/* 详情抽屉 */}
      <DetailDrawer
        powerBank={selected}
        onClose={() => setSelected(null)}
        setTaskConfig={selected ? setTaskConfigs.get(selected.slot) : undefined}
      />

      {/* 下发指令弹窗 */}
      <SetTaskDialog
        open={showSetTask}
        onClose={() => setShowSetTask(false)}
        onSuccess={(slot) => {
          loadConfigs();
          // 如果详情抽屉正显示这个槽位的数据，也刷新一下
          setSelected((prev) =>
            prev && prev.slot === slot
              ? { ...prev }  // 触发重新渲染
              : prev
          );
        }}
      />
    </div>
  );
}

function OverviewBar({
  stats,
  isDegraded,
}: {
  stats: { total: number; charging: number; discharging: number; idle: number };
  isDegraded: boolean;
}) {
  const items = [
    { label: "总槽位", value: stats.total, color: "#00e5ff" },
    { label: "充电中", value: stats.charging, color: "#00e5ff" },
    { label: "放电中", value: stats.discharging, color: "#22e67a" },
    { label: "空闲", value: stats.idle, color: "#5a6473" },
  ];
  return (
    <div className="glass flex items-center gap-6 rounded-xl px-5 py-2.5">
      <div className="flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full bg-cyan shadow-glow-cyan" />
        <span className="text-xs font-medium uppercase tracking-wider text-white/55">
          柜体概览
        </span>
      </div>
      <div className="flex flex-1 items-center gap-6">
        {items.map((it) => (
          <div key={it.label} className="flex items-center gap-2">
            <span
              className="font-mono text-lg font-bold tnum"
              style={{ color: it.color }}
            >
              {it.value}
            </span>
            <span className="text-xs text-white/45">{it.label}</span>
          </div>
        ))}
      </div>
      <span className="font-mono text-[11px] text-white/30">每 6s 自动刷新</span>
      {isDegraded && (
        <span className="ml-2 rounded bg-amber/10 px-2 py-0.5 text-[10px] text-amber-400 ring-1 ring-amber/20">
          未连接设备，显示离线数据
        </span>
      )}
    </div>
  );
}

function FooterBar() {
  return (
    <footer className="flex items-center justify-between border-t border-white/5 pt-3 font-mono text-[11px] text-white/35">
      <span>© 2026 充电柜监控系统</span>
      <span className="flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-ok animate-breathe" />
        数据每 6s 刷新
      </span>
    </footer>
  );
}

function LoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="relative grid h-14 w-14 place-items-center">
          <span className="absolute inset-0 rounded-full border-2 border-cyan/20" />
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-cyan" />
          <span className="h-2 w-2 rounded-full bg-cyan animate-breathe" />
        </div>
        <p className="font-mono text-xs tracking-wider text-white/50">
          正在连接充电柜...
        </p>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-danger/10 ring-1 ring-danger/30">
          <ServerCrash className="h-7 w-7 text-danger" />
        </div>
        <div>
          <p className="flex items-center gap-1.5 font-medium text-danger">
            <AlertTriangle className="h-4 w-4" />
            {message}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg bg-white/5 px-4 py-2 text-xs font-medium text-white/70 ring-1 ring-white/10 transition hover:bg-cyan/10 hover:text-cyan"
          >
            重新加载
          </button>
        </div>
      </div>
    </div>
  );
}
