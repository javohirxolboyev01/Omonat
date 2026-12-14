import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';

export interface TaskHandlerOptions {
  /** Total attempts including the first one. */
  attempts?: number;
  /** First retry delay; doubles on every further retry. */
  backoffMs?: number;
  /** Called once when every attempt has failed. */
  onGiveUp?: (data: unknown, error: Error) => Promise<void> | void;
}

interface Handler {
  run: (data: unknown) => Promise<unknown>;
  opts: Required<Omit<TaskHandlerOptions, 'onGiveUp'>> & Pick<TaskHandlerOptions, 'onGiveUp'>;
}

interface Task {
  name: string;
  key: string;
  data: unknown;
  attempt: number;
}

/**
 * Small in-process task runner: runs side effects (Telegram delivery, matching) after the HTTP
 * response, with a concurrency limit, retries with exponential backoff, and de-duplication by key.
 *
 * Tasks live in memory. Anything that must survive a restart is also persisted in Postgres and
 * re-enqueued by a scheduled sweep (see NotificationSweepJob), so a crash never loses work.
 */
@Injectable()
export class BackgroundTasks implements OnApplicationShutdown {
  private readonly logger = new Logger(BackgroundTasks.name);
  private readonly handlers = new Map<string, Handler>();
  private readonly keys = new Set<string>();
  private readonly waiting: Task[] = [];
  private readonly timers = new Set<NodeJS.Timeout>();
  private readonly inFlight = new Set<Promise<void>>();
  private readonly concurrency = 10;
  private active = 0;
  private failed = 0;
  private stopped = false;

  register<T>(name: string, run: (data: T) => Promise<unknown>, opts: TaskHandlerOptions = {}): void {
    this.handlers.set(name, {
      run: run as (data: unknown) => Promise<unknown>,
      opts: { attempts: opts.attempts ?? 3, backoffMs: opts.backoffMs ?? 5000, onGiveUp: opts.onGiveUp },
    });
  }

  /**
   * Schedules a task. A task with the same name+key that is already waiting or running is not added
   * again. Never throws.
   */
  enqueue<T>(name: string, data: T, options: { key?: string; delayMs?: number } = {}): void {
    if (this.stopped) return;
    if (!this.handlers.has(name)) {
      this.logger.error(`No handler registered for task "${name}"`);
      return;
    }
    const key = `${name}:${options.key ?? JSON.stringify(data)}`;
    if (this.keys.has(key)) return;
    this.keys.add(key);
    this.schedule({ name, key, data, attempt: 1 }, options.delayMs ?? 0);
  }

  stats(): { waiting: number; active: number; failed: number; delayed: number } {
    return { waiting: this.waiting.length, active: this.active, failed: this.failed, delayed: this.timers.size };
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopped = true;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.waiting.length = 0;
    // Let running tasks finish (bounded), so a delivery is not cut off between send and DB update.
    await Promise.race([Promise.allSettled([...this.inFlight]), new Promise((r) => setTimeout(r, 10_000))]);
  }

  private schedule(task: Task, delayMs: number): void {
    if (delayMs <= 0) {
      this.waiting.push(task);
      this.drain();
      return;
    }
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (this.stopped) return;
      this.waiting.push(task);
      this.drain();
    }, delayMs);
    timer.unref();
    this.timers.add(timer);
  }

  private drain(): void {
    while (!this.stopped && this.active < this.concurrency && this.waiting.length) {
      const task = this.waiting.shift()!;
      this.active++;
      const p = this.execute(task).finally(() => {
        this.active--;
        this.inFlight.delete(p);
        this.drain();
      });
      this.inFlight.add(p);
    }
  }

  private async execute(task: Task): Promise<void> {
    const handler = this.handlers.get(task.name)!;
    try {
      await handler.run(task.data);
      this.keys.delete(task.key);
    } catch (e) {
      const error = e instanceof Error ? e : new Error(String(e));
      if (task.attempt < handler.opts.attempts && !this.stopped) {
        const delay = handler.opts.backoffMs * 2 ** (task.attempt - 1);
        this.schedule({ ...task, attempt: task.attempt + 1 }, delay);
        return;
      }
      this.keys.delete(task.key);
      this.failed++;
      this.logger.error(`Task ${task.key} failed after ${task.attempt} attempt(s): ${error.message}`);
      await Promise.resolve(handler.opts.onGiveUp?.(task.data, error)).catch(() => undefined);
    }
  }
}
