import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { getSerialStatus } from '@/services/serialBridge';

interface SerialStatus {
  connected: boolean;
  port: string | null;
  baudrate: number | null;
}

interface SerialStatusContextValue {
  status: SerialStatus;
  isChecking: boolean;
  checkStatus: () => Promise<void>;
}

const SerialStatusContext = createContext<SerialStatusContextValue | null>(null);

export function SerialStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SerialStatus>({
    connected: false,
    port: null,
    baudrate: null,
  });
  const [isChecking, setIsChecking] = useState(false);

  const checkStatus = useCallback(async () => {
    setIsChecking(true);
    try {
      const newStatus = await getSerialStatus();
      setStatus(newStatus);
    } catch {
      // 如果获取失败，假设为未连接状态
      setStatus({ connected: false, port: null, baudrate: null });
    } finally {
      setIsChecking(false);
    }
  }, []);

  // 初始化时检查一次
  useEffect(() => {
    checkStatus();
    // 每 5 秒自动检查一次状态（可调整频率）
    const intervalId = setInterval(checkStatus, 5000);
    return () => clearInterval(intervalId);
  }, [checkStatus]);

  return (
    <SerialStatusContext.Provider value={{ status, isChecking, checkStatus }}>
      {children}
    </SerialStatusContext.Provider>
  );
}

export function useSerialStatus(): SerialStatusContextValue {
  const context = useContext(SerialStatusContext);
  if (!context) {
    throw new Error('useSerialStatus must be used within a SerialStatusProvider');
  }
  return context;
}
