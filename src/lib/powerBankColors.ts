import type { PowerBankTask } from "@/types/powerBank";

/** 根据电量百分比返回状态色（Tailwind 色名） */
export function levelColor(level: number): "ok" | "warn" | "danger" {
  if (level >= 50) return "ok";
  if (level >= 20) return "warn";
  return "danger";
}

/** 根据健康度返回状态色 */
export function healthColor(health: number): "ok" | "warn" | "danger" {
  if (health >= 80) return "ok";
  if (health >= 60) return "warn";
  return "danger";
}

/** 任务类型对应主题色 */
export function statusColor(task: PowerBankTask): "cyan" | "ok" | "offline" | "danger" {
  switch (task) {
    case "charge":
      return "cyan";
    case "discharge":
      return "ok";
    case "idle":
      return "offline";
    case "none":
      return "offline";
  }
}

/** 健康度评级文字 */
export function healthGrade(health: number): string {
  if (health >= 90) return "优秀";
  if (health >= 80) return "良好";
  if (health >= 60) return "一般";
  return "需维护";
}

/** 颜色名到具体 hex 值的映射，便于内联样式使用 */
export const COLOR_HEX: Record<string, string> = {
  cyan: "#00e5ff",
  ok: "#22e67a",
  warn: "#ffb020",
  danger: "#ff4d4f",
  offline: "#5a6473",
};
