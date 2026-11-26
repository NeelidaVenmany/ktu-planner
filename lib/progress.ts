export type ProgressRow = {
  module_id: number;
  topic: string;
  minutes_spent: number;
  studied_at: string;
};

export function topicKey(moduleId: number, topic: string): string {
  return `${moduleId}::${topic}`;
}

// How many times each topic has been revised (one per logged entry).
export function revisionCounts(rows: ProgressRow[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of rows) {
    const key = topicKey(r.module_id, r.topic);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

// The most recent study time of each topic.
export function lastStudiedByTopic(rows: ProgressRow[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const r of rows) {
    const key = topicKey(r.module_id, r.topic);
    const prev = map.get(key);
    if (!prev || Date.parse(r.studied_at) >= Date.parse(prev)) {
      map.set(key, r.studied_at);
    }
  }
  return map;
}

export function revisionStyle(count: number): string {
  if (count === 0) return "bg-gray-100 text-gray-500";
  if (count === 1) return "bg-red-100 text-red-700";
  if (count === 2) return "bg-yellow-100 text-yellow-800";
  return "bg-green-100 text-green-700";
}

export function revisionLabel(count: number): string {
  return count === 0 ? "new" : `${count}×`;
}

export function percent(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}

// 45 -> "45 m", 80 -> "1 h 20 m", 120 -> "2 h"
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} m`;
}

// True if the timestamp falls on the same local calendar day as "now".
export function isToday(iso: string, now: Date = new Date()): boolean {
  const d = new Date(iso);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}