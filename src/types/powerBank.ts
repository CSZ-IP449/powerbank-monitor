/** 充电宝任务类型 */
export type PowerBankTask = "idle" | "discharge" | "charge" | "none";

/** 单个充电宝数据 */
export interface PowerBank {
  /** 充电宝编号，如 "PB-01" */
  id: string;
  /** 槽位编号 1-4 */
  slot: number;
  /** 任务类型 */
  task: PowerBankTask;
  /** 是否循环充电 */
  isLoop: boolean;
  /** 预设放电电压参数，单位 V */
  voltagePara: number;
  /** 预设放电电流参数，单位 100mA（显示时 ×100 转为 mA） */
  currentPara: number;
  /** 已完成放电次数 */
  dischargeCount: number;
  /** 已完成充电次数 */
  chargeCount: number;
  /** 电压 V */
  voltage: number;
  /** 电流 A（正=充电，负=放电） */
  current: number;
  /** 健康度（整数，可能大于 100） */
  health: number;
  /** 循环次数 */
  cyclecount: number;
  /** 芯片温度 ℃ */
  chipTemperature: number;
  /** 实时电量 0-100 */
  soc: number;
}

/** 充电柜整体信息 */
export interface CabinetInfo {
  /** 设备名称 */
  name: string;
  /** 设备编号 */
  deviceId: string;
  /** 在线状态 */
  online: boolean;
  /** 槽位总数 */
  totalSlots: number;
}
