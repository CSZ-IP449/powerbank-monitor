import { useState } from 'react';
import { X, Zap, Battery, Activity, Timer, Repeat, Send } from 'lucide-react';
import {
  setTask as sendTaskCommand,
  VOLTAGE_OPTIONS,
  CURRENT_OPTIONS,
  INTERVAL_OPTIONS,
  type SetTaskResult,
} from '../services/serialBridge';

interface SetTaskDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (slot: number, result: SetTaskResult) => void;
  initialSlot?: number;
}

export function SetTaskDialog({ open, onClose, onSuccess, initialSlot = 1 }: SetTaskDialogProps) {
  const [slotIndex, setSlotIndex] = useState<number>(initialSlot);
  const [task, setTaskValue] = useState<number>(1);
  const [isLoop, setIsLoop] = useState<number>(0);
  const [voltagePara, setVoltagePara] = useState<number>(1);
  const [currentPara, setCurrentPara] = useState<number>(10);
  const [intervalVal, setIntervalVal] = useState<number>(5);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [result, setResult] = useState<SetTaskResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const res: SetTaskResult = await sendTaskCommand({
        slot: slotIndex,
        task,
        is_loop: isLoop,
        voltage_para: voltagePara,
        current_para: currentPara,
        interval: intervalVal,
      });
      setResult(res);
      onSuccess?.(slotIndex, res);
    } catch (e) {
      setError(e instanceof Error ? e.message : '设置失败');
    } finally {
      setSubmitting(false);
    }
  };

  const currentLabel = CURRENT_OPTIONS.find(o => o.value === currentPara)?.label ?? '—';
  const voltageLabel = VOLTAGE_OPTIONS.find(o => o.value === voltagePara)?.label ?? '—';
  const intervalLabel = INTERVAL_OPTIONS.find(o => o.value === intervalVal)?.label ?? '—';
  const taskLabel = task === 1 ? '放电' : task === 2 ? '充电' : '—';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 backdrop-blur-sm pt-12 pb-12 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-base-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Zap className="h-4 w-4 text-cyan" />
            下发充放电设置指令
          </h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-white/50 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          {/* 仓位号 */}
          <Field label="仓位号" icon={<div className="h-4 w-4 rounded bg-white/10" />}>
            <select
              value={slotIndex}
              onChange={e => setSlotIndex(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-white/10 bg-base-800 px-3 text-sm text-white outline-none transition focus:border-cyan"
            >
              {[1, 2, 3, 4].map(s => (
                <option key={s} value={s}>{s} 号槽位</option>
              ))}
            </select>
          </Field>

          {/* 任务类型 */}
          <Field label="任务类型" icon={<Zap className="h-4 w-4 text-amber" />}>
            <div className="flex gap-2">
              {[
                { v: 1, label: '放电', color: 'orange' },
                { v: 2, label: '充电', color: 'cyan' },
              ].map(t => (
                <button
                  key={t.v}
                  onClick={() => setTaskValue(t.v)}
                  className={`flex-1 h-9 rounded-lg text-sm font-medium transition ${
                    task === t.v
                      ? 'bg-cyan text-base-900'
                      : 'bg-white/5 text-white/70 hover:bg-white/10'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </Field>

          {/* 放电电压 */}
          <Field label="放电电压" icon={<Battery className="h-4 w-4 text-emerald" />}>
            <select
              value={voltagePara}
              onChange={e => setVoltagePara(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-white/10 bg-base-800 px-3 text-sm text-white outline-none transition focus:border-cyan"
            >
              {VOLTAGE_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>

          {/* 放电电流 */}
          <Field label="放电电流" icon={<Activity className="h-4 w-4 text-violet" />}>
            <select
              value={currentPara}
              onChange={e => setCurrentPara(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-white/10 bg-base-800 px-3 text-sm text-white outline-none transition focus:border-cyan"
            >
              {CURRENT_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>

          {/* 是否循环 */}
          <Field label="是否循环" icon={<Repeat className="h-4 w-4 text-pink" />}>
            <div className="flex gap-2">
              {[
                { v: 0, label: '否' },
                { v: 1, label: '是' },
              ].map(o => (
                <button
                  key={o.v}
                  onClick={() => setIsLoop(o.v)}
                  className={`flex-1 h-9 rounded-lg text-sm font-medium transition ${
                    isLoop === o.v
                      ? 'bg-cyan text-base-900'
                      : 'bg-white/5 text-white/70 hover:bg-white/10'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </Field>

          {/* 间隔时间 */}
          <Field label="间隔时间" icon={<Timer className="h-4 w-4 text-yellow" />}>
            <select
              value={intervalVal}
              onChange={e => setIntervalVal(Number(e.target.value))}
              className="h-9 w-full rounded-lg border border-white/10 bg-base-800 px-3 text-sm text-white outline-none transition focus:border-cyan"
            >
              {INTERVAL_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>

          {/* 发送预览 */}
          <div className="rounded-lg bg-white/5 p-3 text-xs text-white/60">
            <div className="mb-1 text-white/40">即将发送的指令：</div>
            <div className="space-y-0.5">
              <span>槽位 <b className="text-white">{slotIndex}</b></span>
              <span className="mx-2 text-white/20">·</span>
              <span>{taskLabel}</span>
              <span className="mx-2 text-white/20">·</span>
              <span>{voltageLabel}</span>
              <span className="mx-2 text-white/20">·</span>
              <span>{currentLabel}</span>
              <span className="mx-2 text-white/20">·</span>
              <span>循环: {isLoop ? '是' : '否'}</span>
              <span className="mx-2 text-white/20">·</span>
              <span>间隔 {intervalLabel}</span>
            </div>
          </div>
        </div>

        {/* 结果 / 错误 */}
        {result && (
          <div className="mx-5 mb-3 rounded-lg bg-emerald/10 px-3 py-2 text-sm text-emerald ring-1 ring-emerald/20">
            <div className="flex items-center justify-between">
              <span>✅ 设置成功</span>
              <span className="text-xs text-white/40">
                {result.mode === 'real' ? '🔧 真实设备' : '💻 离线模式'} · {result.timestamp}
              </span>
            </div>
            <div className="mt-1 font-mono text-xs text-white/50">
              响应帧: {result.response_frame}
            </div>
          </div>
        )}

        {error && (
          <div className="mx-5 mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400 ring-1 ring-red-500/20">
            ❌ {error}
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex items-center justify-end gap-2 border-t border-white/10 px-5 py-4">
          <button
            onClick={onClose}
            className="h-9 rounded-lg px-4 text-sm text-white/70 transition hover:bg-white/10"
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-cyan px-4 text-sm font-medium text-base-900 transition hover:bg-cyan/90 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? '发送中...' : '发送指令'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-2 flex h-4 w-4 flex-shrink-0 items-center justify-center">
        {icon}
      </div>
      <div className="flex-1">
        <label className="mb-1.5 block text-xs text-white/50">{label}</label>
        {children}
      </div>
    </div>
  );
}
