import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  Coach,
  FaqEntry,
  MetaData,
  Parent,
  ProgressEntry,
  Roadmap,
  Session,
  Student,
} from '../../domain/ports/types.js';
import { normalizeDateString, normalizeId, normalizeText } from './normalizer.js';

export interface LoadedDataset {
  meta: MetaData;
  students: Student[];
  parents: Parent[];
  coaches: Coach[];
  roadmaps: Roadmap[];
  sessions: Session[];
  progressLogs: ProgressEntry[];
  faqs: FaqEntry[];
}

function readJsonFile<T>(dataDir: string, filename: string): T {
  const fullPath = join(dataDir, filename);
  const raw = readFileSync(fullPath, 'utf8');
  return JSON.parse(raw) as T;
}

export function loadDataset(dataDir: string): LoadedDataset {
  const metaRaw = readJsonFile<MetaData>(dataDir, 'meta.json');
  const studentsRaw = readJsonFile<Student[]>(dataDir, 'students.json');
  const parentsRaw = readJsonFile<Parent[]>(dataDir, 'parents.json');
  const coachesRaw = readJsonFile<Coach[]>(dataDir, 'coaches.json');
  const roadmapsRaw = readJsonFile<Roadmap[]>(dataDir, 'roadmaps.json');
  const sessionsRaw = readJsonFile<Session[]>(dataDir, 'sessions.json');
  const progressRaw = readJsonFile<ProgressEntry[]>(dataDir, 'progress_logs.json');
  const faqsRaw = readJsonFile<FaqEntry[]>(dataDir, 'faqs.json');

  const meta: MetaData = {
    now: normalizeText(metaRaw.now),
    timezone: normalizeText(metaRaw.timezone),
    ...(metaRaw.note !== undefined ? { note: normalizeText(metaRaw.note) } : {}),
  };

  const students: Student[] = studentsRaw.map((s) => ({
    ...s,
    student_id: normalizeId(s.student_id),
    name: normalizeText(s.name),
    coach_id: normalizeId(s.coach_id),
    parent_ids: s.parent_ids.map(normalizeId),
    status: normalizeText(s.status).toLowerCase(),
    joined_on: normalizeDateString(s.joined_on),
    phone: normalizeText(s.phone),
  }));

  const parents: Parent[] = parentsRaw.map((p) => ({
    ...p,
    parent_id: normalizeId(p.parent_id),
    name: normalizeText(p.name),
    student_ids: p.student_ids.map(normalizeId),
    phone: normalizeText(p.phone),
    email: normalizeText(p.email),
  }));

  const coaches: Coach[] = coachesRaw.map((c) => ({
    ...c,
    coach_id: normalizeId(c.coach_id),
    name: normalizeText(c.name),
    email: normalizeText(c.email),
    student_ids: c.student_ids.map(normalizeId),
  }));

  const roadmaps: Roadmap[] = roadmapsRaw.map((r) => ({
    student_id: normalizeId(r.student_id),
    updated_at: normalizeDateString(r.updated_at),
    goals: r.goals.map((g) => ({
      goal_id: normalizeId(g.goal_id),
      title: normalizeText(g.title),
      milestones: g.milestones.map((m) => ({
        milestone_id: normalizeId(m.milestone_id),
        title: normalizeText(m.title),
        status: normalizeText(m.status).toLowerCase(),
        due_date: normalizeDateString(m.due_date),
      })),
    })),
  }));

  const sessions: Session[] = sessionsRaw.map((sess) => ({
    ...sess,
    session_id: normalizeId(sess.session_id),
    student_id: normalizeId(sess.student_id),
    type: normalizeText(sess.type),
    mentor_name: normalizeText(sess.mentor_name),
    start: normalizeText(sess.start),
    status: normalizeText(sess.status).toLowerCase(),
    internal_note: sess.internal_note == null ? null : normalizeText(sess.internal_note),
    summary_for_family:
      sess.summary_for_family == null ? null : normalizeText(sess.summary_for_family),
  }));

  const progressLogs: ProgressEntry[] = progressRaw.map((entry) => ({
    ...entry,
    log_id: normalizeId(entry.log_id),
    student_id: normalizeId(entry.student_id),
    date: normalizeDateString(entry.date),
    text: normalizeText(entry.text),
    logged_by: normalizeId(entry.logged_by),
  }));

  const faqs: FaqEntry[] = faqsRaw.map((faq) => ({
    ...faq,
    faq_id: normalizeId(faq.faq_id),
    question: normalizeText(faq.question),
    answer: normalizeText(faq.answer),
    category: normalizeText(faq.category).toLowerCase(),
    updated_at: normalizeDateString(faq.updated_at),
    audience: normalizeText(faq.audience).toLowerCase(),
  }));

  return { meta, students, parents, coaches, roadmaps, sessions, progressLogs, faqs };
}
