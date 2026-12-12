import { randomUUID } from "node:crypto";

export interface QueuedJobStatus {
  id: string;
  name: string;
  status: "pending" | "running" | "completed" | "failed";
  attempts: number;
  lastError?: string;
  createdAt: string;
  finishedAt?: string;
}

/**
 * Lightweight bounded in-process background job queue with retry backoff.
 * Keeps HTTP requests responsive for async email and notification delivery
 * without requiring an unapproved external Redis/database dependency.
 */
export class AsyncJobQueue {
  private readonly history: QueuedJobStatus[] = [];
  private readonly maxHistory: number;

  constructor(maxHistory = 200) {
    this.maxHistory = maxHistory;
  }

  public enqueue(
    name: string,
    task: () => Promise<void>,
    options: { maxAttempts?: number; baseDelayMs?: number } = {}
  ): string {
    const job: QueuedJobStatus = {
      id: randomUUID(),
      name,
      status: "pending",
      attempts: 0,
      createdAt: new Date().toISOString(),
    };

    this.history.unshift(job);
    if (this.history.length > this.maxHistory) {
      this.history.length = this.maxHistory;
    }

    const maxAttempts = options.maxAttempts ?? 3;
    const baseDelayMs = options.baseDelayMs ?? 300;

    void this.runWithRetry(job, task, maxAttempts, baseDelayMs);
    return job.id;
  }

  public async runNow(
    name: string,
    task: () => Promise<void>,
    options: { maxAttempts?: number; baseDelayMs?: number } = {}
  ): Promise<QueuedJobStatus> {
    const job: QueuedJobStatus = {
      id: randomUUID(),
      name,
      status: "pending",
      attempts: 0,
      createdAt: new Date().toISOString(),
    };
    this.history.unshift(job);
    if (this.history.length > this.maxHistory) {
      this.history.length = this.maxHistory;
    }

    await this.runWithRetry(job, task, options.maxAttempts ?? 2, options.baseDelayMs ?? 150);
    return job;
  }

  private async runWithRetry(
    job: QueuedJobStatus,
    task: () => Promise<void>,
    maxAttempts: number,
    baseDelayMs: number
  ): Promise<void> {
    job.status = "running";
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      job.attempts = attempt;
      try {
        await task();
        job.status = "completed";
        job.finishedAt = new Date().toISOString();
        return;
      } catch (err) {
        job.lastError = err instanceof Error ? err.message : "Job failed";
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** (attempt - 1)));
        }
      }
    }
    job.status = "failed";
    job.finishedAt = new Date().toISOString();
  }

  public listRecent(): QueuedJobStatus[] {
    return [...this.history];
  }
}

export const backgroundJobQueue = new AsyncJobQueue();
