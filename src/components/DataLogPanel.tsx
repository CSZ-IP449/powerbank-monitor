import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, History, RefreshCw } from 'lucide-react';
import { getDataLogs, type DataLogRecord } from '@/services/serialBridge';
import { cn } from '@/lib/utils';

const TASK_STYLES: Record<string, string> = {
  '充电': 'bg-green-500/10 text-green-400 ring-green-500/20',
  '放电': 'bg-amber-500/10 text-amber-400 ring-amber-500/20',
  '空闲': 'bg-white/5 text-white/50 ring-white/10',
  '无充电宝': 'bg-white/5 text-white/30 ring-white/10',
};

export default function DataLogPanel() {
  const [dates, setDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [records, setRecords] = useState<DataLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async (date?: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await getDataLogs(date);
      setDates(res.dates);
      if (res.date) setSelectedDate(res.date);
      setRecords(res.records);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    loadLogs(date);
  };

  // 倒序：最新记录在顶部
  const sortedRecords = [...records].reverse();
  const queryCount = new Set(records.map(r => r.time)).size;
  const slotCount = new Set(records.map(r => r.slot)).size;

  return (
    <div className="min-h-screen bg-base-950 text-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* 标题区 */}
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <History className="h-6 w-6 text-cyan" />
            数据日志
          </h1>
          <p className="text-sm text-white/50 mt-1">
            查看每次协议查询记录的充电柜数据 ·{' '}
            <a href="/" className="text-cyan hover:underline">返回主页</a>
            {' · '}
            <a href="/protocol" className="text-cyan hover:underline">协议查询</a>
          </p>
        </div>

        {/* 工具栏 */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white/5 p-4">
          <select
            value={selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            disabled={loading || dates.length === 0}
            className="inline-flex h-9 items-center rounded-lg bg-base-900 px-3 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-cyan/40 disabled:opacity-50"
          >
            {dates.length === 0 && <option value="">暂无日志</option>}
            {dates.map(d => (
              <option key={d} value={d} style={{ backgroundColor: '#0a0e14', color: 'white' }}>
                {d}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => loadLogs(selectedDate)}
            disabled={loading}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-base-950/50 px-3 text-sm text-white/70 ring-1 ring-white/10 transition hover:ring-cyan/40 hover:bg-cyan/10 hover:text-cyan disabled:opacity-50"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            刷新
          </button>

          {/* 统计 */}
          <div className="ml-auto flex items-center gap-4 text-sm">
            <div className="text-white/50">
              共 <span className="text-cyan font-semibold tnum">{records.length}</span> 条记录
            </div>
            <div className="text-white/50">
              <span className="text-cyan font-semibold tnum">{queryCount}</span> 次查询
            </div>
            <div className="text-white/50">
              <span className="text-cyan font-semibold tnum">{slotCount}</span> 个槽位
            </div>
          </div>
        </div>

        {/* 错误提示 */}
        {error && (
          <div className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger ring-1 ring-danger/25">
            {error}
          </div>
        )}

        {/* 空状态 */}
        {!loading && !error && records.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-white/35">
            <History className="h-12 w-12 mb-3 opacity-40" />
            <span className="text-sm">暂无日志记录，在协议查询面板查询后会自动记录</span>
          </div>
        )}

        {/* 表格 */}
        {records.length > 0 && (
          <div className="overflow-auto max-h-[calc(100vh-260px)] rounded-xl bg-white/5 ring-1 ring-white/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-white/50">
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-left font-medium whitespace-nowrap">时间</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-left font-medium whitespace-nowrap">槽位</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-left font-medium whitespace-nowrap">任务</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-right font-medium whitespace-nowrap">电压(V)</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-right font-medium whitespace-nowrap">电流(A)</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-right font-medium whitespace-nowrap">电量(%)</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-right font-medium whitespace-nowrap">温度(℃)</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-right font-medium whitespace-nowrap">健康度</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-right font-medium whitespace-nowrap">充电次数</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-right font-medium whitespace-nowrap">放电次数</th>
                  <th className="sticky top-0 bg-base-900/80 px-3 py-3 text-right font-medium whitespace-nowrap">循环次数</th>
                </tr>
              </thead>
              <tbody>
                {sortedRecords.map((r, i) => (
                  <tr
                    key={i}
                    className="border-b border-white/5 transition hover:bg-white/5"
                  >
                    <td className="px-3 py-2.5 font-mono text-xs text-white/60 whitespace-nowrap">{r.time}</td>
                    <td className="px-3 py-2.5 font-mono tnum text-white/80">{r.slot}</td>
                    <td className="px-3 py-2.5">
                      <span className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1',
                        TASK_STYLES[r.task] || 'bg-white/5 text-white/50 ring-white/10'
                      )}>
                        {r.task}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tnum text-white/80">{r.voltage.toFixed(2)}</td>
                    <td className={cn(
                      'px-3 py-2.5 text-right font-mono tnum',
                      r.current > 0 ? 'text-green-400' : r.current < 0 ? 'text-amber-400' : 'text-white/40'
                    )}>
                      {r.current.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tnum text-white/80">{r.soc}</td>
                    <td className={cn(
                      'px-3 py-2.5 text-right font-mono tnum',
                      r.temperature > 45 ? 'text-danger' : r.temperature > 35 ? 'text-amber-400' : 'text-white/60'
                    )}>
                      {r.temperature}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tnum text-white/80">{r.health}</td>
                    <td className="px-3 py-2.5 text-right font-mono tnum text-white/60">{r.charge_count}</td>
                    <td className="px-3 py-2.5 text-right font-mono tnum text-white/60">{r.discharge_count}</td>
                    <td className="px-3 py-2.5 text-right font-mono tnum text-white/60">{r.cyclecount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
