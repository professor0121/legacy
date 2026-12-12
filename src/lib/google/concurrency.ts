const tabQueues = new Map<string, Promise<unknown>>();

/**
 * Serializes mutations per lock key (e.g. Sheet tab name) inside the Node process
 * so read-modify-write row operations never overlap.
 */
export async function withWriteLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = tabQueues.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });

  const chained = previous.then(() => current);
  tabQueues.set(key, chained);

  try {
    await previous;
    return await fn();
  } finally {
    release();
    if (tabQueues.get(key) === chained) {
      tabQueues.delete(key);
    }
  }
}

export class ConcurrencyConflictError extends Error {
  readonly entityType: string;
  readonly entityId: string;
  readonly expectedVersion: number;
  readonly actualVersion: number;

  constructor(
    entityType: string,
    entityId: string,
    expectedVersion: number,
    actualVersion: number
  ) {
    super(
      `Concurrency conflict on ${entityType} (${entityId}): expected version ${expectedVersion}, found ${actualVersion}.`
    );
    this.name = "ConcurrencyConflictError";
    this.entityType = entityType;
    this.entityId = entityId;
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
  }
}
