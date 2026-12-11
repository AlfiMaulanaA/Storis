import fs from "node:fs";

export interface StorageQuota {
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  maxAllowedBytes: number;
  remainingQuotaBytes: number;
  usagePercentOfTotal: number;
  maxPercent: number;
}

export class QuotaExceededError extends Error {
  readonly status = 507;
  constructor(
    public readonly incomingBytes: number,
    public readonly remainingQuotaBytes: number,
    public readonly maxPercent = 100
  ) {
    super(
      `Storage quota (${maxPercent}% cap) exceeded: requested ${incomingBytes} bytes, remaining ${remainingQuotaBytes} bytes`
    );
    this.name = "QuotaExceededError";
  }
}

/**
 * Computes disk capacity and configurable maximum storage cap for dataDir via fs.statfs.
 */
export async function getStorageQuota(
  dataDir: string,
  maxPercent = 100
): Promise<StorageQuota> {
  const stats = await fs.promises.statfs(dataDir);
  const bsize = Number(stats.bsize);
  const totalBytes = Number(stats.blocks) * bsize;
  const freeBytes = Number(stats.bavail ?? stats.bfree) * bsize;
  const usedBytes = Math.max(0, totalBytes - Number(stats.bfree) * bsize);
  const clampedPercent = Math.min(100, Math.max(1, maxPercent));
  const maxAllowedBytes = Math.floor(totalBytes * (clampedPercent / 100));
  const remainingQuotaBytes = Math.max(0, maxAllowedBytes - usedBytes);
  const usagePercentOfTotal =
    totalBytes > 0 ? Math.min(100, (usedBytes / totalBytes) * 100) : 0;

  return {
    totalBytes,
    usedBytes,
    freeBytes,
    maxAllowedBytes,
    remainingQuotaBytes,
    usagePercentOfTotal,
    maxPercent: clampedPercent,
  };
}

/**
 * Throws QuotaExceededError if writing incomingBytes would exceed maxPercent of disk.
 */
export async function assertQuotaAvailable(
  dataDir: string,
  incomingBytes: number,
  maxPercent = 100
): Promise<void> {
  if (!Number.isFinite(incomingBytes) || incomingBytes < 0) {
    throw new Error("Ukuran file tidak valid");
  }
  if (incomingBytes === 0) return;
  const quota = await getStorageQuota(dataDir, maxPercent);
  if (incomingBytes > quota.remainingQuotaBytes) {
    throw new QuotaExceededError(
      incomingBytes,
      quota.remainingQuotaBytes,
      quota.maxPercent
    );
  }
}
