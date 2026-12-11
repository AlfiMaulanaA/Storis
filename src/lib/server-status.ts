import os from "node:os";
import type Database from "better-sqlite3";

export interface ServerHealth {
  hostname: string;
  platform: string;
  uptimeSeconds: number;
  loadAvg: number[];
  totalMemBytes: number;
  freeMemBytes: number;
}

export interface ActivityLogEntry {
  id: number;
  action: string;
  target: string;
  detail: string | null;
  createdAt: number;
}

export function getServerHealth(): ServerHealth {
  return {
    hostname: os.hostname(),
    platform: `${os.platform()} ${os.arch()}`,
    uptimeSeconds: Math.floor(os.uptime()),
    loadAvg: os.loadavg().map((v) => Number(v.toFixed(2))),
    totalMemBytes: os.totalmem(),
    freeMemBytes: os.freemem(),
  };
}

export function logActivity(
  db: Database.Database,
  action: string,
  target: string,
  detail?: string
): void {
  db.prepare(
    `INSERT INTO activity_logs (action, target, detail, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(action, target, detail ?? null, Date.now());
}

export function listActivityLogs(
  db: Database.Database,
  limit = 50
): ActivityLogEntry[] {
  const rows = db
    .prepare(
      `SELECT id, action, target, detail, created_at
       FROM activity_logs ORDER BY id DESC LIMIT ?`
    )
    .all(limit) as Array<{
    id: number;
    action: string;
    target: string;
    detail: string | null;
    created_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    target: r.target,
    detail: r.detail,
    createdAt: r.created_at,
  }));
}
