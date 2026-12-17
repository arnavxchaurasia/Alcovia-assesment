import type { IdGenerator } from '../../domain/ports/id-generator.port.js';

export class SequentialIdGenerator implements IdGenerator {
  private taskCounter = 0;
  private feedbackCounter = 0;

  nextTaskId(): string {
    this.taskCounter += 1;
    return `T-${String(this.taskCounter).padStart(4, '0')}`;
  }

  nextFeedbackId(): string {
    this.feedbackCounter += 1;
    return `FB-${String(this.feedbackCounter).padStart(4, '0')}`;
  }

  reset(): void {
    this.taskCounter = 0;
    this.feedbackCounter = 0;
  }
}
