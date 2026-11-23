export type ProgressRow = {
  module_id: number;
  topic: string;
  confidence: number;
  minutes_spent: number;
  studied_at: string;
};

export function topicKey(moduleId: number, topic: string): string {
  return `${moduleId}::${topic}`;
}

// Keeps only the most recent entry for each topic.
export function latestByTopic(rows: ProgressRow[]): Map<string, ProgressRow> {
  const map = new Map<string, ProgressRow>();
  for (const r of rows) {
    const key = topicKey(r.module_id, r.topic);
    const prev = map.get(key);
    if (!prev || Date.parse(r.studied_at) >= Date.parse(prev.studied_at)) {
      map.set(key, r);
    }
  }
  return map;
}

export function confidenceStyle(c?: number): string {
  if (c === undefined) return "bg-gray-100 text-gray-500";
  if (c <= 2) return "bg-red-100 text-red-700";
  if (c === 3) return "bg-yellow-100 text-yellow-800";
  return "bg-green-100 text-green-700";
}

export function percent(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}