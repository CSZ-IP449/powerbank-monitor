import { useState } from 'react';
import { protocolQuery, type ProtocolQueryResult, type PowerBankStatus } from '@/services/serialBridge';
import { useSerialStatus } from '@/contexts/SerialStatusContext';
import { cn } from '@/lib/utils';

const TASK_COLORS: Record<number, string> = {
  0: 'text-gray-400',
  1: 'text-green-400',
  2: 'text-blue-400',
  3: 'text-white/30',
};

export default function ProtocolPanel() {
  const [result, setResult] = useState<ProtocolQueryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [queryType, setQueryType] = useState<'all' | 'one'>('all');
  const [slotId, setSlotId] = useState(1);
  const { status: serialStatus } = useSerialStatus();

  const handleQuery = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await protocolQuery(queryType, slotId);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const powerbanks: PowerBankStatus[] = result?.parsed?.powerbanks
    ? result.parsed.powerbanks
    : result?.parsed?.powerbank
    ? [result.parsed.powerbank]
    : [];

  return (
    <div className="min-h-screen bg-base-950 text-white p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">HDLC 协议查询面板</h1>
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1",
                serialStatus.connected
                  ? "bg-ok/10 text-ok ring-ok/25"
                  : "bg-danger/10 text-danger ring-danger/25"
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: serialStatus.connected ? "currentColor" : "currentColor" }} />
              {serialStatus.connected ? `已连接 ${serialStatus.port}` : "未连接"}
            </div>
          </div>
          <p className="text-sm text-white/50 mt-1">
            通过 HDLC 协议查询充电柜数据 ·{' '}
            <a href="/" className="text-cyan hover:underline">返回主页</a>
            {' · '}
            <a href="/serial-test" className="text-cyan hover:underline">串口调试</a>
            {' · '}
            <a href="/data-log" className="text-cyan hover:underline">数据日志</a>
          </p>
        </div>

        <div className="rounded-xl bg-white/5 p-4 space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-white/50 mb-1">查询类型</label>
              <select
                value={queryType}
                onChange={(e) => setQueryType(e.target.value as 'all' | 'one')}
                className="rounded-lg bg-base-900 px-3 py-2 text-sm ring-1 ring-white/10 focus:outline-none focus:ring-cyan/40"
              >
                <option value="all">查询所有槽位</option>
                <option value="one">查询单个槽位</option>
              </select>
            </div>

            {queryType === 'one' && (
              <div>
                <label className="block text-xs text-white/50 mb-1">槽位号</label>
                <select
                  value={slotId}
                  onChange={(e) => setSlotId(Number(e.target.value))}
                  className="rounded-lg bg-base-900 px-3 py-2 text-sm ring-1 ring-white/10 focus:outline-none focus:ring-cyan/40"
                >
                  {[1, 2, 3, 4].map(n => (
                    <option key={n} value={n}>{n} 号槽位</option>
                  ))}
                </select>
              </div>
            )}

            <button
              onClick={handleQuery}
              disabled={loading}
              className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-base-950 hover:bg-cyan/80 disabled:opacity-50"
            >
              {loading ? '查询中...' : '发送 HDLC 查询'}
            </button>
          </div>

          {error && (
            <div className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {error}
            </div>
          )}

          {result && (
            <div className="text-xs text-white/40">
              查询时间: {result.timestamp} · 模式: {result.mode === 'mock' ? '离线模式' : '真实硬件'}
            </div>
          )}
        </div>

        {result && (
          <>
            <div className="rounded-xl bg-white/5 p-4 space-y-3">
              <h2 className="text-sm font-semibold text-white/70">协议帧明细</h2>

              <div>
                <div className="text-xs text-white/50 mb-1">请求帧（上位机 → 充电柜）</div>
                <div className="rounded-lg bg-black/50 p-3 font-mono text-xs text-cyan break-all">
                  {result.request_frame}
                </div>
              </div>

              <div>
                <div className="text-xs text-white/50 mb-1">响应帧（充电柜 → 上位机）</div>
                <div className="rounded-lg bg-black/50 p-3 font-mono text-xs text-green-400 break-all">
                  {result.response_frame}
                </div>
              </div>

              <div className="text-xs text-white/40 space-y-0.5">
                <div>地址: 0x{result.parsed.address.toString(16).padStart(2, '0').toUpperCase()} · 命令字: 0x{result.parsed.command.toString(16).padStart(2, '0').toUpperCase()} · CRC 校验: {result.parsed.valid ? '通过' : '失败'}</div>
              </div>
            </div>

            {powerbanks.length > 0 && (
              <div className="rounded-xl bg-white/5 p-4 space-y-3">
                <h2 className="text-sm font-semibold text-white/70">解析后的充电宝数据</h2>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-white/50 border-b border-white/10">
                        <th className="text-left py-2 px-3">槽位</th>
                        <th className="text-left py-2 px-3">任务</th>
                        <th className="text-right py-2 px-3">电压</th>
                        <th className="text-right py-2 px-3">电流</th>
                        <th className="text-right py-2 px-3">电量</th>
                        <th className="text-right py-2 px-3">温度</th>
                        <th className="text-right py-2 px-3">健康度</th>
                        <th className="text-right py-2 px-3">充/放次数</th>
                      </tr>
                    </thead>
                    <tbody>
                      {powerbanks.map(pb => (
                        <tr key={pb.slot} className="border-b border-white/5">
                          <td className="py-2 px-3 font-mono">{pb.slot}</td>
                          <td className={cn('py-2 px-3 font-medium', TASK_COLORS[pb.task] || 'text-white')}>
                            {pb.task_name}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">{pb.voltage.toFixed(2)}V</td>
                          <td className="py-2 px-3 text-right font-mono">{pb.current.toFixed(2)}A</td>
                          <td className="py-2 px-3 text-right font-mono text-cyan">{pb.soc}%</td>
                          <td className="py-2 px-3 text-right font-mono">{pb.chip_temperature}°C</td>
                          <td className="py-2 px-3 text-right font-mono">{pb.health}%</td>
                          <td className="py-2 px-3 text-right font-mono">{pb.charge_count}/{pb.discharge_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="text-xs text-white/40">
                  协议: HDLC V2.0 ·{' '}
                  <a href="/protocol" className="hover:underline" onClick={(e) => { e.preventDefault(); window.location.reload(); }}>刷新数据</a>
                </div>
              </div>
            )}
          </>
        )}

        {!result && !error && (
          <div className="rounded-xl bg-white/5 p-8 text-center text-white/40">
            点击"发送 HDLC 查询"按钮，查看协议交互过程
          </div>
        )}
      </div>
    </div>
  );
}
