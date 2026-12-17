import type {
  ActionRepository,
  CoachRepository,
  FaqRepository,
  ParentRepository,
  ProgressRepository,
  RoadmapRepository,
  SessionRepository,
  StudentRepository,
} from '../../domain/ports/repositories.port.js';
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
} from '../../domain/ports/types.js';
import { normalizeId } from './normalizer.js';
import type { SnapshotStore } from './snapshot.js';

export class InMemoryStudentRepository implements StudentRepository {
  constructor(private readonly store: SnapshotStore) {}

  findById(studentId: string): Student | undefined {
    return this.store.getActive().studentsById.get(normalizeId(studentId));
  }

  findByIds(studentIds: readonly string[]): Student[] {
    const map = this.store.getActive().studentsById;
    const result: Student[] = [];
    for (const id of studentIds) {
      const s = map.get(normalizeId(id));
      if (s) {
        result.push(s);
      }
    }
    return result;
  }
}

export class InMemoryParentRepository implements ParentRepository {
  constructor(private readonly store: SnapshotStore) {}

  findById(parentId: string): Parent | undefined {
    return this.store.getActive().parentsById.get(normalizeId(parentId));
  }
}

export class InMemoryCoachRepository implements CoachRepository {
  constructor(private readonly store: SnapshotStore) {}

  findById(coachId: string): Coach | undefined {
    return this.store.getActive().coachesById.get(normalizeId(coachId));
  }
}

export class InMemoryRoadmapRepository implements RoadmapRepository {
  constructor(private readonly store: SnapshotStore) {}

  findByStudentId(studentId: string): Roadmap | undefined {
    return this.store.getActive().roadmapByStudent.get(normalizeId(studentId));
  }
}

export class InMemorySessionRepository implements SessionRepository {
  constructor(private readonly store: SnapshotStore) {}

  findById(sessionId: string): Session | undefined {
    return this.store.getActive().sessionById.get(normalizeId(sessionId));
  }

  findByStudentId(studentId: string): Session[] {
    return [...(this.store.getActive().sessionsByStudent.get(normalizeId(studentId)) ?? [])];
  }

  updateStart(sessionId: string, newStartIso: string): Session | undefined {
    const session = this.store.getActive().sessionById.get(normalizeId(sessionId));
    if (!session) {
      return undefined;
    }
    session.start = newStartIso;
    return { ...session };
  }
}

export class InMemoryProgressRepository implements ProgressRepository {
  constructor(private readonly store: SnapshotStore) {}

  findByStudentId(studentId: string): ProgressEntry[] {
    return [...(this.store.getActive().progressByStudent.get(normalizeId(studentId)) ?? [])];
  }
}

export class InMemoryFaqRepository implements FaqRepository {
  constructor(private readonly store: SnapshotStore) {}

  findAll(): FaqEntry[] {
    return [...this.store.getActive().faqs];
  }
}

export class InMemoryActionRepository implements ActionRepository {
  constructor(private readonly store: SnapshotStore) {}

  addTask(task: EscalationTask): void {
    this.store.getActive().tasks.push(task);
  }

  addFeedback(feedback: FeedbackRecord): void {
    this.store.getActive().feedback.push(feedback);
  }

  listTasks(): EscalationTask[] {
    return [...this.store.getActive().tasks];
  }

  listFeedback(): FeedbackRecord[] {
    return [...this.store.getActive().feedback];
  }
}
