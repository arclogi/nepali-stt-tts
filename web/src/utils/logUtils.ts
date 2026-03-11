export interface RawLog {
  timestamp: string;
  admin_id: string;
  action: string;
  ip: string;
  [key: string]: unknown;
}

export interface StandardizedLog {
  id: string;
  time: string;
  message: string;
  type: 'action' | 'system' | 'error';
  metadata: Record<string, unknown>;
  source: string;
}

/**
 * Normalizes log timestamps by finding the most frequent date to handle drift
 */
export const normalizeLogs = (logs: RawLog[]): StandardizedLog[] => {
  if (!logs || !Array.isArray(logs) || logs.length === 0) return [];

  // 1. Identify the most frequent date to handle time drifts
  const dateCounts: Record<string, number> = {};
  logs.forEach(log => {
    if (log.timestamp) {
        const date = log.timestamp.split(' ')[0];
        dateCounts[date] = (dateCounts[date] || 0) + 1;
    }
  });

  const dateEntries = Object.entries(dateCounts);
  if (dateEntries.length === 0) return [];

  const mostFrequentDate = dateEntries.sort((a, b) => b[1] - a[1])[0][0];

  // 2. Deduplicate using a Map
  const uniqueLogsMap = new Map<string, StandardizedLog>();

  logs.forEach((log, index) => {
    const metadata: Record<string, unknown> = { ip: log.ip };
    if (log.metadata && typeof log.metadata === 'object') {
        Object.assign(metadata, log.metadata);
    }

    const standardized: StandardizedLog = {
      id: `${log.admin_id}-${log.timestamp}-${index}`,
      time: log.timestamp?.includes(mostFrequentDate) ? log.timestamp : `${mostFrequentDate} ${log.timestamp?.split(' ')[1] || ''}`,
      message: log.action,
      type: 'action',
      metadata: metadata,
      source: 'Neural Gateway'
    };

    if (!uniqueLogsMap.has(standardized.id)) {
      uniqueLogsMap.set(standardized.id, standardized);
    }
  });

  return Array.from(uniqueLogsMap.values());
};
