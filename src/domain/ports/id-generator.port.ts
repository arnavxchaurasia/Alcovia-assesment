export interface IdGenerator {
  nextTaskId(): string;
  nextFeedbackId(): string;
  reset(): void;
}

export const ID_GENERATOR_PORT = Symbol('ID_GENERATOR_PORT');
