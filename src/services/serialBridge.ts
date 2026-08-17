/**
 * 串口桥接服务 - React 端 API 封装
 * 
 * 用于与 Python 桥接服务 (serial_bridge.py) 通信
 * 实现网页版与串口设备的数据交互
 */

// 打包后前后端同源，使用相对路径；开发模式下 Vite 代理到 5000 端口
const BRIDGE_BASE_URL = import.meta.env.DEV 
  ? 'http://localhost:5000/api' 
  : '/api';

export interface SerialPort {
  port: string;
  description: string;
  hwid: string;
}

export interface SendResponse {
  status: string;
  sent: string;
  bytes_sent: number;
  response: string;
  has_response: boolean;
}

export async function getAvailablePorts(): Promise<SerialPort[]> {
  const response = await fetch(`${BRIDGE_BASE_URL}/ports`);
  const data = await response.json();
  return data.data;
}

export async function connectSerial(port: string, baudrate: number = 115200): Promise<{ message: string }> {
  const response = await fetch(`${BRIDGE_BASE_URL}/connect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ port, baudrate })
  });
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(data.message || '连接串口失败');
  }
  return data;
}

export async function disconnectSerial(): Promise<void> {
  await fetch(`${BRIDGE_BASE_URL}/disconnect`, {
    method: 'POST'
  });
}

export async function sendSerialData(
  message: string, 
  encoding: 'utf-8' | 'hex' = 'utf-8',
  readAfter: boolean = false
): Promise<SendResponse> {
  const response = await fetch(`${BRIDGE_BASE_URL}/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, encoding, read_after: readAfter })
  });
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(data.message || '发送数据失败');
  }
  return data;
}

export async function getSerialStatus(): Promise<{ connected: boolean; port: string | null; baudrate: number | null }> {
  const response = await fetch(`${BRIDGE_BASE_URL}/status`);
  const data = await response.json();
  return {
    connected: data.connected,
    port: data.port,
    baudrate: data.baudrate
  };
}

export async function getSentLogs(): Promise<string> {
  const response = await fetch(`${BRIDGE_BASE_URL}/logs`);
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(data.message || '获取日志失败');
  }
  return data.logs || '';
}

export interface ReceivedDataItem {
  timestamp: string;
  data: string;
  hex: string;
  ascii: string;
}

export async function getReceivedData(): Promise<ReceivedDataItem[]> {
  const response = await fetch(`${BRIDGE_BASE_URL}/received`);
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(data.message || '获取接收数据失败');
  }
  return data.data || [];
}

export async function clearReceivedData(): Promise<void> {
  await fetch(`${BRIDGE_BASE_URL}/clear_received`, {
    method: 'POST'
  });
}

export interface PowerBankStatus {
  slot: number;
  task: number;
  task_name: string;
  is_loop: boolean;
  voltage_para: number;
  current_para: number;
  discharge_count: number;
  charge_count: number;
  voltage: number;
  current: number;
  health: number;
  cyclecount: number;
  chip_temperature: number;
  soc: number;
  battery_level: number;
}

export interface ProtocolQueryResult {
  status: string;
  mode: string;
  degraded?: boolean;
  degraded_reason?: string;
  request_frame: string;
  response_frame: string;
  parsed: {
    address: number;
    command: number;
    type: string;
    raw_data: string;
    valid: boolean;
    powerbanks?: PowerBankStatus[];
    powerbank?: PowerBankStatus;
    error_code?: number;
  };
  timestamp: string;
  message?: string;
}

export async function protocolQuery(
  type: 'all' | 'one' = 'all',
  slotId: number = 1
): Promise<ProtocolQueryResult> {
  const response = await fetch(`${BRIDGE_BASE_URL}/protocol/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, slot_id: slotId })
  });
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(data.message || '协议查询失败');
  }
  return data;
}

export interface ProtocolMode {
  status: string;
  mode: 'mock' | 'real';
  use_mock: boolean;
}

export async function getProtocolMode(): Promise<ProtocolMode> {
  const response = await fetch(`${BRIDGE_BASE_URL}/protocol/mode`);
  if (!response.ok) throw new Error('无法连接后端服务');
  return response.json();
}

export interface DataLogRecord {
  time: string;
  slot: number;
  task: string;
  voltage: number;
  current: number;
  soc: number;
  temperature: number;
  health: number;
  charge_count: number;
  discharge_count: number;
  cyclecount: number;
}

export interface DataLogResult {
  dates: string[];
  date: string | null;
  records: DataLogRecord[];
}

export async function getDataLogs(date?: string): Promise<DataLogResult> {
  const url = date
    ? `${BRIDGE_BASE_URL}/protocol/data-logs?date=${date}`
    : `${BRIDGE_BASE_URL}/protocol/data-logs`;
  const response = await fetch(url);
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(data.message || '获取数据日志失败');
  }
  return {
    dates: data.dates || [],
    date: data.date,
    records: data.records || [],
  };
}

export interface SetTaskRequest {
  slot: number;
  task: number;
  is_loop: number;
  voltage_para: number;
  current_para: number;
  interval: number;
}

export interface SetTaskResult {
  status: string;
  mode: string;
  request_frame: string;
  response_frame: string;
  parsed: {
    type: string;
    status: number;
    success: boolean;
  };
  config: {
    task: number;
    task_name: string;
    is_loop: boolean;
    voltage: number;
    current: number;
    interval: number;
  };
  timestamp: string;
}

export async function setTask(params: SetTaskRequest): Promise<SetTaskResult> {
  const response = await fetch(`${BRIDGE_BASE_URL}/protocol/set-task`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(data.message || '设置任务失败');
  }
  return data;
}

export interface SetTaskConfig {
  task: number;
  task_name: string;
  is_loop: boolean;
  voltage: number;
  current: number;
  interval: number;
  timestamp: string;
}

export async function getSetTaskConfig(): Promise<Map<number, SetTaskConfig>> {
  const response = await fetch(`${BRIDGE_BASE_URL}/protocol/set-task-config`);
  const data = await response.json();
  const configs = new Map<number, SetTaskConfig>();
  if (data.configs) {
    for (const [slot, config] of Object.entries(data.configs)) {
      configs.set(Number(slot), config as SetTaskConfig);
    }
  }
  return configs;
}

export const VOLTAGE_OPTIONS = [
  { value: 1, label: '5V' },
  { value: 2, label: '9V' },
  { value: 3, label: '12V' },
];

export const CURRENT_OPTIONS = Array.from({ length: 30 }, (_, i) => ({
  value: i + 1,
  label: `${(i + 1) * 100}mA`,
}));

export const INTERVAL_OPTIONS = [
  { value: 0, label: '无间隔时间' },
  ...Array.from({ length: 20 }, (_, i) => ({
    value: i + 1,
    label: `${i + 1} 分钟`,
  })),
];
