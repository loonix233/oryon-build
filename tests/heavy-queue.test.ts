import { describe, expect, it, vi } from "vitest";
import {
  createHeavyQueue,
  QueueFullError,
  QueueTimeoutError,
} from "@/lib/jobs/heavy-queue";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("cola de cálculos pesados", () => {
  it("mantiene la concurrencia y encola el resto", async () => {
    const queue = createHeavyQueue({
      maxConcurrent: 1,
      maxQueued: 2,
      timeoutMs: 5_000,
    });
    const first = deferred();
    let secondStarted = false;

    const p1 = queue.run(async () => {
      await first.promise;
      return 1;
    });
    const p2 = queue.run(async () => {
      secondStarted = true;
      return 2;
    });

    expect(queue.stats()).toEqual({ active: 1, queued: 1, maxConcurrent: 1 });
    expect(secondStarted).toBe(false);

    first.resolve();
    await expect(p1).resolves.toBe(1);
    await expect(p2).resolves.toBe(2);
    expect(secondStarted).toBe(true);
    expect(queue.stats().active).toBe(0);
  });

  it("rechaza cuando la cola está llena", async () => {
    const queue = createHeavyQueue({
      maxConcurrent: 1,
      maxQueued: 0,
      timeoutMs: 5_000,
    });
    const first = deferred();
    const p1 = queue.run(async () => {
      await first.promise;
    });

    await expect(queue.run(async () => 1)).rejects.toBeInstanceOf(
      QueueFullError,
    );

    first.resolve();
    await p1;
  });

  it("rechaza por timeout de espera", async () => {
    vi.useFakeTimers();
    try {
      const queue = createHeavyQueue({
        maxConcurrent: 1,
        maxQueued: 1,
        timeoutMs: 1_000,
      });
      const first = deferred();
      const p1 = queue.run(async () => {
        await first.promise;
      });

      const waiting = queue.run(async () => 1);
      const expectation = expect(waiting).rejects.toBeInstanceOf(
        QueueTimeoutError,
      );

      await vi.advanceTimersByTimeAsync(1_000);
      await expectation;

      first.resolve();
      await p1;
    } finally {
      vi.useRealTimers();
    }
  });
});
