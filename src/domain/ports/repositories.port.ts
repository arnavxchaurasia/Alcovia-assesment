import type {
  Coach,
  EscalationTask,
  FaqEntry,
  FeedbackRecord,
  Parent,
  ProgressEntry,
  Roadmap,
  Session,
  Student,
} from './types.js';

export interface StudentRepository {
  findById(studentId: string): Student | undefined;
  findByIds(studentIds: readonly string[]): Student[];
}

export interface ParentRepository {
  findById(parentId: string): Parent | undefined;
}

export interface CoachRepository {
  findById(coachId: string): Coach | undefined;
}

export interface RoadmapRepository {
  findByStudentId(studentId: string): Roadmap | undefined;
}

export interface SessionRepository {
  findById(sessionId: string): Session | undefined;
  findByStudentId(studentId: string): Session[];
  updateStart(sessionId: string, newStartIso: string): Session | undefined;
}

export interface ProgressRepository {
  findByStudentId(studentId: string): ProgressEntry[];
}

export interface FaqRepository {
  findAll(): FaqEntry[];
}

export interface ActionRepository {
  addTask(task: EscalationTask): void;
  addFeedback(feedback: FeedbackRecord): void;
  listTasks(): EscalationTask[];
  listFeedback(): FeedbackRecord[];
}

export interface DataSnapshotManager {
  reset(): Promise<void>;
  getDanglingRefs(): string[];
}

export const STUDENT_REPO = Symbol('STUDENT_REPO');
export const PARENT_REPO = Symbol('PARENT_REPO');
export const COACH_REPO = Symbol('COACH_REPO');
export const ROADMAP_REPO = Symbol('ROADMAP_REPO');
export const SESSION_REPO = Symbol('SESSION_REPO');
export const PROGRESS_REPO = Symbol('PROGRESS_REPO');
export const FAQ_REPO = Symbol('FAQ_REPO');
export const ACTION_REPO = Symbol('ACTION_REPO');
export const SNAPSHOT_MANAGER = Symbol('SNAPSHOT_MANAGER');
