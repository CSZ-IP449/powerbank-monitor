import { useEffect, useState, useCallback, useRef } from 'react';
import {
  getAvailablePorts,
  connectSerial,
  disconnectSerial,
  sendSerialData,
  getSerialStatus,
  getSentLogs,
  getReceivedData,
  clearReceivedData,
  type SerialPort,
  type ReceivedDataItem,
} from '@/services/serialBridge';
import { cn } from '@/lib/utils';

type LogEntry = {
  type: 'sent' | 'received' | 'system' | 'error' | 'success';
  message: string;
  timestamp: Date;
};

export default function SerialTest() {
  const [ports, setPorts] = useState<SerialPort[]>([]);
  const [selectedPort, setSelectedPort] = useState<string>('');
  const [baudrate, setBaudrate] = useState<number>(115200);
  const [connected, setConnected] = useState<boolean>(false);
  const [sending, setSending] = useState<boolean>(false);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [sendEncoding, setSendEncoding] = useState<'utf-8' | 'hex'>('utf-8');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [logsContent, setLogsContent] = useState<string>('');
  const [fetchingLogs, setFetchingLogs] = useState<boolean>(false);
  
  const [receivedData, setReceivedData] = useState<ReceivedDataItem[]>([]);
  const [listening, setListening] = useState<boolean>(false);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const lastCheckIdRef = useRef<number>(0);

  const addLog = useCallback((type: LogEntry['type'], message: string) => {
    setLog(prev => [...prev, { type, message, timestamp: new Date() }]);
  }, []);

  const fetchPorts = useCallback(async () => {
    try {
      const availablePorts = await getAvailablePorts();
      setPorts(availablePorts);
      if (availablePorts.length > 0 && !selectedPort) {
        setSelectedPort(availablePorts[0].port);
      }
    } catch (err) {
      addLog('error', `获取端口列表失败: ${err instanceof Error ? err.message : err}`);
    }
  }, [addLog, selectedPort]);

  const checkStatus = useCallback(async () => {
    try {
      const status = await getSerialStatus();
      setConnected(status.connected);
      if (status.port) {
        setSelectedPort(status.port);
      }
    } catch (err) {
      addLog('error', `检查状态失败: ${err instanceof Error ? err.message : err}`);
    }
  }, [addLog]);

  useEffect(() => {
    fetchPorts();
    checkStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRefreshPorts = () => {
    fetchPorts();
    addLog('system', '已刷新端口列表');
  };

  const handleConnect = async () => {
    if (!selectedPort) {
      setStatusMessage('请先选择一个端口');
      return;
    }
    try {
      setStatusMessage('正在连接...');
      await connectSerial(selectedPort, baudrate);
      setConnected(true);
      setStatusMessage(`已连接到 ${selectedPort}`);
      addLog('system', `成功连接到 ${selectedPort} @ ${baudrate} baud`);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setStatusMessage(errorMsg);
      addLog('error', `连接失败: ${errorMsg}`);
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnectSerial();
      setConnected(false);
      setStatusMessage('已断开连接');
      addLog('system', '已断开串口连接');
    } catch (err) {
      addLog('error', `断开失败: ${err instanceof Error ? err.message : err}`);
    }
  };

  const handleSend = async () => {
    if (!connected) {
      setStatusMessage('请先连接串口');
      return;
    }
    if (!inputText.trim()) {
      setStatusMessage('请输入要发送的数据');
      return;
    }
    try {
      setSending(true);
      addLog('sent', `→ 发送: "${inputText}" (${sendEncoding === 'hex' ? 'HEX' : 'TEXT'})`);
      
      const result = await sendSerialData(inputText, sendEncoding, true);
      
      addLog('success', `已写入 ${result.bytes_sent} 字节`);
      
      if (result.has_response && result.response) {
        addLog('received', `← 收到响应: "${result.response}"`);
        if (result.response === inputText.replace(/\r\n$/, '').replace(/\r/g, '').replace(/\n/g, '')) {
          addLog('success', '回环比对一致：发送数据与回读数据相同');
        }
      } else {
        addLog('system', '未收到回读数据（硬件未接回环时正常）');
        addLog('system', '可用 SSCOM 单独验证发送效果');
      }
      
      setInputText('');
    } catch (err) {
      addLog('error', `发送失败: ${err instanceof Error ? err.message : err}`);
    } finally {
      setSending(false);
    }
  };

  // Polling for received data
  useEffect(() => {
    if (listening && connected) {
      const pollData = async () => {
        try {
          const data = await getReceivedData();
          if (data.length > lastCheckIdRef.current) {
            // Update state with new items
            setReceivedData(data);
            lastCheckIdRef.current = data.length;
            
            // Log new items
            const newItems = data.slice(lastCheckIdRef.current - (data.length - lastCheckIdRef.current));
            newItems.forEach(item => {
              addLog('received', item.data);
            });
          }
        } catch (err) {
          // Ignore polling errors silently
        }
      };
      
      pollData(); // Immediate check
      pollingRef.current = setInterval(pollData, 500); // Check every 500ms
      
      return () => {
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
        }
      };
    }
  }, [listening, connected, addLog]);

  const handleStartListening = async () => {
    if (!connected) return;
    try {
      // Clear old data first
      await clearReceivedData();
      setReceivedData([]);
      lastCheckIdRef.current = 0;
      setListening(true);
      addLog('system', '已开启接收监听，其他串口工具发送的数据将显示在下方');
    } catch (err) {
      addLog('error', `开启监听失败: ${err instanceof Error ? err.message : err}`);
    }
  };

  const handleStopListening = () => {
    setListening(false);
    addLog('system', '已停止实时监听');
  };

  const handleClearReceived = async () => {
    try {
      await clearReceivedData();
      setReceivedData([]);
      lastCheckIdRef.current = 0;
      addLog('system', '已清空接收数据');
    } catch (err) {
      addLog('error', `清空失败: ${err instanceof Error ? err.message : err}`);
    }
  };

  const handleFetchLogs = async () => {
    try {
      setFetchingLogs(true);
      addLog('system', '正在获取发送日志...');
      const logs = await getSentLogs();
      setLogsContent(logs);
      if (logs) {
        addLog('success', '✅ 成功获取发送日志，请在下方查看');
      } else {
        addLog('system', '日志文件为空或不存在');
      }
    } catch (err) {
      addLog('error', `获取日志失败: ${err instanceof Error ? err.message : err}`);
    } finally {
      setFetchingLogs(false);
    }
  };

  return (
    <div className="app-bg h-screen overflow-y-auto">
      <div className="glass mx-auto w-full max-w-3xl rounded-2xl p-6 space-y-5 my-5">
        <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-white">串口调试面板</h2>
        <div className={cn(
          "flex items-center gap-2 rounded-full px-3 py-1",
          connected ? "bg-ok/10 text-ok ring-1 ring-ok/30" : "bg-white/5 text-white/40 ring-1 ring-white/10"
        )}>
          <span className={cn("h-2 w-2 rounded-full", connected ? "bg-ok" : "bg-white/40")} />
          <span className="text-xs font-medium">{connected ? '已连接' : '未连接'}</span>
        </div>
      </div>

      <p className="text-sm text-white/50">
        串口数据收发 ·{' '}
        <a href="/" className="text-cyan hover:underline">返回主页</a>
        {' · '}
        <a href="/protocol" className="text-cyan hover:underline">HDLC 协议查询面板</a>
      </p>

      {statusMessage && (
        <div className={cn(
          "rounded-lg px-4 py-2 text-sm",
          statusMessage.includes('失败') || statusMessage.includes('错误')
            ? "bg-danger/10 text-danger"
            : "bg-white/5 text-white/70"
        )}>
          {statusMessage}
        </div>
      )}

      <div className="rounded-lg bg-cyan/5 border border-cyan/20 p-3 text-sm">
        <div className="font-medium text-cyan mb-1">功能说明</div>
        <div className="text-white/70 text-xs space-y-1">
          <p>向串口写入数据，下方日志显示写入结果。若硬件已将 TX 接 RX（回环），发送后自动回读并比对一致性。</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs text-white/50 mb-1">选择端口</label>
          <select
            value={selectedPort}
            onChange={(e) => setSelectedPort(e.target.value)}
            disabled={connected}
            className={cn(
              "w-full rounded-lg bg-base-950/50 px-3 py-2 text-sm text-white ring-1 ring-white/10",
              "focus:outline-none focus:ring-cyan/40 disabled:opacity-50"
            )}
          >
            {ports.length === 0 && <option value="">无可用端口</option>}
            {ports.map(port => (
              <option key={port.port} value={port.port}>
                {port.port} - {port.description}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs text-white/50 mb-1">波特率</label>
          <select
            value={baudrate}
            onChange={(e) => setBaudrate(Number(e.target.value))}
            disabled={connected}
            className={cn(
              "w-full rounded-lg bg-base-950/50 px-3 py-2 text-sm text-white ring-1 ring-white/10",
              "focus:outline-none focus:ring-cyan/40 disabled:opacity-50"
            )}
          >
            {[9600, 19200, 38400, 57600, 115200, 230400].map(rate => (
              <option key={rate} value={rate}>{rate}</option>
            ))}
          </select>
        </div>

        <div className="flex items-end gap-2">
          <button
            onClick={handleRefreshPorts}
            disabled={connected}
            className={cn(
              "flex-1 rounded-lg px-3 py-2 text-sm font-medium ring-1 transition",
              "bg-white/5 text-white/70 ring-white/10 hover:bg-white/10 hover:text-white",
              "disabled:opacity-50"
            )}
          >
            刷新
          </button>
          {!connected ? (
            <button
              onClick={handleConnect}
              disabled={!selectedPort}
              className={cn(
                "flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition",
                "bg-cyan text-base-950 hover:bg-cyan/80 disabled:opacity-50"
              )}
            >
              连接
            </button>
          ) : (
            <button
              onClick={handleDisconnect}
              className="flex-1 rounded-lg px-3 py-2 text-sm font-semibold bg-danger text-white hover:bg-danger/80 transition"
            >
              断开
            </button>
          )}
        </div>
      </div>

      <div className="rounded-lg bg-base-950/50 ring-1 ring-white/10 overflow-hidden">
        <div className="p-3 border-b border-white/10">
          <label className="block text-xs text-white/50 mb-1">发送数据到串口</label>
          <div className="flex gap-2 items-center">
            <select
              value={sendEncoding}
              onChange={(e) => setSendEncoding(e.target.value as 'utf-8' | 'hex')}
              disabled={!connected || sending}
              className="rounded-lg bg-base-900 px-2 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-cyan/40 disabled:opacity-50"
            >
              <option value="utf-8" style={{ backgroundColor: '#0a0e14', color: 'white' }}>文本 (UTF-8)</option>
              <option value="hex" style={{ backgroundColor: '#0a0e14', color: 'white' }}>十六进制 (HEX)</option>
            </select>
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              disabled={!connected || sending}
              placeholder={sendEncoding === 'hex' ? '输入HEX数据，例如 7e 01 03 01 49 19 7e' : '输入要发送的数据，例如 abcd'}
              className={cn(
                "flex-1 rounded-lg bg-white/5 px-3 py-2 text-sm font-mono text-white ring-1 ring-white/10",
                "focus:outline-none focus:ring-cyan/40 disabled:opacity-50"
              )}
            />
            <button
              onClick={handleSend}
              disabled={!connected || sending || !inputText.trim()}
              className={cn(
                "rounded-lg px-4 py-2 text-sm font-semibold transition",
                "bg-ok text-base-950 hover:bg-ok/80",
                "disabled:opacity-50"
              )}
            >
              {sending ? '发送中...' : '发送'}
            </button>
          </div>
        </div>

        <div className="h-64 overflow-y-auto p-3 font-mono text-xs space-y-1">
          {log.length === 0 ? (
            <div className="text-white/30 text-center py-4">暂无日志 - 连接后发送数据查看结果</div>
          ) : (
            log.map((entry, i) => (
              <div
                key={i}
                className={cn(
                  "flex gap-2",
                  entry.type === 'sent' && "text-cyan",
                  entry.type === 'received' && "text-ok",
                  entry.type === 'system' && "text-white/50",
                  entry.type === 'error' && "text-danger",
                  entry.type === 'success' && "text-ok font-semibold"
                )}
              >
                <span className="text-white/20 shrink-0">
                  [{entry.timestamp.toLocaleTimeString()}]
                </span>
                <span className="break-all">{entry.message}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="rounded-lg bg-green-900/20 border border-green-500/30 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-medium text-green-400 flex items-center gap-2">
            <span>接收数据监听</span>
            <span className="text-xs text-white/50">每 500ms 轮询一次</span>
          </div>
          <div className="flex items-center gap-2">
            {listening ? (
              <button
                onClick={handleStopListening}
                className="rounded-lg px-3 py-1.5 text-xs font-medium transition bg-red-500/20 text-red-400 hover:bg-red-500/30"
              >
                停止监听
              </button>
            ) : (
              <button
                onClick={handleStartListening}
                disabled={!connected}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition",
                  "bg-green-500/20 text-green-400 hover:bg-green-500/30",
                  "disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                开启监听
              </button>
            )}
            {receivedData.length > 0 && (
              <button
                onClick={handleClearReceived}
                className="rounded-lg px-2 py-1.5 text-xs font-medium transition bg-white/10 text-white/70 hover:bg-white/20"
              >
                清空
              </button>
            )}
          </div>
        </div>
        
        <div className="bg-black/50 rounded-lg p-3 font-mono text-xs max-h-48 overflow-y-auto border border-white/10">
          {listening ? (
            receivedData.length > 0 ? (
              <div className="space-y-1">
                {receivedData.map((item, i) => (
                  <div key={i} className="text-green-300 break-all">
                    <span className="text-white/40">[{item.timestamp}]</span>
                    <span className="text-cyan-300 ml-2">HEX: {item.hex}</span>
                    <span className="text-white/60 ml-2">ASCII: {item.ascii}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-white/30 text-center py-4">等待数据中... 用另一个串口工具（如 SSCOM）连接此模块发送数据试试</div>
            )
          ) : (
            <div className="text-white/30 text-center py-4">点击【开启监听】开始接收数据</div>
          )}
        </div>
      </div>

      <div className="text-xs text-white/40 space-y-1 pt-2 border-t border-white/5">
        <p>桥接服务地址: <code className="text-cyan">http://localhost:5000</code></p>
        <p>启动服务: <code className="text-cyan">py serial_bridge.py</code></p>
      </div>
      </div>
    </div>
  );
}
