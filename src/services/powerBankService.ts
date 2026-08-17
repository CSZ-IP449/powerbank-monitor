import type { CabinetInfo, PowerBank, PowerBankTask } from "@/types/powerBank";
import { protocolQuery, getProtocolMode, type PowerBankStatus } from "@/services/serialBridge";

let cachedMode: "mock" | "real" | null = null;
let modeCheckPromise: Promise<"mock" | "real"> | null = null;

async function getBackendMode(): Promise<"mock" | "real"> {
  if (cachedMode) return cachedMode;
  if (modeCheckPromise) return modeCheckPromise;

  modeCheckPromise = (async () => {
    try {
      const mode = await getProtocolMode();
      cachedMode = mode.mode;
      return cachedMode;
    } catch {
      cachedMode = "mock";
      return cachedMode;
    } finally {
      modeCheckPromise = null;
    }
  })();

  return modeCheckPromise;
}

function resetModeCache() {
  cachedMode = null;
}

function mapTask(task: number): PowerBankTask {
  switch (task) {
    case 1: return "discharge";
    case 2: return "charge";
    case 3: return "none";
    default: return "idle";
  }
}

function mapPowerBank(status: PowerBankStatus): PowerBank {
  return {
    id: `PB-${String(status.slot).padStart(2, "0")}`,
    slot: status.slot,
    task: mapTask(status.task),
    isLoop: status.is_loop,
    voltagePara: status.voltage_para,
    currentPara: status.current_para,
    dischargeCount: status.discharge_count,
    chargeCount: status.charge_count,
    voltage: status.voltage,
    current: status.current,
    health: status.health,
    cyclecount: status.cyclecount,
    chipTemperature: status.chip_temperature,
    soc: status.soc,
  };
}

async function fetchFromBackend(): Promise<{ powerbanks: PowerBank[]; degraded: boolean }> {
  const result = await protocolQuery("all");
  if (result.status !== "success") {
    throw new Error(result.message || "协议查询失败");
  }
  const powerbanks = (result.parsed.powerbanks || []).map(mapPowerBank);
  return { powerbanks, degraded: result.degraded === true };
}

const MOCK_CABINET: CabinetInfo = {
  name: "充电柜监控",
  deviceId: "",
  online: true,
  totalSlots: 4,
};

const MOCK_POWER_BANKS: PowerBank[] = [
  {
    id: "PB-01",
    slot: 1,
    task: "charge",
    isLoop: false,
    voltagePara: 1,
    currentPara: 20,
    dischargeCount: 156,
    chargeCount: 342,
    voltage: 3.85,
    current: 1.5,
    health: 96,
    cyclecount: 128,
    chipTemperature: 28,
    soc: 65,
  },
  {
    id: "PB-02",
    slot: 2,
    task: "idle",
    isLoop: false,
    voltagePara: 1,
    currentPara: 20,
    dischargeCount: 207,
    chargeCount: 207,
    voltage: 4.2,
    current: 0,
    health: 91,
    cyclecount: 207,
    chipTemperature: 25,
    soc: 100,
  },
  {
    id: "PB-03",
    slot: 3,
    task: "discharge",
    isLoop: false,
    voltagePara: 1,
    currentPara: 27,
    dischargeCount: 89,
    chargeCount: 234,
    voltage: 3.78,
    current: -1.86,
    health: 73,
    cyclecount: 412,
    chipTemperature: 41,
    soc: 42,
  },
  {
    id: "PB-04",
    slot: 4,
    task: "none",
    isLoop: false,
    voltagePara: 0,
    currentPara: 0,
    dischargeCount: 0,
    chargeCount: 0,
    voltage: 0,
    current: 0,
    health: 0,
    cyclecount: 0,
    chipTemperature: 0,
    soc: 0,
  },
];

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function tweakPowerBank(pb: PowerBank): PowerBank {
  const next = { ...pb };
  if (pb.task === "none") return next;

  if (pb.task === "charge") {
    next.voltage = Math.min(4.2, pb.voltage + rand(0, 0.02));
    next.current = 1.5 + rand(-0.2, 0.2);
    next.chipTemperature = 27 + Math.round(rand(-2, 4));
    next.soc = Math.min(100, pb.soc + Math.round(rand(0, 2)));
    if (next.voltage >= 4.15) {
      next.task = "idle";
      next.current = 0;
      next.chargeCount += 1;
      next.soc = 100;
    }
  }

  if (pb.task === "discharge") {
    next.voltage = Math.max(3.2, pb.voltage - rand(0, 0.02));
    next.current = -1.8 + rand(-0.2, 0.2);
    next.chipTemperature = 40 + Math.round(rand(-3, 5));
    next.soc = Math.max(0, pb.soc - Math.round(rand(0, 2)));
    if (next.voltage <= 3.3) {
      next.task = "idle";
      next.current = 0;
      next.dischargeCount += 1;
      next.soc = 0;
    }
  }

  if (pb.task === "idle" && pb.voltage > 0) {
    next.chipTemperature = 25 + Math.round(rand(-1, 2));
  }

  return next;
}

function rand(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export async function fetchCabinetInfo(): Promise<CabinetInfo> {
  await delay(100);
  const mode = await getBackendMode();
  return { ...MOCK_CABINET, online: mode === "real" };
}

export async function fetchPowerBanks(): Promise<{ powerbanks: PowerBank[]; degraded: boolean }> {
  const mode = await getBackendMode();
  if (mode === "real") {
    try {
      return await fetchFromBackend();
    } catch {
      return { powerbanks: MOCK_POWER_BANKS.map((pb) => ({ ...pb })), degraded: false };
    }
  }
  await delay(200);
  return { powerbanks: MOCK_POWER_BANKS.map((pb) => ({ ...pb })), degraded: false };
}

export async function refreshPowerBanks(prev: PowerBank[]): Promise<{ powerbanks: PowerBank[]; degraded: boolean }> {
  const mode = await getBackendMode();
  if (mode === "real") {
    try {
      return await fetchFromBackend();
    } catch {
      return { powerbanks: prev.map(tweakPowerBank), degraded: false };
    }
  }
  await delay(200);
  return { powerbanks: prev.map(tweakPowerBank), degraded: false };
}

export function invalidateModeCache() {
  resetModeCache();
}

export const TASK_LABEL: Record<PowerBankTask, string> = {
  charge: "充电中",
  discharge: "放电中",
  idle: "空闲",
  none: "无充电宝",
};
