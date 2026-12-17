import { appendFileSync, existsSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Role } from '../../domain/ports/types.js';

export interface ActionLogEntry {
  timestamp: string;
  tool: string;
  caller_id: string;
  role: Role;
  args: Record<string, unknown>;
  result_id: string;
}

export class ActionLogService {
  private readonly logPath: string;
  private mutex: Promise<void> = Promise.resolve();

  constructor(logDir: string = process.cwd()) {
    this.logPath = join(logDir, 'actions_log.jsonl');
  }

  async runExclusive<T>(fn: () => Promise<T> | T): Promise<T> {
    const prev = this.mutex;
    let release!: () => void;
    this.mutex = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  append(entry: ActionLogEntry): void {
    appendFileSync(this.logPath, `${JSON.stringify(entry)}\n`, 'utf8');
  }

  reset(): void {
    if (existsSync(this.logPath)) {
      truncateSync(this.logPath, 0);
    } else {
      writeFileSync(this.logPath, '', 'utf8');
    }
  }

  getLogPath(): string {
    return this.logPath;
  }
}
