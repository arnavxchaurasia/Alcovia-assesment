import type {
  Coach,
  EscalationTask,
  FaqEntry,
  FeedbackRecord,
  MetaData,
  Parent,
  ProgressEntry,
  Roadmap,
  Session,
  Student,
} from '../../domain/ports/types.js';
import type { LoadedDataset } from './loader.js';

export interface IndexedStore {
  meta: MetaData;
  studentsById: Map<string, Student>;
  parentsById: Map<string, Parent>;
  coachesById: Map<string, Coach>;
  roadmapByStudent: Map<string, Roadmap>;
  sessionById: Map<string, Session>;
  sessionsByStudent: Map<string, Session[]>;
  progressByStudent: Map<string, ProgressEntry[]>;
  faqs: FaqEntry[];
  tasks: EscalationTask[];
  feedback: FeedbackRecord[];
  danglingRefs: string[];
}

export function buildIndex(dataset: LoadedDataset): IndexedStore {
  const studentsById = new Map<string, Student>();
  const parentsById = new Map<string, Parent>();
  const coachesById = new Map<string, Coach>();
  const roadmapByStudent = new Map<string, Roadmap>();
  const sessionById = new Map<string, Session>();
  const sessionsByStudent = new Map<string, Session[]>();
  const progressByStudent = new Map<string, ProgressEntry[]>();
  const danglingRefs: string[] = [];

  for (const s of dataset.students) {
    studentsById.set(s.student_id, s);
  }
  for (const p of dataset.parents) {
    parentsById.set(p.parent_id, p);
  }
  for (const c of dataset.coaches) {
    coachesById.set(c.coach_id, c);
  }

  // Detect dangling refs without crashing
  for (const s of dataset.students) {
    if (!coachesById.has(s.coach_id)) {
      danglingRefs.push(`student:${s.student_id}->coach:${s.coach_id}`);
    }
    for (const pid of s.parent_ids) {
      if (!parentsById.has(pid)) {
        danglingRefs.push(`student:${s.student_id}->parent:${pid}`);
      }
    }
  }
  for (const p of dataset.parents) {
    for (const sid of p.student_ids) {
      if (!studentsById.has(sid)) {
        danglingRefs.push(`parent:${p.parent_id}->student:${sid}`);
      }
    }
  }
  for (const c of dataset.coaches) {
    for (const sid of c.student_ids) {
      if (!studentsById.has(sid)) {
        danglingRefs.push(`coach:${c.coach_id}->student:${sid}`);
      }
    }
  }

  for (const r of dataset.roadmaps) {
    if (!studentsById.has(r.student_id)) {
      danglingRefs.push(`roadmap->student:${r.student_id}`);
    }
    roadmapByStudent.set(r.student_id, r);
  }

  for (const sess of dataset.sessions) {
    if (!studentsById.has(sess.student_id)) {
      danglingRefs.push(`session:${sess.session_id}->student:${sess.student_id}`);
    }
    sessionById.set(sess.session_id, sess);
  }

  for (const sess of sessionById.values()) {
    const list = sessionsByStudent.get(sess.student_id) ?? [];
    list.push(sess);
    sessionsByStudent.set(sess.student_id, list);
  }

  for (const entry of dataset.progressLogs) {
    if (!studentsById.has(entry.student_id)) {
      danglingRefs.push(`progress:${entry.log_id}->student:${entry.student_id}`);
    }
    const list = progressByStudent.get(entry.student_id) ?? [];
    list.push(entry);
    progressByStudent.set(entry.student_id, list);
  }

  return {
    meta: dataset.meta,
    studentsById,
    parentsById,
    coachesById,
    roadmapByStudent,
    sessionById,
    sessionsByStudent,
    progressByStudent,
    faqs: [...dataset.faqs],
    tasks: [],
    feedback: [],
    danglingRefs,
  };
}
